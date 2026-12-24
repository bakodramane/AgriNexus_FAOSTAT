// UX-11, R-BRAND-03 and D-148: the product carries no FAO or UN mark. The wordmark is a drawn "A" on a rounded
// square beside the name as text; the brand colours are green; no image file is shipped in src; and no token
// is the FAO or UN blue. docs/BRANDING_REVIEW.md section 9 records the same check for a reader.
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

  it('index.html loads no image or icon file', () => {
    const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
    expect(html).not.toMatch(/<img\b|rel=["'](?:shortcut )?icon["']|apple-touch-icon|og:image/i);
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
