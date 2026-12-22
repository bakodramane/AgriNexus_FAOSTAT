// Design tokens (UX-01, R-UX-06). Two guards: every token pair that carries text or a control meets
// its WCAG 2.2 contrast in both themes, and no stylesheet other than tokens.css sets a raw colour,
// font size, or radius (print rules excepted: paper has its own inks).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '..', '..', '..', 'src');
const TOKENS = readFileSync(join(SRC, 'ui', 'tokens.css'), 'utf8');

type Theme = Record<string, string>;

function declarations(block: string): Theme {
  const out: Theme = {};
  for (const m of block.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) out[m[1] as string] = (m[2] as string).trim();
  return out;
}

function block(selector: string): string {
  const start = TOKENS.indexOf(selector + ' {');
  if (start < 0) throw new Error(`no ${selector} block in tokens.css`);
  return TOKENS.slice(start, TOKENS.indexOf('}', start));
}

const light = declarations(block(':root'));
const darkExplicit = declarations(block(":root[data-theme='dark']"));
const darkSystem = declarations(block(":root:not([data-theme='light'])"));
const dark: Theme = { ...light, ...darkExplicit };

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const TEXT = 4.5;
const NON_TEXT = 3;

/** [foreground token, background token, minimum ratio] */
const PAIRS: ReadonlyArray<readonly [string, string, number]> = [
  ['--fg', '--bg', TEXT],
  ['--fg', '--surface', TEXT],
  ['--fg', '--surface-subtle', TEXT],
  ['--fg', '--surface-raised', TEXT],
  ['--muted', '--bg', TEXT],
  ['--muted', '--surface', TEXT],
  ['--muted', '--surface-subtle', TEXT],
  ['--link', '--bg', TEXT],
  ['--link', '--surface', TEXT],
  ['--focus', '--bg', NON_TEXT],
  ['--focus', '--surface', NON_TEXT],
  ['--border-strong', '--bg', NON_TEXT],
  ['--border-strong', '--surface', NON_TEXT],
  ['--brand', '--bg', TEXT],
  ['--brand', '--surface', TEXT],
  ['--on-brand', '--brand', TEXT],
  ['--fg', '--brand-tint', TEXT],
  ['--brand', '--brand-tint', TEXT],
  ['--theme-agriculture', '--bg', NON_TEXT],
  ['--theme-agriculture', '--surface', NON_TEXT],
  ['--theme-food-security', '--bg', NON_TEXT],
  ['--theme-food-security', '--surface', NON_TEXT],
  ['--theme-trade', '--bg', NON_TEXT],
  ['--theme-trade', '--surface', NON_TEXT],
  ['--theme-climate', '--bg', NON_TEXT],
  ['--theme-climate', '--surface', NON_TEXT],
  ['--info', '--info-tint', TEXT],
  ['--success', '--success-tint', TEXT],
  ['--warning', '--warning-tint', TEXT],
  ['--danger', '--danger-tint', TEXT],
  ['--fg', '--info-tint', TEXT],
  ['--fg', '--success-tint', TEXT],
  ['--fg', '--warning-tint', TEXT],
  ['--fg', '--danger-tint', TEXT],
];

describe('design tokens: contrast', () => {
  for (const [name, theme] of [
    ['light', light],
    ['dark', dark],
  ] as const) {
    it.each(PAIRS)(`${name}: %s on %s is at least %d:1`, (fg, bg, min) => {
      const a = theme[fg];
      const b = theme[bg];
      expect(a, fg).toMatch(/^#[0-9a-f]{6}$/);
      expect(b, bg).toMatch(/^#[0-9a-f]{6}$/);
      expect(contrast(a as string, b as string)).toBeGreaterThanOrEqual(min);
    });
  }

  it('the system-preference dark block and the explicit dark block are the same', () => {
    expect(darkSystem).toEqual(darkExplicit);
  });

  it('every colour token of the light theme has a dark value', () => {
    const colours = Object.keys(light).filter((k) => /^#[0-9a-f]{6}$/.test(light[k] as string));
    expect(colours.filter((k) => !(k in darkExplicit))).toEqual([]);
  });

  it('shadows are removed under forced colours', () => {
    const forced = TOKENS.slice(TOKENS.indexOf('@media (forced-colors: active)'));
    expect(forced).toMatch(/--shadow-1:\s*none/);
    expect(forced).toMatch(/--shadow-2:\s*none/);
  });
});

function stylesheets(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return stylesheets(p);
    return e.name.endsWith('.css') && e.name !== 'tokens.css' ? [p] : [];
  });
}

/** The stylesheet without its `@media print { … }` blocks. */
function withoutPrint(css: string): string {
  let out = '';
  let i = 0;
  for (;;) {
    const at = css.indexOf('@media print', i);
    if (at < 0) return out + css.slice(i);
    out += css.slice(i, at);
    let depth = 0;
    let j = css.indexOf('{', at);
    do {
      if (css[j] === '{') depth += 1;
      if (css[j] === '}') depth -= 1;
      j += 1;
    } while (depth > 0 && j < css.length);
    i = j;
  }
}

describe('design tokens: stylesheets use them', () => {
  const files = stylesheets(SRC);

  it('finds the stylesheets', () => {
    expect(files.length).toBeGreaterThanOrEqual(10);
  });

  it.each(files.map((f) => [f.slice(SRC.length + 1), f] as const))('%s has no raw colour, font size, or radius', (_, file) => {
    const css = withoutPrint(readFileSync(file, 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).toEqual([]);
    const sizes = [...css.matchAll(/font-size:\s*([^;]+);/g)].map((m) => (m[1] as string).trim());
    expect(sizes.filter((v) => !/^(var\(--text-[a-z0-9]+\)|inherit|[0-9.]+em|[0-9.]+%)$/.test(v))).toEqual([]);
    const radii = [...css.matchAll(/border-radius:\s*([^;]+);/g)].map((m) => (m[1] as string).trim());
    expect(radii.filter((v) => !/^(var\(--radius-[a-z]+\)|0|50%)$/.test(v))).toEqual([]);
  });
});
