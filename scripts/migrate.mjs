import { readdir, mkdir, access, copyFile, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const remote = process.argv.includes('--remote');
const config = remote ? '.cloudflare/wrangler.json' : 'dist/server/wrangler.json';
await access(join(root, config));
await mkdir(join(root, '.cloudflare/migrations'), { recursive: true });
const files = (await readdir(join(root, 'drizzle'))).filter(name => /^\d{4}_.+\.sql$/.test(name)).sort();
for (const name of files) await copyFile(join(root, 'drizzle', name), join(root, '.cloudflare/migrations', name));
const parsed = JSON.parse(await readFile(join(root, config), 'utf8'));
const binding = parsed.d1_databases?.find(value => value.binding === 'DB');
if (!binding) throw Error('The built Worker has no DB binding.');
await writeFile(join(root, '.cloudflare/migrations-config.json'), JSON.stringify({
  ...parsed, d1_databases: [{ ...binding, migrations_dir: './migrations' }],
}, null, 2) + '\n');
const args = ['--import', './scripts/sites-env.mjs', './node_modules/wrangler/bin/wrangler.js',
  'd1', 'migrations', 'apply', 'DB', remote ? '--remote' : '--local', '--config', '.cloudflare/migrations-config.json'];
if (!remote) args.push('--persist-to', '.wrangler/state');
const result = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
if (result.error) throw result.error;
process.exit(result.status ?? 1);
