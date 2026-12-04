import { env } from "cloudflare:workers";
import messages from "@/content/prayer-messages.json";
import thanks from "@/content/prayer-thanks.json";
import { insertSitePrayerSql, SITE_PRAYER_CONSENT, sitePrayerIdentity, validShareId } from "@/lib/site-prayers.mjs";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== new URL(request.url).origin && origin !== "https://reset.example") return reply({ error: "Invalid origin" }, 403);
  let body;
  try {
    const raw = await request.text();
    if (raw.length > 1024) throw Error();
    body = JSON.parse(raw);
  } catch { return reply({ error: "Invalid request" }, 400); }
  if (body?.consent !== true || !validShareId(body.shareId) ||
    typeof body.language !== "string" || !Object.hasOwn(messages, body.language) || !Number.isInteger(body.index)) return reply({ error: "Invalid prayer" }, 400);
  const phase = body.phase ?? "request";
  if (phase !== "request" && phase !== "thanks") return reply({ error: "Invalid prayer" }, 400);
  const choices = (phase === "thanks" ? thanks : messages)[body.language as keyof typeof messages];
  if (body.index < 0 || body.index >= choices.length) return reply({ error: "Invalid prayer" }, 400);
  try {
    const day = new Date().toISOString().slice(0, 10);
    const identity = await sitePrayerIdentity(request, env.MONITOR_INGEST_TOKEN, day, body.shareId);
    if (!identity || !env.DB) return reply({ error: "Sync unavailable" }, 503);
    // Accept existing templates only; no arbitrary text or claimed X identity.
    await env.DB.prepare(insertSitePrayerSql).bind(identity.id, `${choices[body.index]}\n\n@Agy_Reset\nhttps://reset.example/`,
      body.language, new Date().toISOString(), SITE_PRAYER_CONSENT, identity.ipHash, day, identity.ipHash, day).run();
    const post = await env.DB.prepare("SELECT id FROM site_prayers WHERE id=?").bind(identity.id).first<{ id: string }>();
    if (!post) return reply({ error: "Daily limit reached" }, 429);
    return reply({ status: "published", id: post.id });
  } catch { return reply({ error: "Sync unavailable" }, 503); }
}

// Owner moderation only. Require exact ID, publication time and text to avoid
// deleting an unrelated prayer after a mistaken selection or a stale review.
export async function DELETE(request: Request) {
  if (!env.MONITOR_INGEST_TOKEN || request.headers.get("Authorization") !== `Bearer ${env.MONITOR_INGEST_TOKEN}`) return reply({ error: "Unauthorized" }, 401);
  let body;
  try {
    const raw = await request.text();
    if (raw.length > 12000) throw Error();
    body = JSON.parse(raw);
  } catch { return reply({ error: "Invalid request" }, 400); }
  if (!Array.isArray(body?.records) || !body.records.length || body.records.length > 10 ||
    body.records.some((p: { id?: unknown; text?: unknown; postedAt?: unknown } | null) => !p ||
      typeof p.id !== "string" || !/^site-[a-f0-9]{64}$/.test(p.id) ||
      typeof p.text !== "string" || !p.text.length || p.text.length > 4000 ||
      typeof p.postedAt !== "string" || !Number.isFinite(Date.parse(p.postedAt)))) return reply({ error: "Invalid selection" }, 400);
  try {
    const db = env.DB;
    if (!db) throw Error();
    const records = body.records as { id: string; text: string; postedAt: string }[];
    const results = await db.batch(records.map(p => db.prepare(
      "DELETE FROM site_prayers WHERE id=? AND posted_at=? AND text=?"
    ).bind(p.id, p.postedAt, p.text)));
    // Foreign keys remove only these prayers' reactions. Prayer click totals,
    // verified X posts and reset history are separate tables and stay intact.
    return reply({ deletedIds: records.filter((_, i) => results[i].meta.changes > 0).map(p => p.id) });
  } catch { return reply({ error: "Deletion unavailable" }, 503); }
}
