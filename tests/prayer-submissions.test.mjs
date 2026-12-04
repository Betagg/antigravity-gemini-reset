import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { parsePrayerLink, prayerSubmissionIdentity, insertPrayerSubmissionSql } from '../lib/prayer-submissions.mjs';
import { dailyPrayerIdentity } from '../lib/prayer-daily.mjs';

test('public permalink parser strips tracking and rejects drafts, credentials and URL spoofing', () => {
  const result = { id: '2115294885289009527', handle: 'betaboxs', sourceUrl: 'https://x.com/betaboxs/status/2115294885289009527' };
  for (const host of ['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com']) assert.deepEqual(parsePrayerLink(`https://${host}/betaboxs/status/2115294885289009527/?s=20#share`), result);
  for (const input of [null, {}, '', 'https://twitter.com/intent/tweet?text=prayer', 'https://x.com/betaboxs', 'https://x.com/i/status/2115294885289009527', 'https://x.com.evil.test/betaboxs/status/2115294885289009527', 'https://x.com@evil.test/betaboxs/status/2115294885289009527', 'https://user:pass@x.com/betaboxs/status/2115294885289009527', 'http://x.com/betaboxs/status/2115294885289009527', 'https://x.com:444/betaboxs/status/2115294885289009527', 'https://x.com/beta-boxs/status/2115294885289009527', 'https://x.com/betaboxs/status/123', 'https://x.com/betaboxs/status/2115294885289009527/photo/1', 'https://127.0.0.1/private']) assert.equal(parsePrayerLink(input), null, String(input));
});

test('submission privacy identity is normalized, day-scoped and independent of prayer counts', async () => {
  const req = ip => new Request('https://reset.example/api/prayer-submissions', { headers: ip ? { 'CF-Connecting-IP': ip } : {} });
  const one = await prayerSubmissionIdentity(req('2001:db8::1'), 'test-secret', '2026-11-19');
  assert.match(one, /^[a-f0-9]{64}$/);
  assert.equal(one, await prayerSubmissionIdentity(req('2001:0db8:0:0:0:0:0:1'), 'test-secret', '2026-11-19'));
  assert.notEqual(one, await prayerSubmissionIdentity(req('2001:db8::1'), 'test-secret', '2026-11-20'));
  assert.notEqual(one, await dailyPrayerIdentity(req('2001:db8::1'), 'test-secret', '2026-11-19'));
  assert.equal(await prayerSubmissionIdentity(req(null), 'test-secret', '2026-11-19'), null);
  assert.equal(await prayerSubmissionIdentity(req('203.0.113.1'), '', '2026-11-19'), null);
});

test('migration keeps verified feed intact; queued links remain pending, deduplicate and obey atomic daily cap', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec("CREATE TABLE prayer_posts(id TEXT PRIMARY KEY); INSERT INTO prayer_posts VALUES ('verified-old'); CREATE TABLE prayers(id TEXT PRIMARY KEY); INSERT INTO prayers VALUES ('click-old');");
    db.exec(readFileSync(new URL('../drizzle/0007_slippery_shotgun.sql', import.meta.url), 'utf8'));
    const query = db.prepare(insertPrayerSubmissionSql);
    const add = (id, ip = 'ip-one', day = '2026-11-19') => query.all(id, 'example', `https://x.com/example/status/${id}`, `${day}T01:00:00Z`, 'public-prayer-v1', ip, day, ip, day);
    assert.equal(add('10000000001').length, 1);
    assert.equal(add('10000000001').length, 0);
    assert.equal(add('10000000001', 'another-ip').length, 0);
    for (let i = 2; i <= 5; i++) assert.equal(add(`1000000000${i}`).length, 1);
    for (let i = 6; i < 20; i++) assert.equal(add(`1000000000${i}`).length, 0);
    assert.equal(add('20000000001', 'ip-two').length, 1);
    assert.equal(add('30000000001', 'ip-one', '2026-11-20').length, 1);
    assert.equal(db.prepare('SELECT count(*) AS n FROM prayer_submissions WHERE status = ?').get('pending').n, 7);
    assert.equal(db.prepare('SELECT count(*) AS n FROM prayer_posts').get().n, 1);
    assert.equal(db.prepare('SELECT count(*) AS n FROM prayers').get().n, 1);
    assert.equal(db.prepare('SELECT max(daily_slot) AS n FROM prayer_submissions').get().n, 5);
  } finally { db.close(); }
});
