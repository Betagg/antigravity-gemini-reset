import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { sitePrayerIdentity, prayerFeedUnion, validPrayerCursorId } from '../lib/site-prayers.mjs';
const templates=JSON.parse(readFileSync(new URL('../content/prayer-messages.json',import.meta.url),'utf8'));
const thanks=JSON.parse(readFileSync(new URL('../content/prayer-thanks.json',import.meta.url),'utf8'));
const source=readFileSync(new URL('../app/api/site-prayers/route.ts',import.meta.url),'utf8')
  .replace('import { env } from "cloudflare:workers";', 'const env=globalThis.__sitePrayerTestEnv;')
  .replace('import messages from "@/content/prayer-messages.json";', 'const messages='+JSON.stringify(templates)+';')
  .replace('import thanks from "@/content/prayer-thanks.json";', 'const thanks='+JSON.stringify(thanks)+';')
  .replace('"@/lib/site-prayers.mjs"',JSON.stringify(new URL('../lib/site-prayers.mjs',import.meta.url).href));
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
function fixture(){const sql=new DatabaseSync(':memory:');
 sql.exec('CREATE TABLE prayer_posts(id TEXT PRIMARY KEY, handle TEXT, name TEXT, avatar_url TEXT, text TEXT, posted_at TEXT); CREATE TABLE prayer_post_likes(post_id TEXT, ip_hash TEXT); CREATE TABLE prayers(id TEXT); CREATE TABLE reset_events(id TEXT);');
 sql.exec(readFileSync(new URL('../drizzle/0010_jittery_loa.sql',import.meta.url),'utf8'));
 sql.exec(readFileSync(new URL('../drizzle/0011_brainy_frank_castle.sql',import.meta.url),'utf8'));
 const DB={prepare(query){let args=[];return {bind(...a){args=a;return this;},async first(){return sql.prepare(query).get(...args)||null;},async run(){return sql.prepare(query).run(...args);}};},async batch(statements){sql.exec('BEGIN');try{const results=[];for(const statement of statements){const result=await statement.run();results.push({meta:{changes:Number(result.changes)}});}sql.exec('COMMIT');return results;}catch(error){sql.exec('ROLLBACK');throw error;}}};
 return {sql,env:{DB,MONITOR_INGEST_TOKEN:'private-test-only'}};
}
const req=(body,origin='https://reset.example')=>new Request('https://reset.example/api/site-prayers',{method:'POST',headers:{origin,'content-type':'application/json','cf-connecting-ip':'192.0.2.1'},body:JSON.stringify(body)});

test('one-click site publication requires consent, builds trusted text, retries safely and caps daily writes',async()=>{
 const {sql,env}=fixture();globalThis.__sitePrayerTestEnv=env;
 const {POST,DELETE}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
 const body={consent:true,language:'zh-CN',index:0,shareId:crypto.randomUUID(),text:'Injected text',handle:'fake'};
 try {
  assert.equal((await POST(req(body,'https://evil.example'))).status,403);
  for(const change of [{consent:false},{language:'__proto__'},{index:-1},{index:1.5},{index:999},{shareId:'bad'},{phase:'other'},{phase:'thanks',index:4}]) assert.equal((await POST(req({...body,...change}))).status,400);
  let response=await POST(req(body));assert.equal(response.status,200);const result=await response.json();assert.equal(result.status,'published');
  assert.equal((await POST(req(body))).status,200);assert.equal(sql.prepare('SELECT count(*) AS n FROM site_prayers').get().n,1);
  const saved=sql.prepare('SELECT * FROM site_prayers').get();assert.equal(saved.text,templates['zh-CN'][0]+'\n\n@Agy_Reset\nhttps://reset.example/');assert.equal(saved.consent_version,'site-prayer-v1');
  const thankBody={...body,phase:'thanks',shareId:crypto.randomUUID()};
  assert.equal((await POST(req(thankBody))).status,200);
  assert.equal(sql.prepare('SELECT text FROM site_prayers WHERE id<>?').get(saved.id).text,thanks['zh-CN'][0]+'\n\n@Agy_Reset\nhttps://reset.example/');
  for(let i=0;i<3;i++) assert.equal((await POST(req({...body,shareId:crypto.randomUUID()}))).status,200);
  assert.equal((await POST(req({...body,shareId:crypto.randomUUID()}))).status,429);
  assert.equal((await POST(req(body))).status,200);assert.equal(sql.prepare('SELECT count(*) AS n FROM site_prayers').get().n,5);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM prayer_posts').get().n,0);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM prayers').get().n,0);assert.equal(sql.prepare('SELECT count(*) AS n FROM reset_events').get().n,0);
  const remove=(records,token='private-test-only')=>DELETE(new Request('https://reset.example/api/site-prayers',{method:'DELETE',headers:{'content-type':'application/json',authorization:`Bearer ${token}`},body:JSON.stringify({records})}));
  const selected={id:saved.id,text:saved.text,postedAt:saved.posted_at};
  sql.prepare('INSERT INTO site_prayer_likes VALUES (?,?,?)').run(saved.id,'viewer','2026-11-22');
  assert.equal((await remove([selected],'wrong')).status,401);
  assert.equal((await remove([{...selected,id:'2115294885289009527'}])).status,400);
  assert.equal((await remove([])).status,400);
  assert.deepEqual(await (await remove([{...selected,text:'Different prayer'}])).json(),{deletedIds:[]});
  assert.deepEqual(await (await remove([{...selected,postedAt:'2000-01-01T00:00:00Z'}])).json(),{deletedIds:[]});
  assert.equal(sql.prepare('SELECT count(*) AS n FROM site_prayers').get().n,5);
  assert.deepEqual(await (await remove([selected])).json(),{deletedIds:[saved.id]});
  assert.deepEqual(await (await remove([selected])).json(),{deletedIds:[]});
  assert.equal(sql.prepare('SELECT count(*) AS n FROM site_prayers').get().n,4);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM site_prayer_likes').get().n,0);
 } finally {delete globalThis.__sitePrayerTestEnv;sql.close();}
});

test('site identity is private, normalized and scoped to day and share intent',async()=>{
 const request=ip=>new Request('https://reset.example',{headers:{'cf-connecting-ip':ip}}),id=crypto.randomUUID();
 const a=await sitePrayerIdentity(request('2001:db8::1'),'secret','2026-11-20',id);
 assert.deepEqual(a,await sitePrayerIdentity(request('2001:0db8:0:0:0:0:0:1'),'secret','2026-11-20',id));
 assert.notEqual(a.id,(await sitePrayerIdentity(request('2001:db8::1'),'secret','2026-11-20',crypto.randomUUID())).id);
 assert.notEqual(a.ipHash,(await sitePrayerIdentity(request('2001:db8::1'),'secret','2026-11-21',id)).ipHash);
 assert.equal(await sitePrayerIdentity(new Request('https://reset.example'),'secret','2026-11-20',id),null);
 assert.ok(validPrayerCursorId(a.id));assert.ok(validPrayerCursorId('2115294885289009527'));assert.equal(validPrayerCursorId('site-bad'),false);
});

test('mixed site/X feed paginates ties without exposing network identities or inventing X attribution',()=>{
 const {sql}=fixture();try {
  sql.prepare('INSERT INTO prayer_posts VALUES (?,?,?,?,?,?)').run('2115294885289009527','real','Real','https://pbs.twimg.com/a.jpg','Verified','2026-11-19T00:00:00.000Z');
  sql.exec("INSERT INTO prayer_post_likes VALUES ('2115294885289009527','viewer')");
  for(let i=1;i<=4;i++) sql.prepare('INSERT INTO site_prayers VALUES (?,?,?,?,?,?,?,?)').run('site-'+String(i).padStart(64,'0'),'Site prayer','en','2026-11-20T00:00:00.000Z','site-prayer-v1','private-network','2026-11-20',i);
  sql.prepare('INSERT INTO site_prayer_likes VALUES (?,?,?)').run('site-'+String(4).padStart(64,'0'),'viewer','2026-11-20');
  const first=sql.prepare(`SELECT * FROM (${prayerFeedUnion}) ORDER BY postedAt DESC,id DESC LIMIT 3`).all('viewer','viewer');assert.equal(first.length,3);
  assert.equal(first[0].likes,1);assert.equal(first[0].liked,1);
  const last=first.at(-1),next=sql.prepare(`SELECT * FROM (${prayerFeedUnion}) WHERE postedAt<? OR (postedAt=? AND id<?) ORDER BY postedAt DESC,id DESC`).all('viewer','viewer',last.postedAt,last.postedAt,last.id);
  assert.equal(new Set([...first,...next].map(p=>p.id)).size,5);
  for(const p of [...first,...next]){assert.equal('ip_hash' in p,false);if(p.source==='site'){assert.equal(p.handle,null);assert.equal(p.avatarUrl,null);}else{assert.equal(p.handle,'real');assert.equal(p.likes,1);assert.equal(p.liked,1);}}
 } finally {sql.close();}
});
