import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { prayerCountry, normalizeCountry, countryFlagSrc, prayerCountryTotals } from '../lib/prayer-country.mjs';

test('known country totals plus unknown prayers reconcile with the total, including historical rows', () => {
  assert.deepEqual(prayerCountryTotals([{country:null,count:19},{country:'DE',count:1},{country:'US',count:1}]), {
    count:21, countries:[{country:'DE',count:1},{country:'US',count:1}], unknownCount:19,
  });
  assert.deepEqual(prayerCountryTotals([]), {count:0,countries:[],unknownCount:0});
  assert.deepEqual(prayerCountryTotals([{country:'XX',count:2}]), {count:2,countries:[],unknownCount:2});
});

test('country attribution uses edge metadata and never browser locale or pseudo-codes', () => {
  const req = new Request('https://example.com', {headers:{'Accept-Language':'es-ES','X-Country':'ES'}});
  assert.equal(prayerCountry(req), null);
  Object.defineProperty(req, 'cf', {value:{country:'JP'}});
  assert.equal(prayerCountry(req), 'JP');
  assert.equal(prayerCountry(new Request('https://example.com', {headers:{'CF-IPCountry':'DE'}})), 'DE');
  for(const x of ['XX','T1','ZZ','us','<script>','',null]) assert.equal(normalizeCountry(x), null);
  assert.equal(countryFlagSrc('JP'), '/flags/jp.svg');
  assert.equal(countryFlagSrc('XX'), '');
});
test('migration preserves historical counts; country totals stay within the current reset and retries are idempotent', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec("CREATE TABLE prayers(id TEXT PRIMARY KEY,event_id TEXT NOT NULL,created_at TEXT NOT NULL); INSERT INTO prayers VALUES ('old','reset-a','2026-11-01');");
    db.exec(readFileSync(new URL('../drizzle/0005_warm_romulus.sql', import.meta.url),'utf8'));
    const insert=db.prepare('INSERT INTO prayers(id,event_id,created_at,country) VALUES (?,?,?,?) ON CONFLICT DO NOTHING');
    insert.run('one','reset-a','2026-11-05','US');insert.run('one','reset-a','2026-11-05','JP');
    insert.run('two','reset-a','2026-11-05','US');insert.run('three','reset-b','2026-11-05','JP');
    assert.equal(db.prepare('SELECT count(*) AS n FROM prayers WHERE event_id=?').get('reset-a').n,3);
    assert.deepEqual({...db.prepare('SELECT country,count(*) AS n FROM prayers WHERE event_id=? AND country IS NOT NULL GROUP BY country').get('reset-a')},{country:'US',n:2});
    assert.equal(db.prepare('SELECT country FROM prayers WHERE id=?').get('old').country,null);
    assert.equal(db.prepare('SELECT count(*) AS n FROM prayers WHERE event_id=?').get('new-reset').n,0);
  } finally {db.close();}
});
