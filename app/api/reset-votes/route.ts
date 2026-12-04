import { getState } from "@/lib/state";
import { estimateReset } from "@/lib/reset-forecast.mjs";
import { env } from "cloudflare:workers";
import { voteWindow, voteIdentity, votePercentage, voteSnapshotSql, upsertVoteSql, removeVoteSql } from "@/lib/reset-votes.mjs";

export const dynamic = "force-dynamic";
function database() { if (!env.DB) throw new Error("Votes unavailable"); return env.DB; }
const headers = { "Cache-Control": "private, no-store" };
type Counts = { yes: number; no: number; mine: number | null; closed: number };
async function context(request: Request) {
  const now = new Date();
  const { events } = await getState();
  const window = voteWindow(now, events);
  const hash = await voteIdentity(request, (env as { MONITOR_INGEST_TOKEN?: string }).MONITOR_INGEST_TOKEN, window.day);
  return { ...window, hash, now, events };
}
async function snapshot(person: Awaited<ReturnType<typeof context>>) {
  const row = await database().prepare(voteSnapshotSql).bind(person.hash ?? "", person.start, person.end, person.day).first<Counts>();
  if (!row) throw new Error("Missing vote totals");
  const forecast = estimateReset(person.events, person.now);
  return { forecast, day: person.day, endsAt: person.end, repeat: person.repeat, yes: row.yes, no: row.no,
    percentage: votePercentage(row.yes, row.no), choice: row.mine === null ? null : row.mine === 1 ? "yes" : "no",
    closed: !!row.closed, canVote: !!person.hash && !row.closed };
}
export async function GET(request: Request) {
  try { return Response.json(await snapshot(await context(request)), { headers }); }
  catch { return Response.json({ error: "Votes unavailable" }, { status: 503, headers }); }
}
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Invalid origin" }, { status: 403, headers });
  let input: { day?: string; choice?: "yes" | "no" | null };
  try {
    const raw = await request.text();
    if (raw.length > 128) throw new Error();
    input = JSON.parse(raw);
    if (!input || typeof input.day !== "string" || !["yes", "no", null].includes(input.choice!)) throw new Error();
  } catch { return Response.json({ error: "Invalid request" }, { status: 400, headers }); }
  try {
    const person = await context(request);
    if (!person.hash) return Response.json({ error: "Votes unavailable" }, { status: 503, headers });
    if (input.day !== person.day) return Response.json(await snapshot(person), { status: 409, headers });
    if (input.choice === null) await database().prepare(removeVoteSql).bind(person.day, person.hash, person.start, person.end).run();
    else await database().prepare(upsertVoteSql).bind(person.day, person.hash, input.choice === "yes" ? 1 : 0, new Date().toISOString(), person.start, person.end).run();
    const result = await snapshot(person);
    return Response.json(result, { status: result.closed ? 409 : 200, headers });
  } catch { return Response.json({ error: "Votes unavailable" }, { status: 503, headers }); }
}
