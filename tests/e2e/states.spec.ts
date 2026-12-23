// Empty, withheld, loading, and error states (UX-09). Skeletons keep the height of what replaces them (within
// 4 px), the page's layout shift stays under 0.1 on Agriculture and the home, and each kind of state passes axe in
// both themes. The long boxes (legend, area card, table) are checked on a locally built real release
// (AGRINEXUS_E2E_RELEASE), as the fixture release is too small to fill them; the others run on the fixture.
import type { Page } from '@playwright/test';
import { expectNoAxeViolations } from './axe';
import { readFileSync } from 'node:fs';
import { expect, REAL_RELEASE_DIR, releaseFile, serveRealRelease, serveRelease, test } from './data';

const FIXTURE_AGRICULTURE = './#/agriculture/m49:854?v=1&i=faostat.qcl.56.5510';
const REAL_AGRICULTURE = './#/agriculture/m49:854?v=1&i=faostat.qcl.56.5510';
const TOLERANCE = 4;

/** Holds every request that matches (the shards by default) until the returned function is called, so the loading state can be measured. */
async function holdShards(page: Page, pattern = '**/shards/**'): Promise<() => void> {
  let open!: () => void;
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  await page.route(pattern, async (route) => {
    await gate;
    await route.fallback();
  });
  return open;
}

async function height(page: Page, selector: string): Promise<number> {
  const box = await page.locator(selector).first().boundingBox();
  expect(box, `${selector} is on the page`).not.toBeNull();
  return (box as { height: number }).height;
}

test('the loading region has one status message and no skeleton remains once the values arrive', async ({ page }) => {
  const open = await holdShards(page);
  await page.goto(FIXTURE_AGRICULTURE);
  await expect(page.locator('[data-skeleton="map"]')).toBeVisible();
  await expect(page.getByTestId('stage-loading').getByRole('status')).toHaveCount(1);
  await expect(page.getByTestId('stage-loading').locator('[data-skeleton]')).toHaveAttribute('aria-hidden', 'true');
  open();
  await expect(page.getByTestId('values-table')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('[data-skeleton]')).toHaveCount(0);
});

test('the chart skeleton holds the height of the trend canvas', async ({ page }) => {
  const open = await holdShards(page);
  await page.goto(FIXTURE_AGRICULTURE);
  await expect(page.locator('[data-skeleton="chart"]')).toBeVisible();
  const chartSkeleton = await height(page, '[data-skeleton="chart"]');
  open();
  await expect(page.getByTestId('trend-chart')).toBeVisible({ timeout: 30_000 });
  const chart = await height(page, '[data-testid="trend-chart"]');
  expect(Math.abs(chart - chartSkeleton), `chart skeleton ${chartSkeleton} against canvas ${chart}`).toBeLessThanOrEqual(TOLERANCE);
});

test.describe('on a real release', () => {
  test.skip(!REAL_RELEASE_DIR, 'set AGRINEXUS_E2E_RELEASE to a locally built release');

  test('the value card keeps its height when its value arrives', async ({ page }) => {
    await serveRealRelease(page);
    const open = await holdShards(page, '**/index/latest/**');
    await page.goto('./#/?v=1');
    const loading = page.locator('[data-testid^="card-"][data-skeleton="card"]').first();
    await expect(loading).toBeVisible({ timeout: 30_000 });
    const id = (await loading.getAttribute('data-testid')) as string;
    const before = (await loading.boundingBox())?.height ?? 0;
    open();
    await expect(page.getByTestId(id)).not.toHaveAttribute('aria-busy', 'true', { timeout: 30_000 });
    const after = await height(page, `[data-testid="${id}"]`);
    expect(Math.abs(after - before), `loading card ${before} against loaded card ${after}`).toBeLessThanOrEqual(TOLERANCE);
  });

  test('every box holds its final height: map, legend, area card, chart, and table', async ({ page }) => {
    await serveRealRelease(page);
    const open = await holdShards(page);
    await page.goto(REAL_AGRICULTURE);
    for (const shape of ['map', 'legend', 'area', 'chart', 'table']) await expect(page.locator(`[data-skeleton="${shape}"]`)).toBeVisible({ timeout: 30_000 });
    const held = {
      map: await height(page, '[data-skeleton="map"]'),
      legend: await height(page, '[data-skeleton="legend"]'),
      area: await height(page, '[data-skeleton="area"]'),
      chart: await height(page, '[data-skeleton="chart"]'),
      table: await height(page, '[data-skeleton="table"]'),
    };
    open();
    await expect(page.getByTestId('values-table')).toBeVisible({ timeout: 40_000 });
    await expect(page.getByTestId('trend-chart')).toBeVisible({ timeout: 40_000 });
    const loaded = {
      map: await height(page, '.indicator__map'),
      legend: await height(page, '.geo-legend'),
      area: await height(page, '.indicator__area'),
      chart: await height(page, '[data-testid="trend-chart"]'),
      table: await height(page, '.table-scroll'),
    };
    for (const k of Object.keys(held) as (keyof typeof held)[]) expect(Math.abs(loaded[k] - held[k]), `${k}: skeleton ${held[k]} against loaded ${loaded[k]}`).toBeLessThanOrEqual(TOLERANCE);
  });
});

/** The layout shift of one page load, from a PerformanceObserver that ignores shifts within 500 ms of input. */
async function shift(page: Page, url: string, ready: string): Promise<number> {
  await page.goto('about:blank');
  await page.addInitScript(() => {
    (window as unknown as { __cls: number }).__cls = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto(url);
  await page.waitForSelector(ready, { timeout: 40_000 });
  await page.waitForTimeout(1500);
  return page.evaluate(() => (window as unknown as { __cls: number }).__cls);
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] as number;

for (const [name, url, ready] of [
  ['Agriculture', FIXTURE_AGRICULTURE, '[data-testid="values-table"]'],
  ['the home', './#/?v=1', '[data-testid="headlines"][aria-busy="false"]'],
] as const) {
  test(`${name} shifts less than 0.1 (median of three loads)`, async ({ page }, info) => {
    test.setTimeout(120_000);
    const runs: number[] = [];
    for (let i = 0; i < 3; i++) runs.push(await shift(page, url, ready));
    info.annotations.push({ type: 'cls', description: runs.map((r) => r.toFixed(3)).join(' ') });
    expect(median(runs), `layout shift of three loads: ${runs.join(', ')}`).toBeLessThan(0.1);
  });
}

test.describe('axe on each kind of state, in both themes', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`withheld (partner trade held back by third-party terms) in ${scheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      const manifest = JSON.parse(readFileSync(releaseFile('fixture-0001/manifest.json'), 'utf8')) as Record<string, unknown>;
      const entry = JSON.parse(readFileSync(releaseFile('fixture-0001/entry.json'), 'utf8')) as Record<string, unknown>;
      const pointer = JSON.parse(readFileSync(releaseFile('current.json'), 'utf8')) as Record<string, unknown>;
      const { createHash } = await import('node:crypto');
      const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
      const nextManifest = Buffer.from(JSON.stringify({ ...manifest, trade: [] }));
      const nextEntry = Buffer.from(JSON.stringify({ ...entry, trade: [] }));
      const nextPointer = Buffer.from(JSON.stringify({ ...pointer, manifest_sha256: sha(nextManifest), entry_sha256: sha(nextEntry) }));
      await serveRelease(page, (path, body) => (path === 'current.json' ? nextPointer : path === 'fixture-0001/manifest.json' ? nextManifest : path === 'fixture-0001/entry.json' ? nextEntry : body));
      await page.goto('./#/trade/m49:854?v=1&i=faostat.tcl.15.5622&p=2024');
      const box = page.getByTestId('partners-bilateral-absent');
      await expect(box).toBeVisible({ timeout: 30_000 });
      await expect(box).toHaveClass(/state-message--withheld/);
      await expect(box.getByTestId('withheld-licence-link')).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 0));
      await expectNoAxeViolations(page);
    });

    test(`empty (a filter that matches no row) in ${scheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto('./#/agriculture?v=1');
      await page.getByLabel('Filter by name').fill('zzzzzz');
      const box = page.getByTestId('table-empty');
      await expect(box).toBeVisible();
      await expect(box).toHaveClass(/state-message--empty/);
      await page.evaluate(() => window.scrollTo(0, 0));
      await expectNoAxeViolations(page);
    });

    test(`error (a data file that cannot be downloaded) in ${scheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.route('**/shards/**', (route) => route.fulfill({ status: 500, body: 'unavailable' }));
      await page.goto(FIXTURE_AGRICULTURE);
      const box = page.getByTestId('series-error');
      await expect(box).toBeVisible({ timeout: 30_000 });
      await expect(box).toHaveClass(/state-message--error/);
      await expect(box).toHaveText(/could not be downloaded|could not be read/);
      expect(await box.textContent()).not.toMatch(/https?:|\.json|Error:/);
      await page.evaluate(() => window.scrollTo(0, 0));
      await expectNoAxeViolations(page);
    });
  }
});
