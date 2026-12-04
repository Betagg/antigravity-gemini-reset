import { readFileSync } from 'node:fs';
const args = process.argv.slice(2);
const value = flag => args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined;
const local = args.includes('--local');
const base = local ? 'http://127.0.0.1:5184' : 'https://reset.example';
const actions = [['--approve','approve'],['--request-changes','request-changes'],['--pause','pause'],['--resume','resume'],['--close','close']];
const selected = actions.filter(([flag]) => args.includes(flag));
if (selected.length > 1) throw Error('Choose one operation.');
const knownFlags = new Set(['--local', '--list', '--starts-at', '--note', ...actions.map(([flag]) => flag)]);
for (let i = 0; i < args.length; i++) {
  if (!knownFlags.has(args[i])) throw Error('Unknown argument. See docs/advertising.md.');
  if (!['--local','--list'].includes(args[i])) { if (!args[++i] || args[i].startsWith('--')) throw Error('Missing argument value.'); }
}
const settings = readFileSync(new URL(local ? '../.env.local' : '../collector/.env', import.meta.url), 'utf8');
const get = name => {
  const line = settings.match(new RegExp(`^${name}=(.+)$`, 'm'))?.[1]?.trim();
  return line?.replace(/^(["'])(.*)\1$/, '$2');
};
const token = process.env.AGY_SPONSOR_ADMIN_TOKEN || get('AGY_SPONSOR_ADMIN_TOKEN') || get(local ? 'MONITOR_INGEST_TOKEN' : 'MONITOR_TOKEN');
if (!token) throw Error('Management credential is missing.');
const id = selected.length ? value(selected[0][0]) : null;
if (id && !/^[a-f0-9]{64}$/.test(id)) throw Error('Supply an order ID from --list.');
const response = await fetch(base + '/api/sponsor-admin', {
  method: id ? 'PATCH' : 'GET', redirect: 'error', signal: AbortSignal.timeout(30_000),
  headers: { Authorization: `Bearer ${token}`, Origin: base, ...(id ? { 'Content-Type': 'application/json' } : {}) },
  ...(id ? { body: JSON.stringify({ id, action: selected[0][1], startsAt: value('--starts-at'), note: value('--note') }) } : {}),
});
if (!response.ok) throw Error(`Management request failed (${response.status}); credential details are not logged.`);
const result = await response.json();
if (result.orders) result.orders = result.orders.map(({ logo, ...order }) => order);
console.log(JSON.stringify(result, null, 2));
