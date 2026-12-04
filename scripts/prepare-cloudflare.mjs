import { readFile, writeFile, mkdir } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const readJson = async path => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const target = await readJson('cloudflare/deployment.json');
if (!/^[a-f0-9]{32}$/.test(target.account_id) || !/^[a-f0-9-]{36}$/.test(target.database_id) ||
    !/^[a-z0-9][a-z0-9-]{0,62}$/.test(target.name) || typeof target.database_name !== 'string' || !target.database_name) {
  throw Error('Configure your own Cloudflare account, Worker name, database name and D1 ID first.');
}
const build = await readJson('dist/server/wrangler.json');
const config = {
  ...build, name: target.name, account_id: target.account_id,
  main: '../dist/server/index.js', assets: { directory: '../dist/client' },
  d1_databases: [{ binding: 'DB', database_name: target.database_name, database_id: target.database_id }],
  workers_dev: true, preview_urls: false,
};
delete config.topLevelName;
delete config.dev;
await mkdir(new URL('.cloudflare/', root), { recursive: true });
await writeFile(new URL('.cloudflare/wrangler.json', root), JSON.stringify(config, null, 2) + '\n');
console.log('Prepared .cloudflare/wrangler.json. No deployment or remote data changes were made.');
