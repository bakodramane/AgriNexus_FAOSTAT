// UX-11, R-BRAND-03 and D-148: the product carries no FAO or UN mark. The wordmark is a drawn "A" on a rounded
// square beside the name as text; the brand colours are green; no image file is shipped in src; and no token
// is the FAO or UN blue. docs/BRANDING_REVIEW.md section 9 records the same check for a reader.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '..', '..');
const SRC = join(ROOT, 'src');

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]));
}

const hex = (value: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)) as [number, number, number];

describe('no FAO or UN marks (R-BRAND-03)', () => {
  it('ships no image or emblem file in src or at the repository root', () => {
    const images = files(SRC).filter((file) => /\.(svg|png|jpe?g|gif|webp|avif|ico|bmp|tiff?)$/i.test(file));
    expect(images).toEqual([]);
    const root = readdirSync(ROOT).filter((name) => /\.(svg|png|jpe?g|gif|webp|avif|ico)$/i.test(name));
    expect(root).toEqual([]);
  });

  it('the one tab icon is public/favicon.svg, and nothing else is shipped as an image or icon (D-155)', () => {
    expect(readdirSync(join(ROOT, 'public')).sort()).toEqual(['favicon.svg']);
    const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
    expect(html).not.toMatch(/<img\b|apple-touch-icon|og:image|twitter:image|rel=["']manifest["']|rel=["']mask-icon["']|\.(png|jpe?g|gif|webp|avif|ico)\b/i);
    const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]);
    expect(links).toEqual(['<link rel="icon" type="image/svg+xml" href="/favicon.svg" />']);
  });

  it('every committed SVG file is well-formed XML that a browser can draw (the tab icon once held a comment with two hyphens in a row)', () => {
    const listed = spawnSync('git', ['ls-files', '*.svg'], { cwd: ROOT, encoding: 'utf8' });
    const svgs = listed.stdout.split('\n').filter(Boolean);
    expect(svgs).toContain('public/favicon.svg');
    for (const file of svgs) {
      const doc = new DOMParser().parseFromString(readFileSync(join(ROOT, file), 'utf8'), 'image/svg+xml');
      expect(doc.getElementsByTagName('parsererror').length, `${file} does not parse as XML`).toBe(0);
      expect(doc.documentElement.localName, file).toBe('svg');
      expect(doc.documentElement.namespaceURI, file).toBe('http://www.w3.org/2000/svg');
    }
  });

  it('the tab icon is the wordmark: same rounded square, same A, same colours, and no text or other motif (D-155, D-148)', () => {
    const icon = readFileSync(join(ROOT, 'public', 'favicon.svg'), 'utf8');
    const body = icon.replace(/<!--[\s\S]*?-->/g, '');
    expect(new Set([...body.matchAll(/<([a-z]+)\b/g)].map((m) => m[1]))).toEqual(new Set(['svg', 'rect', 'path']));
    expect(body).not.toMatch(/https?:\/\/(?!www\.w3\.org\/2000\/svg)|href=|<(image|use|text|circle|ellipse|polygon|g|style|script)\b|FAO|FAOSTAT|United Nations|\bUN\b/);
    const wordmark = readFileSync(join(SRC, 'app', 'Wordmark.tsx'), 'utf8');
    const d = /className="wordmark__stroke"\s+d="([^"]+)"/.exec(wordmark)?.[1];
    expect(d).toBeTruthy();
    expect(body).toContain(`d="${d}"`);
    expect(body).toMatch(/<rect x="1" y="1" width="22" height="22" rx="6" fill="#1a5c38"\/>/);
    const tokens = readFileSync(join(SRC, 'ui', 'tokens.css'), 'utf8');
    expect(tokens).toMatch(/^\s*--brand:\s*#1a5c38;/m);
    expect(tokens).toMatch(/^\s*--on-brand:\s*#ffffff;/m);
    expect(body).toContain('stroke="#ffffff"');
    expect(Buffer.byteLength(icon)).toBeLessThan(2048);
  });

  it('the wordmark is a drawn A on a rounded square, with the name as text and nothing else', () => {
    const source = readFileSync(join(SRC, 'app', 'Wordmark.tsx'), 'utf8')
      .replace(/\/\/[^\n]*/g, '')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    const elements = [...source.matchAll(/<([a-z]+)\b/g)].map((m) => m[1]);
    expect(new Set(elements)).toEqual(new Set(['span', 'svg', 'rect', 'path']));
    expect(source).not.toMatch(/FAO|FAOSTAT|United Nations|\bUN\b/);
    expect(source).not.toMatch(/<(image|use|text|circle|ellipse|polygon|g)\b/);
  });

  it('the brand colour is green in both themes and no token is the FAO or UN blue', () => {
    const tokens = readFileSync(join(SRC, 'ui', 'tokens.css'), 'utf8');
    for (const name of ['--brand', '--brand-tint']) {
      const values = [...tokens.matchAll(new RegExp(`^\\s*${name}:\\s*(#[0-9a-f]{6});`, 'gim'))].map((m) => hex(m[1] as string));
      expect(values.length, name).toBeGreaterThanOrEqual(2);
      for (const [r, g, b] of values) expect(g > r && g > b, `${name} is green`).toBe(true);
    }
    const all = [...tokens.matchAll(/#[0-9a-f]{6}\b/gi)].map((m) => m[0].toLowerCase());
    expect(all.filter((value) => ['#009edb', '#0071b9'].includes(value))).toEqual([]);
  });
});
