import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { clientIp, prayerLikeIdentity } from '../lib/prayer-like-identity.mjs';
const req = (ip, extra = {}) => new Request('https://reset.example/api/prayer-posts/likes', {headers: {...extra, ...(ip ? {'CF-Connecting-IP': ip} : {})}});
test('only edge IP identifies visitors; equivalent IPv6 addresses share identity', async () => {
  assert.equal(clientIp(req(null, {'X-Forwarded-For':'203.0.113.1', 'X-Real-IP':'203.0.113.2'})), null);
  assert.equal(await prayerLikeIdentity(req('invalid'), 'secret'), null);
  assert.equal(await prayerLikeIdentity(req('203.0.113.1'), ''), null);
  const one = await prayerLikeIdentity(req('2001:db8::1'), 'secret');
  assert.equal(one, await prayerLikeIdentity(req('2001:0db8:0:0:0:0:0:1'), 'secret'));
  assert.match(one, /^[a-f0-9]{64}$/);
  assert.notEqual(one, await prayerLikeIdentity(req('2001:db8::2'), 'secret'));
  assert.notEqual(one, await prayerLikeIdentity(req('2001:db8::1'), 'different-secret'));
});
test('database rejects duplicate likes per post and IP while allowing independent likes', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('PRAGMA foreign_keys=ON; CREATE TABLE prayer_posts (id TEXT PRIMARY KEY); INSERT INTO prayer_posts VALUES (\'one\'), (\'two\');');
    db.exec(readFileSync(new URL('../drizzle/0004_military_namor.sql', import.meta.url), 'utf8'));
    const insert = db.prepare('INSERT INTO prayer_post_likes(post_id,ip_hash,created_at) VALUES (?,?,?) ON CONFLICT DO NOTHING');
    for(let i=0;i<10;i++)insert.run('one','same-ip','2026-10-29');
    assert.equal(db.prepare('SELECT count(*) AS n FROM prayer_post_likes').get().n,1);
    insert.run('two','same-ip','2026-10-29');insert.run('one','other-ip','2026-10-29');
    assert.equal(db.prepare('SELECT count(*) AS n FROM prayer_post_likes').get().n,3);
    assert.throws(()=>insert.run('missing','same-ip','2026-10-29'));
  } finally { db.close(); }
});

test('site and X prayers persist idempotent like/unlike states with isolated visitors and origins', async () => {
  const db=new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys=ON; CREATE TABLE prayer_posts (id TEXT PRIMARY KEY); CREATE TABLE site_prayers (id TEXT PRIMARY KEY);');
  db.exec(readFileSync(new URL('../drizzle/0004_military_namor.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('../drizzle/0011_brainy_frank_castle.sql',import.meta.url),'utf8'));
  const x='2115294885289009527', site='site-'+'a'.repeat(64);
  db.prepare('INSERT INTO prayer_posts VALUES (?)').run(x);db.prepare('INSERT INTO site_prayers VALUES (?)').run(site);
  const DB={prepare(query){let args=[];return{bind(...values){args=values;return this;},async first(){return db.prepare(query).get(...args)??null;},query:()=>({query,args})};},async batch(statements){db.exec('BEGIN');try{const results=statements.map(s=>{const {query,args}=s.query();return{results:query.startsWith('SELECT')?db.prepare(query).all(...args):(db.prepare(query).run(...args),[])};});db.exec('COMMIT');return results;}catch(e){db.exec('ROLLBACK');throw e;}}};
  globalThis.__prayerLikeEnv={DB,MONITOR_INGEST_TOKEN:'private-test-only'};
  const source=readFileSync(new URL('../app/api/prayer-posts/likes/route.ts',import.meta.url),'utf8')
    .replace('import { env } from "cloudflare:workers";','const env=globalThis.__prayerLikeEnv;')
    .replace('"@/lib/prayer-like-identity.mjs"',JSON.stringify(new URL('../lib/prayer-like-identity.mjs',import.meta.url).href))
    .replace('"@/lib/site-prayers.mjs"',JSON.stringify(new URL('../lib/site-prayers.mjs',import.meta.url).href));
  const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
  const {POST}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
  const call=(body,ip='192.0.2.1',origin='https://reset.example')=>POST(new Request('https://reset.example/api/prayer-posts/likes',{method:'POST',headers:{origin,'content-type':'application/json',...(ip?{'cf-connecting-ip':ip}:{})},body:JSON.stringify(body)}));
  try{
    assert.equal((await call({id:site},undefined,'https://evil.example')).status,403);
    for(const body of [{id:'site-invalid'},{id:site,liked:'yes'},{id:site,liked:null}])assert.equal((await call(body)).status,400);
    assert.equal((await call({id:'site-'+'b'.repeat(64)})).status,404);
    assert.equal((await call({id:site},null)).status,503);
    for(const id of [site,x]){
      assert.deepEqual(await (await call({id})).json(),{id,likes:1,liked:true});
      assert.equal((await (await call({id,liked:true})).json()).likes,1);
      assert.equal((await (await call({id,liked:true},'192.0.2.2')).json()).likes,2);
      for(let retry=0;retry<2;retry++)assert.deepEqual(await (await call({id,liked:false})).json(),{id,likes:1,liked:false});
      assert.deepEqual(await (await call({id,liked:false},'192.0.2.2')).json(),{id,likes:0,liked:false});
      assert.deepEqual(await (await call({id,liked:true})).json(),{id,likes:1,liked:true});
    }
    db.prepare('DELETE FROM site_prayers WHERE id=?').run(site);
    assert.equal(db.prepare('SELECT count(*) AS n FROM site_prayer_likes').get().n,0);
    assert.equal(db.prepare('SELECT count(*) AS n FROM prayer_post_likes').get().n,1);
  }finally{delete globalThis.__prayerLikeEnv;db.close();}
});
