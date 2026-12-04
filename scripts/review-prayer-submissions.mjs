import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), local = args.includes('--local');
const rejectAt = args.indexOf('--reject'), rejectId = rejectAt < 0 ? null : args[rejectAt + 1];
if (rejectAt >= 0 && !/^\d{10,25}$/.test(rejectId ?? '')) throw Error('Pass --reject followed by an inspected post ID.');
if (args.some((arg, i) => arg !== '--local' && !(rejectAt >= 0 && (i === rejectAt || i === rejectAt + 1)))) throw Error('Use [--local] [--reject POST_ID].');
const credentialFile = new URL(local ? '../.env.local' : '../collector/.env', import.meta.url);
const settings = readFileSync(fileURLToPath(credentialFile), 'utf8');
let token = settings.match(local ? /^MONITOR_INGEST_TOKEN=(.+)$/m : /^MONITOR_TOKEN=(.+)$/m)?.[1]?.trim();
if (token && /^(["']).*\1$/.test(token)) token = token.slice(1, -1);
if (!token) throw Error('Local review credential is missing.');
const base = local ? 'http://127.0.0.1:3107' : 'https://reset.example';
const response = await fetch(`${base}/api/prayer-submissions`, {
  method: rejectId ? 'PATCH' : 'GET', redirect: 'error', signal: AbortSignal.timeout(30000),
  headers: { Authorization: `Bearer ${token}`, ...(rejectId ? { 'Content-Type': 'application/json' } : {}) },
  ...(rejectId ? { body: JSON.stringify({ id: rejectId, decision: 'reject' }) } : {}),
});
if (!response.ok) throw Error(`Review request failed (${response.status}); no credential details are logged.`);
console.log(JSON.stringify(await response.json(), null, 2));
