import { env } from "cloudflare:workers";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { prayerPosts, prayerSubmissions } from "@/db/schema";
import { insertPrayerSubmissionSql, parsePrayerLink, PRAYER_CONSENT_VERSION, prayerSubmissionIdentity } from "@/lib/prayer-submissions.mjs";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", Vary: "Origin" };
const token = () => (env as { MONITOR_INGEST_TOKEN?: string }).MONITOR_INGEST_TOKEN;
function authorized(request: Request) {
  const secret = token();
  return !!secret && request.headers.get("Authorization") === `Bearer ${secret}`;
}
async function input(request: Request) {
  if (Number(request.headers.get("content-length")) > 2048) throw Error();
  const raw = await request.text();
  if (raw.length > 2048) throw Error();
  return JSON.parse(raw);
}

// Only the owner verification workflow can read the queue. No IP/anti-abuse
// identity is returned, even to this endpoint's authenticated caller.
export async function GET(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  try {
    const submissions = await getDb().select({ id: prayerSubmissions.id, handle: prayerSubmissions.handle,
      sourceUrl: prayerSubmissions.sourceUrl, submittedAt: prayerSubmissions.submittedAt,
      consentVersion: prayerSubmissions.consentVersion,
    }).from(prayerSubmissions).where(eq(prayerSubmissions.status, "pending")).orderBy(asc(prayerSubmissions.submittedAt), asc(prayerSubmissions.id)).limit(30);
    return Response.json({ submissions }, { headers });
  } catch { return Response.json({ error: "Queue unavailable" }, { status: 503, headers }); }
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Invalid origin" }, { status: 403, headers });
  let body;
  try { body = await input(request); } catch { return Response.json({ error: "Invalid request" }, { status: 400, headers }); }
  if (body?.consent !== true) return Response.json({ error: "Consent required" }, { status: 400, headers });
  const link = parsePrayerLink(body.sourceUrl);
  if (!link) return Response.json({ error: "Invalid link" }, { status: 400, headers });
  try {
    const db = getDb();
    const [published] = await db.select({ id: prayerPosts.id }).from(prayerPosts).where(eq(prayerPosts.id, link.id)).limit(1);
    if (published) return Response.json({ status: "published" }, { headers });
    const day = new Date().toISOString().slice(0, 10);
    const ipHash = await prayerSubmissionIdentity(request, token(), day);
    if (!ipHash) return Response.json({ error: "Submission unavailable" }, { status: 503, headers });
    await (env.DB as D1Database).prepare(insertPrayerSubmissionSql).bind(link.id, link.handle, link.sourceUrl,
      new Date().toISOString(), PRAYER_CONSENT_VERSION, ipHash, day, ipHash, day).run();
    const [stored] = await db.select({ status: prayerSubmissions.status }).from(prayerSubmissions).where(eq(prayerSubmissions.id, link.id)).limit(1);
    if (!stored) return Response.json({ error: "Daily limit reached" }, { status: 429, headers });
    if (stored.status === "rejected") return Response.json({ error: "Not eligible" }, { status: 409, headers });
    return Response.json({ status: "pending" }, { status: 202, headers });
  } catch { return Response.json({ error: "Submission unavailable" }, { status: 503, headers }); }
}

// Approval requires the separate, authenticated verified-post import. This
// operation can only reject a pending link, never publish unverified content.
export async function PATCH(request: Request) {
  if (!authorized(request)) return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  let body;
  try { body = await input(request); } catch { return Response.json({ error: "Invalid request" }, { status: 400, headers }); }
  if (typeof body?.id !== "string" || !/^\d{10,25}$/.test(body.id) || body?.decision !== "reject") return Response.json({ error: "Invalid decision" }, { status: 400, headers });
  try {
    await getDb().update(prayerSubmissions).set({ status: "rejected" }).where(and(eq(prayerSubmissions.id, body.id), eq(prayerSubmissions.status, "pending")));
    return Response.json({ accepted: true }, { headers });
  } catch { return Response.json({ error: "Queue unavailable" }, { status: 503, headers }); }
}
