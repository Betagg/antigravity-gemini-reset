import { env } from "cloudflare:workers";
import { updates } from "@/lib/product-updates";
import { browserPrayerIdentity } from "@/lib/prayer-visitor.mjs";
import { insertProductUpdateVote, productUpdateVoteTotals } from "@/lib/product-update-votes.mjs";

export const dynamic = "force-dynamic";
const prefix = "product-update:v1:";
const validDates = new Set(updates.map(update => update.date));
const secret = () => (env as { MONITOR_INGEST_TOKEN?: string }).MONITOR_INGEST_TOKEN;
const database = () => {
  if (!env.DB) throw new Error("Votes unavailable");
  return env.DB;
};
async function identity(request: Request) {
  const visitor = await browserPrayerIdentity(request, secret(), "product-updates");
  if (!visitor) throw new Error("Votes unavailable");
  return visitor;
}
async function snapshot(hash: string) {
  const result = await database().prepare(productUpdateVoteTotals).bind(hash).all<{ day: string; applause: number; confused: number; mine: number | null }>();
  const votes: Record<string, { applause: number; confused: number; choice: string | null }> = {};
  for (const date of validDates) votes[date] = { applause: 0, confused: 0, choice: null };
  for (const row of result.results) {
    const date = row.day.slice(prefix.length);
    if (validDates.has(date)) votes[date] = { applause: row.applause, confused: row.confused, choice: row.mine === null ? null : row.mine === 1 ? "applause" : "confused" };
  }
  return votes;
}
function headers(cookie: string | null) {
  const result = new Headers({ "Cache-Control": "private, no-store" });
  if (cookie) result.append("Set-Cookie", cookie);
  return result;
}
export async function GET(request: Request) {
  try {
    const visitor = await identity(request);
    return Response.json(await snapshot(visitor.hash), { headers: headers(visitor.setCookie) });
  } catch { return Response.json({ error: "Votes unavailable" }, { status: 503, headers: headers(null) }); }
}
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Invalid origin" }, { status: 403, headers: headers(null) });
  try {
    const raw = await request.text();
    if (raw.length > 128) throw new Error("Invalid input");
    const input = JSON.parse(raw);
    if (!input || !validDates.has(input.date) || !["applause", "confused"].includes(input.choice)) throw new Error("Invalid input");
    const visitor = await identity(request);
    await database().prepare(insertProductUpdateVote).bind(prefix + input.date, visitor.hash, input.choice === "applause" ? 1 : 0, new Date().toISOString()).run();
    return Response.json(await snapshot(visitor.hash), { headers: headers(visitor.setCookie) });
  } catch { return Response.json({ error: "Votes unavailable" }, { status: 503, headers: headers(null) }); }
}
