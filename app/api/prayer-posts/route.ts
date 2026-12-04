import { env } from "cloudflare:workers";
import { getDb } from "@/db";
import { prayerPosts, prayerSubmissions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getPrayerPage } from "@/lib/prayer-feed";
import { validatePrayerPost } from "@/lib/prayer-posts.mjs";
import { prayerLikeIdentity } from "@/lib/prayer-like-identity.mjs";
import { validPrayerCursorId } from "@/lib/site-prayers.mjs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const limit = Number(q.get("limit") || 3), before = q.get("before") || undefined, id = q.get("id") || undefined;
  if (!Number.isInteger(limit) || limit < 1 || limit > 30 || !!before !== !!id || (before && (!Number.isFinite(Date.parse(before)) || !validPrayerCursorId(id)))) return Response.json({ error: "Invalid cursor" }, { status: 400, headers });
  try { return Response.json(await getPrayerPage(limit, before, id, await prayerLikeIdentity(request, (env as { MONITOR_INGEST_TOKEN?: string }).MONITOR_INGEST_TOKEN)), { headers }); }
  catch { return Response.json({ error: "Feed unavailable" }, { status: 503, headers }); }
}
export async function POST(request: Request) {
  const token = (env as { MONITOR_INGEST_TOKEN?: string }).MONITOR_INGEST_TOKEN;
  if (!token) return Response.json({ error: "Collector not configured" }, { status: 503, headers });
  if (request.headers.get("Authorization") !== `Bearer ${token}`) return Response.json({ error: "Unauthorized" }, { status: 401, headers });
  let body;
  try { const raw = await request.text(); if (raw.length > 128000) return Response.json({ error: "Too large" }, { status: 413, headers }); body = JSON.parse(raw); }
  catch { return Response.json({ error: "Invalid JSON" }, { status: 400, headers }); }
  if (!body || !Array.isArray(body.posts) || body.posts.length > 30 || body.posts.some((post: unknown) => !validatePrayerPost(post))) return Response.json({ error: "Invalid posts" }, { status: 400, headers });
  try {
    const db = getDb(), verifiedAt = new Date().toISOString();
    if (body.posts.length) await db.batch(body.posts.flatMap((p: PrayerPostInput) => [
      db.insert(prayerPosts).values({ id: p.id, handle: p.handle, name: p.name, avatarUrl: p.avatarUrl, text: p.text, postedAt: new Date(p.postedAt).toISOString(), verifiedAt }).onConflictDoUpdate({ target: prayerPosts.id, set: { name: p.name, avatarUrl: p.avatarUrl, text: p.text, verifiedAt } }),
      db.update(prayerSubmissions).set({ status: "published" }).where(eq(prayerSubmissions.id, p.id)),
    ]));
    return Response.json({ accepted: true, total: (await getPrayerPage()).total }, { headers });
  } catch { return Response.json({ error: "Storage unavailable" }, { status: 503, headers }); }
}
type PrayerPostInput = { id: string; handle: string; name: string; avatarUrl: string; text: string; postedAt: string };
