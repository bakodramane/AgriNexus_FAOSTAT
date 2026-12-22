// M6-04 accessibility checks (R-UX-06, R-UX-07; WCAG 2.2 AA): every module, in English and French, on
// the desktop and 360 px projects. Runs on the fixture release, or on a locally built real release when
// AGRINEXUS_E2E_RELEASE names one. These are automated checks: they do not stand in for a screen reader
// or a physical phone (docs/a11y/MANUAL_REVIEW_SCRIPT.md).
import type { Page } from '@playwright/test';
import { expectNoAxeViolations } from './axe';
import { expect, serveRealRelease, test } from './data';
import { openNav } from './shell';

const ROUTES = [
  'overview',
  'agriculture/m49:854',
  'food-security',
  'trade',
  'climate',
  'compare?cmp=m49:854,m49:384',
  'profile/m49:854',
  'catalogue',
  'catalogue?cv=domains',
  'catalogue?cv=examples',
  'catalogue?cv=glossary',
  'build',
];

const url = (route: string, lang: string) => {
  const [path, query] = route.split('?');
  return `./#/${path}?v=1&lang=${lang}${query ? `&${query}` : ''}`;
};

/**
 * The view has loaded: its heading, nothing busy, and no "Loading" note. Content that arrives later
 * would move the focused control off screen in the middle of a keyboard pass.
 */
async function settled(page: Page) {
  await expect(page.locator('main h1')).toBeVisible();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator('main [role="status"]').filter({ hasText: /^(Loading|Chargement)/ })).toHaveCount(0, { timeout: 30_000 });
  if (page.url().includes('#/catalogue')) await expect(page.getByTestId('catalogue-module')).toBeVisible({ timeout: 30_000 });
}

async function open(page: Page, route: string, lang = 'en') {
  await serveRealRelease(page);
  await page.goto(url(route, lang));
  await settled(page);
}

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Text cut off by its own box: hidden overflow with more content than fits. */
const clipped = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((el) => {
        const s = getComputedStyle(el);
        if (el.closest('.sr-only, [hidden], svg, .maplibregl-map') || !el.textContent?.trim() || el.clientWidth <= 1) return false;
        const x = ['hidden', 'clip'].includes(s.overflowX) && el.scrollWidth > el.clientWidth + 1;
        const y = ['hidden', 'clip'].includes(s.overflowY) && el.scrollHeight > el.clientHeight + 1;
        return x || y;
      })
      .map((el) => `${el.tagName.toLowerCase()}.${el.className}: ${(el.textContent ?? '').trim().slice(0, 40)}`),
  );

/** Headings, landmarks, tables, and the page language, as assistive technology reads them. */
const structure = (page: Page) =>
  page.evaluate(() => {
    const shown = (el: Element) => (el as HTMLElement).checkVisibility();
    const levels = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(shown).map((h) => Number(h.tagName[1]));
    const skipped = levels.flatMap((l, i) => (i > 0 && l > (levels[i - 1] as number) + 1 ? [`h${levels[i - 1]} then h${l}`] : []));
    const tables = [...document.querySelectorAll('table')].filter(shown);
    return {
      h1: levels.filter((l) => l === 1).length,
      skipped,
      main: document.querySelectorAll('main').length,
      header: document.querySelectorAll('body header:not(main header)').length,
      footer: document.querySelectorAll('body footer:not(main footer)').length,
      unnamedTables: tables.filter((t) => !t.querySelector('caption') && !t.getAttribute('aria-label') && !t.getAttribute('aria-labelledby')).length,
      headersWithoutScope: tables.flatMap((t) => [...t.querySelectorAll('th:not([scope])')].map((th) => th.textContent ?? '')),
      lang: document.documentElement.lang,
    };
  });

/**
 * Targets under 24 × 24 CSS px that also fail the spacing exception (WCAG 2.5.8): a 24 px circle on the
 * target's centre meets another target. Links inside a sentence are exempt (inline).
 */
const smallTargets = (page: Page) =>
  page.evaluate(() => {
    const selector = 'a[href], button, select, input:not([type="hidden"]), textarea, summary, [tabindex="0"]';
    const targets = [...document.querySelectorAll<HTMLElement>(selector)]
      .filter((el) => el.checkVisibility({ visibilityProperty: true }) && !el.closest('.sr-only, .shell__skip'))
      .map((el) => {
        // A control in a label is as big as the label.
        const box = (el.matches('input[type="radio"], input[type="checkbox"]') ? (el.closest('label') ?? el) : el).getBoundingClientRect();
        return { el, box };
      })
      .filter(({ box }) => box.width > 0 && box.height > 0);
    const inline = (el: HTMLElement) => {
      if (el.tagName !== 'A' || !getComputedStyle(el).display.startsWith('inline')) return false;
      const own = el.textContent?.trim().length ?? 0;
      return (el.parentElement?.textContent?.trim().length ?? 0) > own;
    };
    return targets
      .filter(({ el, box }) => {
        if ((box.width >= 24 && box.height >= 24) || inline(el)) return false;
        const cx = box.x + box.width / 2;
        const cy = box.y + box.height / 2;
        return targets.some((o) => {
          if (o.el === el || o.el.contains(el) || el.contains(o.el)) return false;
          const dx = Math.max(o.box.left - cx, 0, cx - o.box.right);
          const dy = Math.max(o.box.top - cy, 0, cy - o.box.bottom);
          return Math.hypot(dx, dy) < 12;
        });
      })
      .map(({ el, box }) => `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}" ${Math.round(box.width)}×${Math.round(box.height)}`);
  });

interface Stop {
  id: number;
  name: string;
  by?: string;
  ring: boolean;
  obscured: boolean;
  where: 'skip' | 'body' | 'other';
}

/** The focused element: whether a focus ring is drawn, and whether something else covers it. */
const focusedStop = (page: Page) =>
  page.evaluate((): Stop => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return { id: 0, name: 'body', ring: true, obscured: false, where: 'body' };
    const w = window as unknown as { a11yIds?: WeakMap<Element, number>; a11yNext?: number };
    w.a11yIds ??= new WeakMap();
    if (!w.a11yIds.has(el)) w.a11yIds.set(el, (w.a11yNext = (w.a11yNext ?? 0) + 1));
    const drawn = (node: Element) => {
      const s = getComputedStyle(node);
      return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none';
    };
    // The first line box: a link that wraps has a bounding box whose centre is not on the link.
    const box = el.getClientRects()[0] ?? el.getBoundingClientRect();
    const x = Math.min(Math.max(box.left + box.width / 2, 0), innerWidth - 1);
    const y = Math.min(Math.max(box.top + Math.min(box.height / 2, 12), 0), innerHeight - 1);
    const top = document.elementFromPoint(x, y);
    const label = el.closest('label');
    return {
      id: w.a11yIds.get(el) ?? 0,
      by: top ? `${top.tagName.toLowerCase()}.${top.getAttribute('class') ?? ''}` : '',
      name: `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}"`,
      ring: drawn(el) || (label !== null && drawn(label)),
      obscured: !!top && !el.contains(top) && !top.contains(el) && !(label?.contains(top) ?? false),
      where: el.classList.contains('shell__skip') ? 'skip' : 'other',
    };
  });

for (const route of ROUTES) {
  for (const lang of ['en', 'fr']) {
    test(`${route} (${lang}): axe, structure, and target size`, async ({ page }) => {
      await open(page, route, lang);
      await expectNoAxeViolations(page);
      const s = await structure(page);
      expect.soft(s, 'headings, landmarks, tables, and language').toEqual({
        h1: 1,
        skipped: [],
        main: 1,
        header: s.header,
        footer: 1,
        unnamedTables: 0,
        headersWithoutScope: [],
        lang,
      });
      expect.soft(await smallTargets(page), 'targets under 24 px without spacing').toEqual([]);
    });
  }

  test(`${route}: reflow at 320 px, text at 200%, and text spacing`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, route, 'fr');
    await expect.soft.poll(() => sideways(page), { message: '320 CSS px (400% zoom)' }).toBe(0);

    // The Content Security Policy refuses a <style> element, so the overrides go in through the CSSOM.
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.evaluate(() => document.documentElement.style.setProperty('font-size', '200%', 'important'));
    await expect.soft.poll(() => sideways(page), { message: '200% text, sideways' }).toBe(0);
    expect.soft(await clipped(page), '200% text, clipped').toEqual([]);
    await page.evaluate(() => document.documentElement.style.removeProperty('font-size'));

    await page.setViewportSize({ width: 360, height: 740 });
    await page.evaluate(() => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(
        '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-block-end: 2em !important; }',
      );
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    });
    await expect.soft.poll(() => sideways(page), { message: 'text spacing, sideways' }).toBe(0);
    expect.soft(await clipped(page), 'text spacing, clipped').toEqual([]);
  });

  test(`${route}: keyboard only, with visible and unobscured focus and no trap`, async ({ page }) => {
    test.setTimeout(180_000); // a real release lists some 200 areas: hundreds of Tab presses, not one slow step
    await open(page, route);
    await page.keyboard.press('Tab');
    expect((await focusedStop(page)).where, 'the skip link is the first stop').toBe('skip');
    await page.keyboard.press('Enter');
    await expect(page.locator('main h1')).toBeFocused();

    // A fresh load, so that the Tab order starts again at the top of the page.
    await page.reload();
    await settled(page);
    const seen = new Set<number>();
    const noRing: string[] = [];
    const covered: string[] = [];
    let wrapped = false;
    let last = -1;
    let repeats = 0;
    for (let i = 0; i < 1500 && !wrapped; i += 1) {
      await page.keyboard.press('Tab');
      const stop = await focusedStop(page);
      repeats = stop.id === last ? repeats + 1 : 0;
      last = stop.id;
      expect(repeats, `focus stuck on ${stop.name}`).toBeLessThan(3);
      if (stop.where === 'body' || (seen.size > 3 && stop.where === 'skip')) wrapped = true;
      else if (!seen.has(stop.id)) {
        seen.add(stop.id);
        if (!stop.ring) noRing.push(stop.name);
        if (stop.obscured) covered.push(`${stop.name} under ${stop.by}`);
      }
    }
    expect.soft(wrapped, `Tab leaves the page after ${seen.size} stops (no trap)`).toBe(true);
    expect.soft(noRing, 'stops without a visible focus indicator').toEqual([]);
    expect.soft(covered, 'stops covered by something else (2.4.11)').toEqual([]);
  });

  test(`${route}: reduced motion leaves nothing animating or playing`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, route);
    const address = page.url();
    await expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0);
    await expect(page.getByTestId('period-play')).toHaveCount(0);
    expect(page.url()).toBe(address);
  });
}

test('focus moves to the page heading when the module changes', async ({ page }) => {
  await open(page, 'overview');
  for (const name of ['Agriculture', 'Food security', 'Trade', 'Climate & Resources', 'Compare', 'Country profile', 'Data catalogue', 'Build with FAOSTAT', 'Overview']) {
    await openNav(page);
    await page.getByRole('navigation', { name: 'Modules' }).getByRole('link', { name, exact: true }).press('Enter');
    await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeFocused();
  }
});

// Screenshots for the review, written only when AGRINEXUS_A11Y_SHOTS names a folder; never committed.
test('forced colours: screenshots for the review', async ({ page }, info) => {
  const dir = process.env.AGRINEXUS_A11Y_SHOTS;
  test.skip(!dir, 'AGRINEXUS_A11Y_SHOTS is not set');
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
  for (const route of ['agriculture/m49:854', 'compare?cmp=m49:854,m49:384', 'catalogue']) {
    await open(page, route);
    await page.screenshot({ path: `${dir}/${info.project.name}-${route.split(/[/?]/)[0]}.png`, fullPage: true });
  }
});

test('catalogue filters announce how many entries are left (4.1.3)', async ({ page }) => {
  await open(page, 'catalogue');
  const count = page.getByTestId('catalogue-result-count');
  await expect(count).toHaveAttribute('role', 'status');
  await page.getByRole('searchbox').last().fill('no such indicator');
  await expect(count).toContainText('(0)');
});

test('the selected area has a halo under its outline, on the simple map (1.4.11)', async ({ page }) => {
  await serveRealRelease(page);
  await page.goto('./#/agriculture/m49:854?v=1&lite=1');
  await expect(page.getByTestId('map-selected').first()).toBeAttached({ timeout: 30_000 });
  await expect(page.getByTestId('map-selected-halo').first()).toBeAttached();
});

test('forced colours keep the zoom icons dark on white', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' });
  await open(page, 'agriculture/m49:854');
  test.skip(!(await page.getByTestId('map-interactive').isVisible()), 'this browser offers no WebGL');
  const icon = page.locator('.maplibregl-ctrl-zoom-in .maplibregl-ctrl-icon');
  await expect(icon).toHaveCSS('filter', 'none', { timeout: 30_000 });
  await expect(page.locator('.maplibregl-ctrl-group')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});

test('the interactive map can be moved without dragging (2.5.7)', async ({ page }) => {
  await open(page, 'agriculture/m49:854');
  test.skip(!(await page.getByTestId('map-interactive').isVisible()), 'this browser offers no WebGL');
  await expect(page.getByTestId('gl-map')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  const canvas = page.locator('.geo-map__canvas canvas');
  const before = await canvas.screenshot();
  await page.getByTestId('map-moveRight').click();
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
});

test('opening and leaving an indicator page moves focus to the page heading (2.4.3)', async ({ page }) => {
  await open(page, 'catalogue');
  const heading = page.getByRole('heading', { level: 1 });
  await page.locator('[data-testid^="catalogue-series-"] a').first().press('Enter');
  await expect(page.getByTestId('catalogue-series-detail')).toBeVisible();
  await expect(heading).toBeFocused();
  await page.getByTestId('catalogue-back').press('Enter');
  await expect(page.getByTestId('catalogue-module')).toBeVisible();
  await expect(heading).toBeFocused();
});

test('Escape dismisses the map and chart tooltips without moving the pointer (1.4.13)', async ({ page }) => {
  await serveRealRelease(page);
  await page.goto('./#/agriculture/m49:854?v=1');
  // Not low-bandwidth mode: a real release then holds the earlier years, and the trend, back.
  await expect(page.locator('.geo-frame')).toBeVisible({ timeout: 30_000 });
  const simple = page.getByTestId('map-simple');
  if (await simple.isVisible()) await simple.click();
  const map = page.getByTestId('svg-map');
  await map.locator('[data-geo="m49:854"]').first().hover({ force: true });
  await expect(page.getByTestId('map-tooltip')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('map-tooltip')).toHaveCount(0);

  const chart = page.getByTestId('trend-chart');
  await chart.hover();
  const tip = chart.locator('div').filter({ hasText: /\d{4}/ }).last();
  await expect(tip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tip).toBeHidden();
});
