// Size budget for the initial shell (R-PERF): JS + CSS referenced by dist/index.html,
// gzip-compressed, excluding lazily loaded chunks. Budget: 500 KiB. Run after `npm run build`.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGET_BYTES = 500 * 1024;
const dist = 'dist';
const indexPath = join(dist, 'index.html');

if (!existsSync(indexPath)) {
  console.error('size: dist/index.html not found. Run `npm run build` first.');
  process.exit(2);
}

const html = readFileSync(indexPath, 'utf8');
const refs = new Set();
const patterns = [
  /<script[^>]+type="module"[^>]+src="([^"]+)"/g,
  /<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g,
  /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g,
];
for (const re of patterns) {
  for (const m of html.matchAll(re)) refs.add(m[1]);
}

const base = process.env.AGRINEXUS_BASE ?? '/';
let total = 0;
const rows = [];
for (const ref of refs) {
  if (/^https?:/.test(ref)) {
    console.error(`size: external asset referenced in index.html: ${ref}`);
    process.exit(1);
  }
  const rel = ref.startsWith(base) ? ref.slice(base.length) : ref.replace(/^\//, '');
  const bytes = gzipSync(readFileSync(join(dist, rel)), { level: 9 }).length;
  total += bytes;
  rows.push({ asset: rel, gzipKiB: (bytes / 1024).toFixed(1) });
}
rows.push({ asset: 'index.html', gzipKiB: (gzipSync(html).length / 1024).toFixed(1) });
total += gzipSync(html).length;

console.table(rows);
const verdict = total <= BUDGET_BYTES ? 'within' : 'OVER';
console.log(`Initial shell (gzip): ${(total / 1024).toFixed(1)} KiB, ${verdict} budget of ${BUDGET_BYTES / 1024} KiB`);
process.exit(total <= BUDGET_BYTES ? 0 : 1);
