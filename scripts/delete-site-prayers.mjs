import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const file = process.argv[2];
if (!file || process.argv.length !== 3) throw Error('Pass a reviewed private JSON file containing exact records.');
const input = JSON.parse(readFileSync(resolve(file), 'utf8'));
if (!Array.isArray(input.records) || !input.records.length || input.records.length > 10 ||
  input.records.some(p => !p || !/^site-[a-f0-9]{64}$/.test(p.id ?? '') || typeof p.text !== 'string' ||
    typeof p.postedAt !== 'string' || !Number.isFinite(Date.parse(p.postedAt)))) throw Error('Invalid reviewed records.');
const base = 'https://reset.example';
async function feed() {
  const posts = []; let cursor;
  for (let page = 0; page < 100; page++) {
    const q = new URLSearchParams({ limit: '30', ...(cursor ?? {}) });
    const r = await fetch(`${base}/api/prayer-posts?${q}`, { redirect: 'error', signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw Error(`Feed verification failed (${r.status}).`);
    const data = await r.json(); posts.push(...data.posts);
    if (!data.next) return posts;
    cursor = data.next;
  }
  throw Error('Feed exceeds verification bound; no deletion performed.');
}
const before = await feed();
for (const expected of input.records) {
  const actual = before.find(p => p.id === expected.id);
  if (!actual || actual.source !== 'site' || actual.text !== expected.text || actual.postedAt !== expected.postedAt) throw Error('Selection differs from the live record; no deletion performed.');
}
writeFileSync(`${resolve(file)}.before.json`, JSON.stringify({ checkedAt: new Date().toISOString(), posts: before }, null, 2));
const settings = readFileSync(new URL('../collector/.env', import.meta.url), 'utf8');
let token = settings.match(/^MONITOR_TOKEN=(.+)$/m)?.[1]?.trim();
if (token && /^(["']).*\1$/.test(token)) token = token.slice(1, -1);
if (!token) throw Error('Local moderation credential is missing.');
const response = await fetch(`${base}/api/site-prayers`, { method: 'DELETE', redirect: 'error', signal: AbortSignal.timeout(30000),
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(input) });
if (!response.ok) throw Error(`Deletion failed (${response.status}); no credential details logged.`);
const result = await response.json(), ids = new Set(input.records.map(p => p.id)), after = await feed();
if (result.deletedIds?.length !== ids.size || after.some(p => ids.has(p.id)) || before.some(p => !ids.has(p.id) && !after.some(next => next.id === p.id))) throw Error('Deletion readback differs from the requested selection. Inspect the private backup.');
const evidence = { checkedAt: new Date().toISOString(), deletedIds: result.deletedIds, otherRecordsPreserved: true, postsBefore: before.length, postsAfter: after.length };
writeFileSync(`${resolve(file)}.result.json`, JSON.stringify(evidence, null, 2));
console.log(JSON.stringify(evidence));
