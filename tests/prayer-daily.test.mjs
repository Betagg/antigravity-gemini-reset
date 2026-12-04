import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { dailyPrayerIdentity, insertDailyPrayerSql, prayerDay, prayerRateLimitSql, shouldCelebratePrayer, shouldSharePrayer } from '../lib/prayer-daily.mjs';
import { prayerLikeIdentity } from '../lib/prayer-like-identity.mjs';
const req = ip => new Request('https://reset.example/api/prayers', { headers: ip ? { 'CF-Connecting-IP': ip } : {} });

test('daily identity is normalized, day-scoped and separate from post likes', async () => {
  const day = '2026-11-10';
  const one = await dailyPrayerIdentity(req('2001:db8::1'), 'test-secret', day);
  assert.match(one, /^[a-f0-9]{64}$/);
  assert.equal(one, await dailyPrayerIdentity(req('2001:0db8:0:0:0:0:0:1'), 'test-secret', day));
  assert.notEqual(one, await dailyPrayerIdentity(req('2001:db8::1'), 'test-secret', '2026-11-11'));
  assert.notEqual(one, await prayerLikeIdentity(req('2001:db8::1'), 'test-secret'));
  assert.equal(await dailyPrayerIdentity(req(null), 'test-secret', day), null);
  assert.equal(await dailyPrayerIdentity(req('203.0.113.1'), '', day), null);
});
test('UTC day rolls over exactly at midnight, including month boundaries', () => {
  assert.deepEqual(prayerDay(new Date('2026-11-30T23:59:59.999Z')), { day: '2026-11-30', resetsAt: '2026-12-01T00:00:00.000Z' });
  assert.equal(prayerDay(new Date('2026-12-01T00:00:00Z')).day, '2026-12-01');
});
test('daily clicks preserve history and prompt on 3, 28, 53 and 78 across rounds and retries', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec("CREATE TABLE prayers(id TEXT PRIMARY KEY,event_id TEXT NOT NULL,created_at TEXT NOT NULL,country TEXT); INSERT INTO prayers VALUES ('old','old-event','2026-11-09',NULL);");
    db.exec(readFileSync(new URL('../drizzle/0006_overrated_slipstream.sql', import.meta.url), 'utf8'));
    const insert = db.prepare(insertDailyPrayerSql);
    const add = (id, hash = 'ip-one', day = '2026-11-10', event = 'round-one') => insert.all(id, event, 'CN', day, hash, day, hash, day);
    assert.equal(add('first')[0].daily_slot, 1);
    assert.equal(add('first').length, 0);
    const sharePrompts = [];
    for (let i = 2; i <= 100; i++) {
      const slot=add(`id-${i}`, 'ip-one', '2026-11-10', i < 6 ? 'round-one' : 'round-two')[0].daily_slot;
      assert.equal(slot,i); if(shouldSharePrayer(slot)) sharePrompts.push(slot);
    }
    assert.deepEqual(sharePrompts, [3, 28, 53, 78]);
    assert.equal(shouldSharePrayer(add('id-3')[0]?.daily_slot),false);
    assert.equal(shouldSharePrayer(null),false);
    assert.equal(add('other-ip', 'ip-two')[0].daily_slot, 1);
    assert.equal(add('tomorrow', 'ip-one', '2026-11-11')[0].daily_slot, 1);
    assert.equal(add('tomorrow-2', 'ip-one', '2026-11-11')[0].daily_slot, 2);
    assert.equal(shouldSharePrayer(add('tomorrow-3', 'ip-one', '2026-11-11')[0].daily_slot),true);
    assert.equal(shouldSharePrayer(add('tomorrow-3', 'ip-one', '2026-11-11')[0]?.daily_slot),false);
    assert.equal(db.prepare('SELECT count(*) AS n FROM prayers').get().n, 105);
    assert.equal(db.prepare("SELECT country FROM prayers WHERE id='old'").get().country, null);
    assert.equal(db.prepare("SELECT count(*) AS n FROM prayers WHERE country='CN'").get().n, 104);
  } finally { db.close(); }
});
test('burst limits are atomic and expire without a daily cap', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('CREATE TABLE email_rate_limits(key TEXT PRIMARY KEY,count INTEGER NOT NULL,expires_at INTEGER NOT NULL)');
    const hit = (key, now) => db.prepare(prayerRateLimitSql).get(key, now + 10000, now, now, now, 12);
    for (let i = 0; i < 12; i++) assert.equal(hit('browser', 1000).count, i + 1);
    assert.equal(hit('browser', 1001), undefined);
    assert.equal(hit('other', 1001).count, 1);
    assert.equal(hit('browser', 11000).count, 1);
    assert.deepEqual(Array.from({length: 80}, (_, i) => i + 1).filter(shouldSharePrayer), [3, 28, 53, 78]);
  } finally { db.close(); }
});
test('animation appears after 3–5 accepted clicks, and every following gap is 3–5', () => {
  const starts = new Set(), gaps = new Set();
  for(let a = 0; a < 256; a++) for(let b = 0; b < 3; b++) {
    const hash = a.toString(16).padStart(2, '0') + b.toString(16).padStart(2, '0') + '0'.repeat(60);
    const milestones = Array.from({length:80},(_,i)=>i+1).filter(slot=>shouldCelebratePrayer(hash,slot));
    const [first, second] = milestones;
    starts.add(first); gaps.add(second - first);
    assert.ok(first >= 3 && first <= 5 && second <= 10);
    assert.deepEqual(Array.from({length:80},(_,i)=>i+1).filter(slot=>shouldCelebratePrayer(hash,slot)), milestones);
    for (let i = 1; i < milestones.length; i++) assert.ok(milestones[i] - milestones[i - 1] >= 3 && milestones[i] - milestones[i - 1] <= 5);
    assert.ok(80 - milestones.at(-1) < 5);
    assert.ok(milestones.some(slot=>slot>10));
  }
  assert.deepEqual([...starts].sort(), [3,4,5]); assert.deepEqual([...gaps].sort(), [3,4,5]);
  assert.equal(shouldCelebratePrayer('0'.repeat(64),3000000),true);
  assert.equal(shouldCelebratePrayer('0'.repeat(64),3000001),false);
  for(const slot of [undefined,null,0,-1,1.5,Infinity]) assert.equal(shouldCelebratePrayer('0'.repeat(64),slot),false);
});
