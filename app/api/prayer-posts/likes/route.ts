import { env } from "cloudflare:workers";
import { prayerLikeIdentity } from "@/lib/prayer-like-identity.mjs";
import { validPrayerCursorId } from "@/lib/site-prayers.mjs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", Vary: "Origin" };
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== new URL(request.url).origin && origin !== "https://reset.example") return Response.json({ error: "Invalid origin" }, { status: 403, headers });
  let body;
  try { const raw = await request.text(); if (raw.length > 256) throw Error(); body = JSON.parse(raw); }
  catch { return Response.json({ error: "Invalid request" }, { status: 400, headers }); }
  const id = body?.id, liked = body?.liked === undefined ? true : body.liked;
  if (!validPrayerCursorId(id) || typeof liked !== "boolean") return Response.json({ error: "Invalid post" }, { status: 400, headers });
  try {
    const ipHash = await prayerLikeIdentity(request, (env as { MONITOR_INGEST_TOKEN?: string }).MONITOR_INGEST_TOKEN);
    if (!ipHash || !env.DB) return Response.json({ error: "Likes unavailable" }, { status: 503, headers });
    // Table names come only from this fixed allowlist, never from input.
    const [posts, likes] = id.startsWith("site-") ? ["site_prayers", "site_prayer_likes"] : ["prayer_posts", "prayer_post_likes"];
    const post = await env.DB.prepare(`SELECT id FROM ${posts} WHERE id=?`).bind(id).first();
    if (!post) return Response.json({ error: "Post not found" }, { status: 404, headers });
    // Explicit desired state makes retries idempotent; the primary key also
    // prevents concurrent duplicate likes. Read the result in the same batch.
    const mutation = liked
      ? env.DB.prepare(`INSERT INTO ${likes} (post_id,ip_hash,created_at) VALUES (?,?,?) ON CONFLICT DO NOTHING`).bind(id, ipHash, new Date().toISOString())
      : env.DB.prepare(`DELETE FROM ${likes} WHERE post_id=? AND ip_hash=?`).bind(id, ipHash);
    const [, result] = await env.DB.batch<{ likes: number; liked: number }>([mutation,
      env.DB.prepare(`SELECT count(*) AS likes, COALESCE(MAX(ip_hash=?),0) AS liked FROM ${likes} WHERE post_id=?`).bind(ipHash, id)]);
    const row = result.results[0];
    return Response.json({ id, likes: row.likes, liked: Boolean(row.liked) }, { headers });
  } catch { return Response.json({ error: "Likes unavailable" }, { status: 503, headers }); }
}
