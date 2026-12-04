import { env } from "cloudflare:workers";
import { prayerFeedUnion } from "./site-prayers.mjs";

export type PrayerPost = { id: string; source: "x" | "site"; handle: string | null; name: string | null; avatarUrl: string | null; text: string; postedAt: string; likes: number; liked: boolean };
export type PrayerPage = { posts: PrayerPost[]; total: number; next: { before: string; id: string } | null };
export async function getPrayerPage(limit = 3, before?: string, id?: string, viewer?: string | null): Promise<PrayerPage> {
  if (!env.DB) throw Error("Feed unavailable");
  const where = before && id ? "WHERE postedAt < ? OR (postedAt = ? AND id < ?)" : "";
  const bindings = before && id ? [viewer ?? "", viewer ?? "", before, before, id, limit + 1] : [viewer ?? "", viewer ?? "", limit + 1];
  const [rows, total] = await Promise.all([
    env.DB.prepare(`SELECT * FROM (${prayerFeedUnion}) ${where} ORDER BY postedAt DESC, id DESC LIMIT ?`).bind(...bindings).all<PrayerPost>(),
    env.DB.prepare("SELECT (SELECT count(*) FROM prayer_posts) + (SELECT count(*) FROM site_prayers) AS total").first<{ total: number }>(),
  ]);
  const posts = rows.results.slice(0, limit).map(p => ({ ...p, liked: Boolean(p.liked) })), last = posts.at(-1);
  return { posts, total: total?.total ?? 0, next: rows.results.length > limit && last ? { before: last.postedAt, id: last.id } : null };
}
