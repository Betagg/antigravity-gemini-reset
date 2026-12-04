import { normalizeCountry } from './prayer-country.mjs';

export const PRAYER_ACTIVITY_POLL_MS = 2000;
export const PRAYER_ACTIVITY_MAX_AGE_MS = 10000;
export const latestPrayerActivitySql = 'SELECT rowid AS cursor FROM prayers WHERE event_id = ? ORDER BY rowid DESC LIMIT 1';
export const nextPrayerActivitySql = 'SELECT rowid AS cursor, id, country, created_at FROM prayers WHERE event_id = ? AND rowid > ? ORDER BY rowid DESC LIMIT 12';

export function parsePrayerActivityCursor(value) {
  if (value === null) return null;
  if (typeof value !== 'string' || !/^(0|[1-9]\d{0,15})$/.test(value)) return undefined;
  const cursor = Number(value);
  return Number.isSafeInteger(cursor) ? cursor : undefined;
}

// rowid follows SQLite's insertion order, including simultaneous timestamps.
// Initial visits receive only a watermark, never a replay of previous prayers.
export async function readPrayerActivity(db, eventId, cursor, now = Date.now()) {
  if (cursor === null) {
    const result = await db.prepare(latestPrayerActivitySql).bind(eventId).all();
    return { eventId, cursor: result.results[0]?.cursor ?? 0, events: [] };
  }
  const result = await db.prepare(nextPrayerActivitySql).bind(eventId, cursor).all();
  const rows = result.results;
  return {
    eventId, cursor: rows[0]?.cursor ?? cursor,
    // At busy times sample only the latest twelve. Expired or unknown countries
    // still advance the watermark but never create a misleading flag.
    events: rows.filter(row => normalizeCountry(row.country)
      && Date.parse(row.created_at) >= now - PRAYER_ACTIVITY_MAX_AGE_MS
      && Date.parse(row.created_at) <= now).reverse().map(row => ({ id: row.id, country: row.country })),
  };
}

// Used for both real polling and tests of out-of-order/repeated responses.
export function consumePrayerActivity(eventId, cursor, data, ownIds, seenIds) {
  if (data?.eventId !== eventId || !Number.isSafeInteger(data.cursor) || data.cursor < 0 || !Array.isArray(data.events)) return null;
  if (cursor === null) return { cursor: data.cursor, countries: [] };
  if (data.cursor <= cursor) return { cursor, countries: [] };
  const countries = [];
  for (const event of data.events.slice(0, 12)) {
    if (typeof event?.id !== 'string' || !event.id || event.id.length > 64 || seenIds.has(event.id)) continue;
    seenIds.add(event.id);
    if (seenIds.size > 256) seenIds.delete(seenIds.values().next().value);
    const country = normalizeCountry(event.country);
    if (country && !ownIds.has(event.id)) countries.push(country);
  }
  return { cursor: data.cursor, countries };
}
