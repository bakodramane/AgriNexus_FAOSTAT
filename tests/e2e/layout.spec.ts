// Page layout and map panel (UX-05): the content is 80 rem wide, aligned with the header; above 64 rem the
// map has a 22 rem panel beside it, below it the panel stacks under the map; the legend stays next to the map
// at every width; reading order is the DOM order; the Download menu and the keyboard-help disclosure pass axe
// open; the map follows its container; low-bandwidth mode and split maps follow the same layout.
import type { Page } from '@playwright/test';
import { expectNoAxeViolations } from './axe';
import { expect, test } from './data';

/** axe at the top of the page: a control scrolled partly under the sticky header is measured as cramped (UX-03). */
async function axeAtTop(page: Page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectNoAxeViolations(page);
}

const PAGE = './#/agriculture?v=1&i=faostat.qcl.56.5312';
const WIDTHS = [1280, 1024, 768, 360];

async function ready(page: Page, hash = PAGE) {
  await page.goto(hash);
  await expect(page.locator('.geo-frame').first()).toBeVisible();
  await expect(page.getByTestId('map-legend')).toBeVisible();
}

/** The map frame and the legend as the reader sees them. */
async function boxes(page: Page) {
  return page.evaluate(() => {
    const r = (el: Element | null) => {
      const b = (el as HTMLElement).getBoundingClientRect();
      return { left: b.left, right: b.right, top: b.top, bottom: b.bottom };
    };
    const frame = document.querySelector('.geo-frame');
    const legend = document.querySelector('[data-testid="map-legend"]');
    const workspace = document.querySelector('.indicator__workspace') as HTMLElement;
    const gap = parseFloat(getComputedStyle(workspace).getPropertyValue('--indicator-gap')) || 0;
    const remPx = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const gapPx = getComputedStyle(workspace).getPropertyValue('--indicator-gap').trim().endsWith('rem') ? gap * remPx : gap;
    const panel = document.querySelector('.indicator__panel') as HTMLElement;
    const first = panel.querySelector(':scope > .indicator__slot > *:first-child');
    return { frame: r(frame), legend: r(legend), gapPx, legendIsFirst: first === legend, panelWidth: panel.getBoundingClientRect().width };
  });
}

for (const width of WIDTHS) {
  test(`at ${width} px the legend is the first thing beside or under the map, within one panel gap`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await ready(page);
    const b = await boxes(page);
    expect(b.legendIsFirst, 'the legend is the first thing in the panel, so nothing sits between it and the map').toBe(true);
    const beside = width >= 1024;
    const gapX = b.legend.left - b.frame.right;
    const gapY = b.legend.top - b.frame.bottom;
    // The gap is the one panel gap (1 rem); tolerate rounding.
    const gap = b.gapPx || 16;
    if (beside) {
      expect(gapX).toBeGreaterThanOrEqual(-1);
      expect(gapX).toBeLessThanOrEqual(gap + 1);
      expect(b.legend.top).toBeLessThanOrEqual(b.frame.bottom);
      expect(Math.round(b.panelWidth)).toBe(352); // 22 rem
    } else {
      expect(gapY).toBeGreaterThanOrEqual(-1);
      expect(gapY).toBeLessThanOrEqual(gap + 1);
      expect(Math.abs(b.legend.left - b.frame.left)).toBeLessThanOrEqual(1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('the content column is 80 rem wide and lines up with the header at 1440 px', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await ready(page);
  const edges = await page.evaluate(() => {
    const left = (sel: string) => (document.querySelector(sel) as HTMLElement).getBoundingClientRect();
    return { header: left('.shell__bar').left, page: left('.shell__main').left, width: left('.shell__column').width };
  });
  expect(Math.abs(edges.header - edges.page)).toBeLessThanOrEqual(1);
  expect(Math.round(edges.width)).toBe(1280);
});

test('reading and focus order follow the picture: map, then legend, then the controls; no CSS order is used', async ({ page }) => {
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await ready(page);
    const order = await page.evaluate(() => {
      const pos = (sel: string) => document.querySelector(sel) as Node;
      const before = (a: Node, b: Node) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      const frame = pos('.geo-frame');
      const legend = pos('[data-testid="map-legend"]');
      const theme = pos('[data-testid="theme-select"]');
      const period = pos('[data-testid="period-control"]');
      const menu = pos('[data-testid="download-menu"]');
      return { a: before(frame, legend), b: before(legend, theme), c: before(theme, period), d: before(period, menu) };
    });
    expect(order).toEqual({ a: true, b: true, c: true, d: true });
  }
  const orderUses = await page.evaluate(() => [...document.styleSheets].flatMap((s) => [...s.cssRules]).filter((r) => /(^|[;{\s])order:/.test(r.cssText) && /indicator__|geo-/.test(r.cssText)).length);
  expect(orderUses).toBe(0);
});

test('the Download menu holds every file, is named for what it downloads, and passes axe open', async ({ page }) => {
  await ready(page);
  const toggle = page.getByTestId('download-menu-toggle');
  await expect(toggle).toHaveText('Download map data');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByTestId('download-year')).toHaveCount(0);
  await toggle.click();
  for (const id of ['download-year', 'download-series', 'download-metadata', 'export-map-svg', 'export-map-png']) await expect(page.getByTestId(id)).toBeVisible();
  await axeAtTop(page);
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
  await page.goto(`${PAGE}&lang=fr`);
  await expect(page.getByTestId('download-menu-toggle')).toHaveText('Télécharger les données de la carte');
});

test('the keyboard help is a disclosure, closed to begin with, and passes axe open', async ({ page }) => {
  await ready(page);
  const help = page.getByTestId('map-keys-help').first();
  await expect(help).not.toHaveAttribute('open', '');
  await help.locator('summary').click();
  await expect(help).toHaveAttribute('open', '');
  await expect(help).toContainText('arrow keys');
  await axeAtTop(page);
});

test('the selected-area card names the area and its value, and the map and panel follow a window resize', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await ready(page);
  await expect(page.getByTestId('area-card')).toHaveCount(0);
  const simple = page.getByTestId('map-simple');
  if (await simple.isVisible()) await simple.click();
  await page.getByTestId('svg-map').locator('[data-feature="ne:BFA"]').click();
  await expect(page.getByTestId('area-card')).toContainText('Burkina Faso');
  await expect(page.getByTestId('area-card-value')).not.toBeEmpty();
  // Resizing stacks the panel; the map fills its container at both sizes.
  const fill = () =>
    page.evaluate(() => {
      const frame = document.querySelector('.geo-frame') as HTMLElement;
      const map = document.querySelector('.geo-map') as HTMLElement;
      return Math.abs(map.getBoundingClientRect().width - frame.getBoundingClientRect().width);
    });
  expect(await fill()).toBeLessThanOrEqual(1);
  await page.setViewportSize({ width: 700, height: 800 });
  await expect.poll(fill).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('the interactive map resizes with its container when the panel stacks, and on a language switch', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await ready(page);
  test.skip((await page.locator('.geo-frame[data-renderer="interactive"]').count()) === 0, 'this browser has no WebGL: the simple map is shown');
  await expect(page.locator('.geo-map--gl[data-ready="true"]')).toBeVisible();
  const canvasWidth = () => page.evaluate(() => (document.querySelector('.geo-map--gl canvas.maplibregl-canvas') as HTMLCanvasElement).clientWidth);
  const boxWidth = () => page.evaluate(() => (document.querySelector('.geo-map--gl .geo-map__canvas') as HTMLElement).clientWidth);
  expect(Math.abs((await canvasWidth()) - (await boxWidth()))).toBeLessThanOrEqual(1);
  await page.setViewportSize({ width: 800, height: 800 });
  await expect.poll(async () => Math.abs((await canvasWidth()) - (await boxWidth()))).toBeLessThanOrEqual(1);
  await page.goto(`${PAGE}&lang=fr`);
  await expect(page.locator('.geo-map--gl[data-ready="true"]')).toBeVisible();
  expect(Math.abs((await canvasWidth()) - (await boxWidth()))).toBeLessThanOrEqual(1);
});

test('low-bandwidth mode draws the simple map in the same layout, legend first beside or under it', async ({ page }) => {
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`${PAGE}&lite=1`);
    await expect(page.getByTestId('svg-map')).toBeVisible();
    await expect(page.getByTestId('map-legend')).toBeVisible();
    const b = await boxes(page);
    expect(b.legendIsFirst).toBe(true);
    if (width >= 1024) expect(b.legend.left).toBeGreaterThanOrEqual(b.frame.right - 1);
    else expect(b.legend.top).toBeGreaterThanOrEqual(b.frame.bottom - 1);
  }
});

for (const width of WIDTHS) {
  test(`split maps at ${width} px: both maps and the legend are on the page and nothing scrolls sideways`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('./#/compare?v=1');
    await page.getByRole('button', { name: 'Compare on split maps' }).click();
    const left = page.getByRole('region', { name: 'Left map', exact: true });
    const right = page.getByRole('region', { name: 'Right map', exact: true });
    await expect(left).toBeVisible();
    await expect(right).toBeVisible();
    await expect(page.getByTestId('map-legend').first()).toBeVisible();
    const lb = await left.boundingBox();
    const rb = await right.boundingBox();
    // Side by side when there is room for two 24 rem maps, stacked otherwise.
    if (width >= 1024) expect(Math.abs((lb?.y ?? 0) - (rb?.y ?? 1))).toBeLessThanOrEqual(1);
    else expect((rb?.y ?? 0) - (lb?.y ?? 0)).toBeGreaterThan(100);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test('printing puts the panel under the map, the legend first, and leaves the Download menu out', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await ready(page);
  await page.emulateMedia({ media: 'print' });
  const b = await boxes(page);
  expect(b.legend.top).toBeGreaterThanOrEqual(b.frame.bottom - 1);
  expect(b.legendIsFirst).toBe(true);
  await expect(page.getByTestId('download-menu')).toBeHidden();
});
