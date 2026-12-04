import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { voteWindow, voteIdentity, votePercentage, voteSnapshotSql, upsertVoteSql, removeVoteSql } from '../lib/reset-votes.mjs';
import { dailyPrayerIdentity } from '../lib/prayer-daily.mjs';
const req = (ip) => new Request('https://example.com/api/reset-votes', { headers: ip ? { 'CF-Connecting-IP': ip } : {} });
test('weekly window follows Pacific Monday, including daylight saving changes', () => {
  assert.deepEqual(voteWindow(new Date('2026-11-23T07:59:59.999Z')), {day:'week:2026-11-16:start',start:'2026-11-16T08:00:00.000Z',end:'2026-11-23T08:00:00.000Z',weekStart:'2026-11-16T08:00:00.000Z',repeat:false});
  assert.equal(voteWindow(new Date('2026-11-23T08:00:00Z')).day,'week:2026-11-23:start');
  assert.equal(voteWindow(new Date('2026-12-01T03:00:00Z')).day,'week:2026-11-30:start');
  assert.equal(voteWindow(new Date('2027-01-01T03:00:00Z')).day,'week:2026-12-28:start');
  assert.equal(voteWindow(new Date('2027-01-04T08:00:00Z')).day,'week:2027-01-04:start');
  assert.equal(voteWindow(new Date('2026-03-08T12:00:00Z')).weekStart,'2026-03-02T08:00:00.000Z');
  assert.equal(voteWindow(new Date('2026-03-08T12:00:00Z')).end,'2026-03-09T07:00:00.000Z');
  assert.equal(voteWindow(new Date('2026-11-01T12:00:00Z')).end,'2026-11-02T08:00:00.000Z');
});
test('percentage comes only from votes, including 45 percent and empty states', () => {
  assert.equal(votePercentage(0, 0), null);
  assert.equal(votePercentage(9, 11), 45);
  assert.equal(votePercentage(1, 2), 33);
  assert.equal(votePercentage(0, 8), 0);
  assert.equal(votePercentage(8, 0), 100);
});
test('identity ignores untrusted forwarded headers, separates features and days and normalizes IPv6', async () => {
  const a = await voteIdentity(req('2001:db8::1'), 'test-only', '2026-11-20');
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.equal(a, await voteIdentity(req('2001:0db8:0:0:0:0:0:1'), 'test-only', '2026-11-20'));
  assert.notEqual(a, await voteIdentity(req('2001:db8::1'), 'test-only', '2026-11-21'));
  assert.notEqual(a, await dailyPrayerIdentity(req('2001:db8::1'), 'test-only', '2026-11-20'));
  assert.equal(await voteIdentity(new Request('https://example.com', { headers: { 'x-forwarded-for': '1.2.3.4' } }), 'test-only', '2026-11-20'), null);
  assert.equal(await voteIdentity(req('1.2.3.4'), '', '2026-11-20'), null);
});
test('weekly totals, retry/change/cancel, legacy isolation and stale-round closure', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec("CREATE TABLE reset_events (id TEXT PRIMARY KEY, announced_at TEXT NOT NULL); INSERT INTO reset_events VALUES ('old', '2026-11-13T23:38:00Z');");
    db.exec(readFileSync(new URL('../drizzle/0008_futuristic_junta.sql', import.meta.url), 'utf8'));
    const w = voteWindow(new Date('2026-11-20T10:00:00Z'));
    const snapshot = ip => ({...db.prepare(voteSnapshotSql).get(ip, w.start, w.end, w.day)});
    const cast = (ip, choice, day = w.day) => db.prepare(upsertVoteSql).run(day, ip, choice, '2026-11-20T10:00:00Z', w.start, w.end);
    assert.deepEqual(snapshot('a'), { yes: 0, no: 0, mine: null, closed: 0 });
    for (let i = 0; i < 10; i++) cast('a', 1);
    assert.deepEqual(snapshot('a'), { yes: 1, no: 0, mine: 1, closed: 0 });
    cast('a', 0); cast('b', 1); cast('a', 1, '2026-11-19');
    assert.deepEqual(snapshot('a'), { yes: 1, no: 1, mine: 0, closed: 0 });
    db.prepare(removeVoteSql).run(w.day, 'a', w.start, w.end);
    assert.deepEqual(snapshot('a'), { yes: 1, no: 0, mine: null, closed: 0 });
    db.exec("INSERT INTO reset_events VALUES ('today', '2026-11-20T07:00:00+08:00');");
    cast('c', 1); cast('b', 0);
    db.prepare(removeVoteSql).run(w.day, 'b', w.start, w.end);
    assert.deepEqual(snapshot('b'), { yes: 1, no: 0, mine: 1, closed: 1 });
    assert.equal(db.prepare('SELECT count(*) AS n FROM reset_events').get().n, 2);
  } finally { db.close(); }
});

test('a confirmed reset opens a fresh prospective weekly round without copying any earlier votes',()=>{
 const now=new Date('2026-11-20T10:00:00Z'),events=[{id:'new',announcedAt:'2026-11-20T07:00:00Z'},{id:'future',announcedAt:'2026-11-21T07:00:00Z'}];
 const w=voteWindow(now,events);assert.equal(w.day,'week:2026-11-16:new');assert.equal(w.start,'2026-11-20T07:00:00.001Z');assert.equal(w.repeat,true);
 assert.equal(voteWindow(now,[...events].reverse()).day,w.day);
 const db=new DatabaseSync(':memory:');try{
  db.exec('CREATE TABLE reset_events(id TEXT PRIMARY KEY, announced_at TEXT NOT NULL)');
  db.exec(readFileSync(new URL('../drizzle/0008_futuristic_junta.sql',import.meta.url),'utf8'));
  db.prepare('INSERT INTO reset_events VALUES (?,?)').run('new',events[0].announcedAt);
  db.prepare('INSERT INTO reset_votes VALUES (?,?,?,?)').run('2026-11-20','visitor',1,now.toISOString());
  db.prepare('INSERT INTO reset_votes VALUES (?,?,?,?)').run('week:2026-11-16:start','visitor',0,now.toISOString());
  db.prepare(upsertVoteSql).run(w.day,'visitor',1,now.toISOString(),w.start,w.end);
  assert.deepEqual({...db.prepare(voteSnapshotSql).get('visitor',w.start,w.end,w.day)},{yes:1,no:0,mine:1,closed:0});
  db.prepare('INSERT INTO reset_events VALUES (?,?)').run('newer','2026-11-20T09:00:00Z');
  db.prepare(upsertVoteSql).run(w.day,'other',0,now.toISOString(),w.start,w.end);
  assert.equal(db.prepare(voteSnapshotSql).get('visitor',w.start,w.end,w.day).closed,1);
  assert.equal(db.prepare('SELECT count(*) AS n FROM reset_votes').get().n,3);
 }finally{db.close();}
});
