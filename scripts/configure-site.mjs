import { readFile, writeFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, extname } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const configPath = join(root, 'content/site-config.json');
const config = JSON.parse(await readFile(configPath, 'utf8'));
if (!process.argv[2]) throw Error('Usage: npm run configure:site -- https://reset.your-domain.com');
const next = new URL(process.argv[2]);
if (next.protocol !== 'https:' || next.username || next.password || next.pathname !== '/' || next.search || next.hash || next.port) {
  throw Error('Use an HTTPS origin without credentials, port, path, query, or fragment.');
}
const previous = new URL(config.origin);
const extensions = new Set(['.ts', '.tsx', '.mjs', '.js', '.json', '.xml', '.txt', '.svg', '.example']);
let changed = 0;
async function update(path) {
  if (path === fileURLToPath(import.meta.url)) return;
  const source = await readFile(path, 'utf8');
  const result = source.replaceAll(previous.origin, next.origin).replaceAll(previous.hostname, next.hostname);
  if (result !== source) { await writeFile(path, result); changed++; }
}
async function walk(path) {
  for (const item of await readdir(path, { withFileTypes: true })) {
    if (item.name.startsWith('.') || item.name === 'node_modules') continue;
    const child = join(path, item.name);
    if (item.isDirectory()) await walk(child);
    else if (extensions.has(extname(item.name))) await update(child);
  }
}
for (const dir of ['app', 'components', 'lib', 'public', 'scripts', 'tests', 'collector']) await walk(join(root, dir));
await update(join(root, 'proxy.ts'));
config.origin = next.origin;
await writeFile(configPath, JSON.stringify(config, null, 2) + '\n');
console.log(`Configured ${next.origin}; updated ${changed} source files. Rebuild before deploying.`);
