import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { consumePrayerActivity, parsePrayerActivityCursor, readPrayerActivity, nextPrayerActivitySql } from '../lib/prayer-activity.mjs';

const now = Date.parse('2026-11-25T02:00:00.000Z');
function fixture() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('CREATE TABLE prayers(id TEXT PRIMARY KEY,event_id TEXT NOT NULL,country TEXT,created_at TEXT NOT NULL,ip_hash TEXT,day TEXT,daily_slot INTEGER); CREATE INDEX prayers_event_idx ON prayers(event_id)');
  const insert = sqlite.prepare('INSERT INTO prayers(id,event_id,country,created_at,ip_hash) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING');
  const db = { prepare(sql) { return { bind(...args) { return { async all() { return { results: sqlite.prepare(sql).all(...args).map(row => ({ ...row })) }; } }; } }; } };
  return { sqlite, db, add(id, country = 'JP', at = now, event = 'round-a') { insert.run(id, event, country, new Date(at).toISOString(), 'private-browser-hash'); } };
}
test('activity cursor accepts only bounded nonnegative integer strings', () => {
  assert.equal(parsePrayerActivityCursor(null), null);
  assert.equal(parsePrayerActivityCursor('0'), 0);
  assert.equal(parsePrayerActivityCursor('123456'), 123456);
  for (const value of ['', '01', '-1', '1.5', 'Infinity', '9007199254740992', '1;DROP TABLE prayers', {}, 2]) {
    assert.equal(parsePrayerActivityCursor(value), undefined);
  }
});
test('initial visit seeds the latest cursor without replay, including an empty round', async () => {
  const f = fixture();
  try {
    assert.deepEqual(await readPrayerActivity(f.db, 'round-a', null, now), { eventId: 'round-a', cursor: 0, events: [] });
    f.add('past');
    assert.deepEqual(await readPrayerActivity(f.db, 'round-a', null, now), { eventId: 'round-a', cursor: 1, events: [] });
    assert.deepEqual(await readPrayerActivity(f.db, 'round-a', 1, now), { eventId: 'round-a', cursor: 1, events: [] });
  } finally { f.sqlite.close(); }
});
test('same-millisecond prayers keep insertion order and retries never broadcast twice', async () => {
  const f = fixture();
  try {
    f.add('a', 'US'); f.add('b', 'JP'); f.add('b', 'DE'); f.add('c', 'DE');
    const batch = await readPrayerActivity(f.db, 'round-a', 0, now);
    assert.deepEqual(batch.events, [{ id: 'a', country: 'US' }, { id: 'b', country: 'JP' }, { id: 'c', country: 'DE' }]);
    assert.equal(batch.cursor, 3);
    assert.deepEqual((await readPrayerActivity(f.db, 'round-a', batch.cursor, now)).events, []);
    assert(!JSON.stringify(batch).includes('private-browser-hash'));
    assert.deepEqual(Object.keys(batch.events[0]).sort(), ['country', 'id']);
  } finally { f.sqlite.close(); }
});
test('unknown, expired and future locations advance cursor silently; rounds stay separate', async () => {
  const f = fixture();
  try {
    f.add('expired', 'US', now - 10001); f.add('unknown', null); f.add('pseudo', 'XX');
    f.add('fresh', 'DE', now - 10000); f.add('future', 'US', now + 1); f.add('other', 'JP', now, 'round-b');
    const batch = await readPrayerActivity(f.db, 'round-a', 0, now);
    assert.equal(batch.cursor, 5);
    assert.deepEqual(batch.events, [{ id: 'fresh', country: 'DE' }]);
    assert.deepEqual((await readPrayerActivity(f.db, 'round-b', null, now)).events, []);
    assert.deepEqual((await readPrayerActivity(f.db, 'round-b', 5, now)).events, [{ id: 'other', country: 'JP' }]);
  } finally { f.sqlite.close(); }
});
test('bursts are bounded at busy times and indexed by reset round plus insertion cursor', async () => {
  const f = fixture();
  try {
    for (let i = 1; i <= 40; i++) f.add(`prayer-${i}`);
    const batch = await readPrayerActivity(f.db, 'round-a', 0, now);
    assert.equal(batch.cursor, 40);
    assert.equal(batch.events.length, 12);
    assert.equal(batch.events[0].id, 'prayer-29');
    assert.equal(batch.events.at(-1).id, 'prayer-40');
    const plan = f.sqlite.prepare(`EXPLAIN QUERY PLAN ${nextPrayerActivitySql}`).all('round-a', 0);
    assert(plan.some(row => row.detail.includes('prayers_event_idx')));
  } finally { f.sqlite.close(); }
});
test('browser seeds without replay and ignores its own in-flight prayer before POST returns', () => {
  const seen = new Set(), own = new Set(['mine']);
  const batch = { eventId: 'round-a', cursor: 4, events: [{ id: 'mine', country: 'US' }, { id: 'other', country: 'JP' }] };
  assert.deepEqual(consumePrayerActivity('round-a', null, batch, own, seen), { cursor: 4, countries: [] });
  assert.deepEqual(consumePrayerActivity('round-a', 2, batch, own, seen), { cursor: 4, countries: ['JP'] });
  assert.deepEqual(consumePrayerActivity('round-a', 2, batch, own, seen), { cursor: 4, countries: [] });
  assert.deepEqual(consumePrayerActivity('round-a', 5, batch, own, seen), { cursor: 5, countries: [] });
  assert.equal(consumePrayerActivity('round-b', 0, batch, own, seen), null);
});
test('invalid data cannot create flags and deduplication memory stays bounded', () => {
  const seen = new Set(), own = new Set();
  assert.equal(consumePrayerActivity('round-a', 0, { eventId: 'round-a', cursor: NaN, events: [] }, own, seen), null);
  assert.deepEqual(consumePrayerActivity('round-a', 0, { eventId: 'round-a', cursor: 1, events: [{ id: 'x', country: 'XX' }, { country: 'JP' }] }, own, seen), { cursor: 1, countries: [] });
  for (let i = 1; i <= 300; i++) consumePrayerActivity('round-a', i, { eventId: 'round-a', cursor: i + 1, events: [{ id: `p${i}`, country: 'JP' }] }, own, seen);
  assert.equal(seen.size, 256);
});
