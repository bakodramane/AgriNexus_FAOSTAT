// Theme identity (UX-04, D-146, D-147). Each module resolves to its accent or to the brand green; every
// element that carries an accent also holds the module's icon and visible name (WCAG 1.4.1: colour is
// never the only cue and never carries text); the accent never reaches a data colour.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '@/app/App';
import { MODULES, type ModuleId } from '@/core';
import { en } from '@/i18n/messages/en';
import { ModuleIcon } from '@/ui/icons';
import { renderAtHash } from './render';

const ROOT = join(__dirname, '..', '..');
const SRC = join(ROOT, 'src');
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const TOKENS = readFileSync(join(SRC, 'ui', 'tokens.css'), 'utf8');

/** D-146: the four themed modules; the other five use the brand green. */
const ACCENT: Record<ModuleId, string> = {
  overview: '--brand',
  agriculture: '--theme-agriculture',
  'food-security': '--theme-food-security',
  trade: '--theme-trade',
  climate: '--theme-climate',
  compare: '--brand',
  profile: '--brand',
  catalogue: '--brand',
  build: '--brand',
};

/** What --module-accent is for a module, read from tokens.css the way the cascade reads it. */
function resolve(module: ModuleId): string {
  const own = TOKENS.match(new RegExp(`\\[data-module='${module}'\\]\\s*\\{\\s*--module-accent:\\s*var\\((--[a-z-]+)\\)`));
  if (own) return own[1] as string;
  const base = TOKENS.match(/\[data-module\]\s*\{\s*--module-accent:\s*var\((--[a-z-]+)\)/);
  return base?.[1] as string;
}

describe('each module resolves to its accent or to the brand', () => {
  it.each(MODULES)('%s', (m) => {
    expect(resolve(m)).toBe(ACCENT[m]);
  });
});

describe('the nine icons', () => {
  const markup = MODULES.map((m) => {
    const { container, unmount } = render(<ModuleIcon module={m} />);
    const svg = container.querySelector('svg') as SVGElement;
    const out = { m, svg, html: svg.innerHTML };
    unmount();
    return out;
  });

  it('are nine, each different', () => {
    expect(markup).toHaveLength(9);
    expect(new Set(markup.map((x) => x.html)).size).toBe(9);
  });

  it.each(MODULES)('%s is decorative, uses currentColor, and holds no text', (m) => {
    const { svg, html } = markup.find((x) => x.m === m) as (typeof markup)[number];
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('focusable')).toBe('false');
    expect(svg.getAttribute('stroke')).toBe('currentColor');
    expect(svg.querySelector('text, title, desc, image, use')).toBeNull();
    expect(html).not.toMatch(/#[0-9a-f]{3,6}|rgb\(/i);
    expect(svg.textContent).toBe('');
  });
});

describe('an accent is never alone: its element holds the module icon and visible name', () => {
  const afters: (() => void)[] = [];
  afterEach(() => {
    while (afters.length) afters.pop()?.();
  });

  it.each(MODULES)('%s: the title, the current nav item, and the main region', (m) => {
    const r = renderAtHash(<App />, `#/${m}?v=1`);
    afters.push(r.stop);
    const name = en.modules[m];
    const main = r.container.querySelector('main') as HTMLElement;
    expect(main.getAttribute('data-module')).toBe(m);
    const h1 = main.querySelector('h1') as HTMLElement;
    expect(h1.querySelector(`svg[data-module-icon="${m}"]`)).not.toBeNull();
    expect(h1.textContent).toBe(name);
    const current = screen.getAllByRole('link', { current: 'page' })[0] as HTMLElement;
    expect(current.getAttribute('data-module')).toBe(m);
    expect(current.querySelector(`svg[data-module-icon="${m}"]`)).not.toBeNull();
    expect(current.textContent).toBe(name);
  });

  it('every element carrying data-module, wherever it is, holds its own icon and name', () => {
    for (const m of MODULES) {
      const r = renderAtHash(<App />, `#/${m}?v=1`);
      afters.push(r.stop);
      for (const el of r.container.querySelectorAll<HTMLElement>('[data-module]')) {
        if (el.tagName === 'MAIN') continue; // the region: its own h1 is checked above
        const id = el.getAttribute('data-module') as ModuleId;
        expect(el.querySelector(`svg[data-module-icon="${id}"]`), `${el.tagName}.${el.className}`).not.toBeNull();
        expect(el.textContent, `${el.tagName}.${el.className}`).toContain(en.modules[id]);
      }
    }
  });
});

describe('where the accent is used', () => {
  const css = walk(SRC).filter((f) => f.endsWith('.css'));
  /** Selector blocks whose declarations read --module-accent. */
  const users: { file: string; selector: string }[] = [];
  for (const f of css) {
    if (f.endsWith('tokens.css')) continue;
    const text = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of text.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
      if ((m[2] as string).includes('--module-accent')) users.push({ file: relative(SRC, f), selector: (m[1] as string).trim().replace(/\s+/g, ' ') });
    }
  }

  it('only the page title, the current nav item, and a card that names its module read it', () => {
    expect(users.map((u) => `${u.file}: ${u.selector}`).sort()).toEqual(
      [
        "app/app.css: .shell__nav a[aria-current='page']",
        "app/app.css: .shell__nav a[aria-current='page'] .module-icon",
        'app/app.css: .shell__title',
        'app/app.css: .shell__title .module-icon',
        'ui/ui.css: .value-card[data-module]',
        'ui/ui.css: .value-card__module .module-icon',
      ].sort(),
    );
  });

  it('--theme-* appears only in tokens.css and the module mapping, never as a data colour (D-147)', () => {
    const offenders: string[] = [];
    for (const f of walk(SRC)) {
      if (f.endsWith('tokens.css') || !/\.(css|ts|tsx)$/.test(f)) continue;
      const text = readFileSync(f, 'utf8');
      if (/--theme-|--module-accent/.test(text)) {
        const rel = relative(SRC, f);
        if (!['app/app.css', 'ui/ui.css'].includes(rel)) offenders.push(rel);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('maps, legends, charts, comparison series, and flows read neither --theme-* nor --module-accent', () => {
    const guarded = walk(SRC).filter((f) => {
      const rel = relative(SRC, f).replace(/\\/g, '/');
      if (rel.startsWith('geo/') || rel === 'ui/compare.ts' || rel.startsWith('ui/indicator/')) return true;
      return /^ui\/(Trend|Compare|Scatter)Chart/.test(rel) || /(Chart|Legend|Map|Flow)[A-Za-z]*\.(css|tsx?)$/.test(rel) || readFileSync(f, 'utf8').includes("from 'echarts");
    });
    expect(guarded.length).toBeGreaterThan(10);
    for (const f of guarded) {
      expect(readFileSync(f, 'utf8'), relative(SRC, f)).not.toMatch(/--theme-|--module-accent/);
    }
  });
});
