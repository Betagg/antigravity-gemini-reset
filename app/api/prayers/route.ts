import { env } from "cloudflare:workers";
import { and, count, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { prayers } from "@/db/schema";
import { getState } from "@/lib/state";
import { prayerCountry, prayerCountryTotals } from "@/lib/prayer-country.mjs";
import { dailyPrayerIdentity, insertDailyPrayerSql, prayerDay, prayerRateLimitSql, shouldCelebratePrayer, shouldSharePrayer } from "@/lib/prayer-daily.mjs";
import { browserPrayerIdentity } from "@/lib/prayer-visitor.mjs";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
async function current() {
  const { events } = await getState();
  const eventId = events[0].id;
  const rows = await getDb().select({ country: prayers.country, count: count() }).from(prayers)
    .where(eq(prayers.eventId, eventId)).groupBy(prayers.country).orderBy(desc(count()), prayers.country);
  return { eventId, ...prayerCountryTotals(rows) };
}
async function identity(request: Request) {
  const { day, resetsAt } = prayerDay();
  const visitor = await browserPrayerIdentity(request, (env as { MONITOR_INGEST_TOKEN?: string }).MONITOR_INGEST_TOKEN, day);
  return { day, resetsAt, ipHash: visitor?.hash ?? null, setCookie: visitor?.setCookie ?? null };
}
function responseHeaders(person: Awaited<ReturnType<typeof identity>>) {
  const result = new Headers(headers);
  if (person.setCookie) result.set("Set-Cookie", person.setCookie);
  return result;
}
async function allowance(person: Awaited<ReturnType<typeof identity>>) {
  if (!person.ipHash) return { dailyUsed: null, dailyLimit: null, resetsAt: person.resetsAt };
  const [row] = await getDb().select({ used: count() }).from(prayers)
    .where(and(eq(prayers.ipHash, person.ipHash), eq(prayers.day, person.day)));
  return { dailyUsed: row.used, dailyLimit: null, resetsAt: person.resetsAt };
}
export async function GET(request: Request) {
  try {
    const person = await identity(request);
    return Response.json({ ...await current(), ...await allowance(person), visitorCountry: prayerCountry(request) }, { headers: responseHeaders(person) });
  } catch { return Response.json({ error: "Prayers unavailable" }, { status: 503, headers }); }
}
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "Invalid origin" }, { status: 403, headers });
  let input: { id?: string; eventId?: string };
  try { const raw = await request.text(); if (raw.length > 256) throw Error(); input = JSON.parse(raw); }
  catch { return Response.json({ error: "Invalid request" }, { status: 400, headers }); }
  if (!input || typeof input.id !== "string" || !/^[a-f0-9-]{36}$/i.test(input.id) || typeof input.eventId !== "string") return Response.json({ error: "Invalid request" }, { status: 400, headers });
  try {
    const person = await identity(request);
    if (!person.ipHash) return Response.json({ error: "Prayers unavailable" }, { status: 503, headers });
    const state = await current();
    if (state.eventId !== input.eventId) return Response.json({ ...state, ...await allowance(person) }, { status: 409, headers: responseHeaders(person) });
    const duplicate = await (env.DB as D1Database).prepare("SELECT id FROM prayers WHERE id = ?").bind(input.id).first();
    if (duplicate) return Response.json({ ...state, ...await allowance(person), accepted: false, country: null, celebrate: false, sharePrayer: false }, { headers: responseHeaders(person) });
    const networkHash = await dailyPrayerIdentity(request, (env as { MONITOR_INGEST_TOKEN?: string }).MONITOR_INGEST_TOKEN, person.day);
    if (!networkHash) return Response.json({ error: "Prayers unavailable" }, { status: 503, headers: responseHeaders(person) });
    const now = Date.now();
    const limits = [
      [`prayer-browser-short:${person.ipHash}`, 12, 10000],
      [`prayer-browser-long:${person.ipHash}`, 120, 600000],
      [`prayer-network-short:${networkHash}`, 75, 10000],
      [`prayer-network-long:${networkHash}`, 750, 600000],
    ] as const;
    for (const [key, limit, duration] of limits) {
      const rate = await (env.DB as D1Database).prepare(prayerRateLimitSql).bind(key, now + duration, now, now, now, limit).first();
      if (!rate) return Response.json({ error: "Please slow down" }, { status: 429, headers: { ...Object.fromEntries(responseHeaders(person)), "Retry-After": String(duration / 1000) } });
    }
    const country = prayerCountry(request);
    const result = await (env.DB as D1Database).prepare(insertDailyPrayerSql).bind(
      input.id, state.eventId, country, new Date().toISOString(), person.ipHash, person.day, person.ipHash, person.day,
    ).all<{ daily_slot: number }>();
    const slot = result.results[0]?.daily_slot;
    const daily = await allowance(person);
    // Repeated request IDs stay successful without counting or prompting twice.
    return Response.json({ ...await current(), ...daily, accepted: !!slot,
      country: slot ? country : null,
      celebrate: shouldCelebratePrayer(person.ipHash, slot),
      sharePrayer: shouldSharePrayer(slot),
    }, { headers: responseHeaders(person) });
  } catch { return Response.json({ error: "Prayers unavailable" }, { status: 503, headers }); }
}
