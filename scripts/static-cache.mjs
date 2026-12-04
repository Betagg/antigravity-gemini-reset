import { readFile, writeFile } from 'node:fs/promises';
const path = new URL('../dist/client/_headers', import.meta.url);
const original = await readFile(path, 'utf8');
const marker = '# Public versioned visual assets';
const head = original.split(marker)[0].trimEnd();
const rules = ['/images/*', '/fonts/*', '/flags/*'].map(path => `${path}\n  Cache-Control: public, max-age=86400, stale-while-revalidate=604800`).join('\n');
await writeFile(path, `${head}\n\n${marker}\n${rules}\n`);
console.log('Added public image, font and flag cache headers.');
