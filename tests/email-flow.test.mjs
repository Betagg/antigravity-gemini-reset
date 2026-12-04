import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {EMAIL_ORIGIN} from '../lib/email-alerts.ts';
const source=readFileSync(new URL('../lib/email-service.ts',import.meta.url),'utf8').replace('"./email-alerts"',JSON.stringify(new URL('../lib/email-alerts.ts',import.meta.url).href));
const {subscribeEmail,emailAction,drainEmails}=await import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64'));
function fixture(){const sql=new DatabaseSync(':memory:');sql.exec(readFileSync(new URL('../drizzle/0009_flippant_pixie.sql',import.meta.url),'utf8'));sql.exec('CREATE TABLE reset_events(id TEXT PRIMARY KEY,announced_at TEXT,recorded_at TEXT);');
 const DB={prepare(query){let args=[];return{bind(...a){args=a;return this;},async first(){return sql.prepare(query).get(...args)||null;},async all(){return{results:sql.prepare(query).all(...args)};},async run(){return sql.prepare(query).run(...args);}};},async batch(statements){return Promise.all(statements.map(s=>s.run()));}};
 return{sql,env:{DB,MONITOR_INGEST_TOKEN:'test-only-salt',RESEND_API_KEY:'test-only-key',EMAIL_FROM:'Antigravity <test@example.com>'}};}
const request=(email,origin=EMAIL_ORIGIN)=>new Request(EMAIL_ORIGIN+'/api/email/subscribe',{method:'POST',headers:{origin,'Content-Type':'application/json','cf-connecting-ip':'192.0.2.1'},body:JSON.stringify({email})});
const action=(url,method='POST')=>new Request(url,{method,headers:{origin:EMAIL_ORIGIN,'Content-Type':'application/x-www-form-urlencoded'},...(method==='POST'?{body:new URL(url).searchParams.toString()}:{})});
test('double opt-in, safe GET, duplicate subscriptions, reset dedupe and one-click unsubscribe',async()=>{
 const {sql,env}=fixture(),original=globalThis.fetch,sent=[];
 globalThis.fetch=async(_,options)=>{sent.push(options);return Response.json({id:'mock'});};
 try{
 assert.equal((await subscribeEmail(request('a@example.com','https://bad.example'),env)).status,403);
 assert.equal((await subscribeEmail(request('bad'),env)).status,400);
 assert.equal((await subscribeEmail(request('a@example.com'),{...env,RESEND_API_KEY:undefined})).status,503);
 assert.equal((await subscribeEmail(request('a@example.com'),env)).status,200);
 let body=JSON.parse(sent[0].body);const link=body.text.match(/Confirm reset alerts: (\S+)/)[1];
 assert.doesNotMatch(body.html,/email-logo-varun-smile/);
 await emailAction(action(link,'GET'),env);assert.equal(sql.prepare('SELECT status FROM email_subscriptions').get().status,'pending');
 await emailAction(action(link),env);assert.equal(sql.prepare('SELECT status FROM email_subscriptions').get().status,'active');
 await subscribeEmail(request('a@example.com'),env);assert.equal(sent.length,1);
 const at=new Date(Date.now()+2000).toISOString();sql.prepare('INSERT INTO reset_events VALUES (?,?,?)').run('reset',at,at);
 await drainEmails(env);await drainEmails(env);assert.equal(sent.length,2);assert.equal(sql.prepare('SELECT status FROM email_deliveries').get().status,'sent');
 const resetMail=JSON.parse(sent[1].body);
 assert.ok(resetMail.html.includes(`src="${EMAIL_ORIGIN}/images/email-logo-varun-smile-v1.png" alt="" width="56" height="56"`));
 assert.equal(resetMail.subject,'Antigravity reset confirmed');
 const unsub=JSON.parse(sent[1].body).headers['List-Unsubscribe'].slice(1,-1);
 await emailAction(new Request(unsub,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'List-Unsubscribe=One-Click'}),env);
 assert.equal(sql.prepare('SELECT status FROM email_subscriptions').get().status,'unsubscribed');
 }finally{globalThis.fetch=original;sql.close();}
});
test('expired confirmation, retry identity and no historical reset broadcast to new subscribers',async()=>{
 const {sql,env}=fixture(),original=globalThis.fetch,sent=[];let status=200;
 globalThis.fetch=async(_,options)=>{sent.push(options);return Response.json({},{status});};
 try{
 await subscribeEmail(request('expired@example.com'),env);const link=JSON.parse(sent[0].body).text.match(/Confirm reset alerts: (\S+)/)[1];sql.exec('UPDATE email_subscriptions SET confirm_expires_at=1');await emailAction(action(link),env);assert.equal(sql.prepare('SELECT status FROM email_subscriptions').get().status,'pending');
 const now=Date.now();sql.prepare("INSERT INTO email_subscriptions(id,email,status,created_at,updated_at,confirmed_at) VALUES ('active','active@example.com','active',?,?,?)").run(now-10000,now-10000,now-10000);
 const recent=new Date(now).toISOString(),old=new Date(now-20000).toISOString();sql.prepare('INSERT INTO reset_events VALUES (?,?,?)').run('old',old,recent);sql.prepare('INSERT INTO reset_events VALUES (?,?,?)').run('new',recent,recent);
 status=429;await drainEmails(env);assert.equal(sql.prepare('SELECT count(*) AS n FROM email_deliveries').get().n,1);assert.equal(sql.prepare('SELECT status FROM email_deliveries').get().status,'pending');
 sql.exec('UPDATE email_deliveries SET next_attempt_at=0');status=200;await drainEmails(env);
 assert.equal(sent[1].headers['Idempotency-Key'],sent[2].headers['Idempotency-Key']);assert.equal(sql.prepare('SELECT status FROM email_deliveries').get().status,'sent');
 }finally{globalThis.fetch=original;sql.close();}
});
