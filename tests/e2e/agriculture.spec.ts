// Agriculture module with the synthetic fixture release (R-MOD-01, R-UX-01, R-UX-06, R-STAT-05,
// R-DATA-10, R-EXP-01, R-UX-06). Runs on desktop and at 360 px (playwright.config.ts projects).
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, inFilters, releaseFile, test } from './data';
import { expectNoAxeViolations } from './axe';
import { openDownloads } from './shell';

const AREA = 'faostat.qcl.56.5312'; // synthetic maize area harvested: Burkina Faso 0, Côte d'Ivoire absent
const MILLET = 'faostat.qcl.79.5510'; // synthetic millet production: Burkina Faso not applicable, no number

async function simpleMap(page: Page) {
  // Headless Chromium may or may not offer WebGL; the simple map is the same everywhere.
  // Wait for the map and its renderer switch: asked too early, the button is not there yet and the
  // interactive map stays chosen.
  await expect(page.locator('.geo-frame').first()).toBeVisible();
  const simple = page.getByTestId('map-simple');
  if (await simple.isVisible()) await simple.click();
  const map = page.getByTestId('svg-map');
  await expect(map).toBeVisible();
  return map;
}

test('the map tells a reported zero apart from no data, with no axe violations', async ({ page }) => {
  await page.goto(`./#/agriculture?v=1&i=${AREA}`);
  await expect(page.getByRole('heading', { level: 2, name: 'Maize area harvested, 2024' })).toBeVisible();
  const map = await simpleMap(page);
  const fill = (feature: string) => map.locator(`[data-feature="${feature}"]`).getAttribute('fill');
  const zero = await fill('ne:BFA');
  expect(zero).toMatch(/^#[0-9a-f]{6}$/);
  expect(await fill('ne:CIV')).toBe('#eeeeea'); // no observation: no data
  expect(await fill('ne:ZZA')).toBe('#eeeeea');
  expect(await fill('ne-brk:B99')).toMatch(/^url\(#agrinexus-hatch-disputed/);
  expect(zero).not.toBe('#eeeeea');
  await expect(page.getByTestId('map-legend')).toContainText('No data');
  await expect(page.getByTestId('boundary-disclaimer')).toContainText('Synthetic boxes used for tests only');
  await expect(page.getByTestId('synthetic-module-warning')).toBeVisible();
  await expectNoAxeViolations(page);

  // Area harvested is its own theme; production series are under Production.
  await inFilters(page, async () => {
    await page.getByTestId('theme-select').selectOption('agriculture.production');
    await page.getByTestId('series-select').selectOption(MILLET);
  });
  await expect(page).toHaveURL(new RegExp(`i=${MILLET.replace(/\./g, '\\.')}`));
  // Millet has no number anywhere, so there is no year to map.
  await expect(page.getByTestId('no-values')).toContainText('no values for any country');
});

test('legend class swatches show the colours the map uses (R-STAT-05)', async ({ page }) => {
  await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5510&p=2024');
  const map = await simpleMap(page);
  const swatches = page.getByTestId('map-legend').locator('.geo-legend__swatch > rect');
  await expect(swatches.first()).toBeVisible();
  const legendFills = await swatches.evaluateAll((rects) => rects.map((r) => r.getAttribute('fill')));
  for (const feature of ['ne:BFA', 'ne:CIV']) {
    const fill = await map.locator(`[data-feature="${feature}"]`).getAttribute('fill');
    expect(fill).toMatch(/^#[0-9a-f]{6}$/);
    expect(legendFills).toContain(fill);
  }
});

test('imputed values are mapped and labelled, largest first', async ({ page }) => {
  await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5510&p=2024');
  const map = await simpleMap(page);
  // Production: both countries have numbers in 2024; Côte d'Ivoire's is imputed.
  expect(await map.locator('[data-feature="ne:CIV"]').getAttribute('fill')).toMatch(/^#[0-9a-f]{6}$/);
  const table = page.getByTestId('values-table');
  await expect(table.getByRole('row')).toHaveCount(3);
  await expect(table.getByRole('row').nth(1)).toContainText('Burkina Faso');
  await expect(table.getByRole('row').nth(2)).toContainText('Imputed');
  await expect(page.getByTestId('unmapped')).toHaveCount(0);
});

test('the interactive map starts where WebGL works, and the reader can switch', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5510');
  await expect(page.getByTestId('values-table')).toBeVisible();
  const interactive = page.getByTestId('map-interactive');
  test.skip(!(await interactive.isVisible()), 'this browser offers no WebGL; the SVG map is covered above');
  await expect(page.getByTestId('gl-map')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  await expectNoAxeViolations(page);
  await page.getByTestId('map-simple').click();
  await expect(page.getByTestId('svg-map')).toBeVisible();
  await expect(page.getByTestId('gl-map')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('selecting an area from the table shows its trend and keeps it in the link', async ({ page }) => {
  await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5510');
  await page.getByRole('button', { name: 'Show the trend for Burkina Faso' }).click();
  await expect(page).toHaveURL(/#\/agriculture\/m49:854\?/);
  await expect(page.getByRole('heading', { level: 2, name: 'Maize production in Burkina Faso' })).toBeVisible();
  await expect(page.getByTestId('trend-chart').locator('svg')).toBeVisible();
  await page.getByText('Values as a table').click();
  await expect(page.getByTestId('trend-table').getByRole('row')).toHaveCount(3);
  await expectNoAxeViolations(page);
});

test('downloads carry the release, statuses, and the disclaimer', async ({ page }) => {
  await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5510');
  await expect(page.getByTestId('values-table')).toBeVisible();
  await openDownloads(page);
  const [csv] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-year').click()]);
  expect(csv.suggestedFilename()).toBe('agrinexus_fixture-0001_faostat.qcl.56.5510_2024_SYNTHETIC.csv');
  const text = readFileSync((await csv.path()) as string, 'utf8');
  expect(text.split('\r\n')[0]).toContain('series_id,series_label');
  expect(text).toContain('imputed');
  await openDownloads(page);
  const [meta] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-metadata').click()]);
  const json = JSON.parse(readFileSync((await meta.path()) as string, 'utf8')) as {
    release: { release_id: string };
    synthetic: boolean;
    disclaimer: { fr: string };
    boundaries: { geometry_id: string };
  };
  expect(json.release.release_id).toBe('fixture-0001');
  expect(json.synthetic).toBe(true);
  expect(json.disclaimer.fr).toContain('Dramane Bako');
  expect(json.boundaries.geometry_id).toBe('fixture-boxes');
});

test('French, and only files the manifest lists are requested', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/data/')) requested.push(new URL(r.url()).pathname);
  });
  await page.goto('./#/agriculture?v=1&lang=fr');
  await expect(page.getByRole('heading', { level: 1, name: 'Agriculture' })).toBeVisible();
  await simpleMap(page);
  await expect(page.getByTestId('map-legend')).toContainText('Aucune donnée');
  await expectNoAxeViolations(page);
  const manifest = JSON.parse(readFileSync(releaseFile('fixture-0001/manifest.json'), 'utf8')) as { files: { path: string }[] };
  const listed = new Set(['/data/current.json', '/data/fixture-0001/manifest.json', ...manifest.files.map((f) => `/data/fixture-0001/${f.path}`)]);
  expect(requested.filter((p) => !listed.has(p))).toEqual([]);
  expect(requested).toContain('/data/fixture-0001/geometry/fixture-boxes.json');
});

/** Steps through the areas with Page Down until the focused one is named `name`. */
async function focusArea(page: Page, name: string) {
  const status = page.getByTestId('map-focus');
  await page.keyboard.press('ArrowRight');
  for (let i = 0; i < 10 && !((await status.textContent()) ?? '').startsWith(name); i += 1) await page.keyboard.press('PageDown');
  await expect(status).toContainText(name);
}

test('the simple map can be used from the keyboard alone', async ({ page }) => {
  await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5510');
  await simpleMap(page);
  const target = page.getByRole('application', { name: /^Map of Maize production/ });
  await target.focus();
  await expect(target).toBeFocused();
  await focusArea(page, 'Burkina Faso');
  await expect(page.getByTestId('map-focused')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/agriculture\/m49:854\?/);
  await expect(page.getByRole('heading', { level: 2, name: 'Maize production in Burkina Faso' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('map-focused')).toHaveCount(0);
  await expectNoAxeViolations(page);
});

test('the stand-in map is not swapped out while the keyboard is on it', async ({ page }) => {
  // Holds the interactive map's code back, as a slow connection would.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/assets\/MapLibreMap-[^/]*\.js$/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5510');
  await expect(page.getByTestId('values-table')).toBeVisible();
  test.skip(!(await page.getByTestId('map-interactive').isVisible()), 'this browser offers no WebGL, so nothing replaces the simple map');
  const target = page.getByTestId('map-keyboard');
  await target.focus();
  await focusArea(page, 'Burkina Faso');
  const arrived = page.waitForResponse(/\/assets\/MapLibreMap-[^/]*\.js$/);
  release();
  await arrived;
  await page.waitForTimeout(1000); // long enough for the code to run and a swap to happen
  await expect(target).toBeFocused();
  await expect(page.getByTestId('map-focus')).toContainText('Burkina Faso');
  await expect(page.getByTestId('gl-map')).toHaveCount(0);
  // Leaving the map lets the interactive one take its place.
  await page.getByTestId('map-simple').focus();
  await expect(page.getByTestId('gl-map')).toHaveAttribute('data-ready', 'true');
});

test('the interactive map can be used from the keyboard alone', async ({ page }) => {
  await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5510');
  await expect(page.getByTestId('values-table')).toBeVisible();
  test.skip(!(await page.getByTestId('map-interactive').isVisible()), 'this browser offers no WebGL; the simple map is covered above');
  await expect(page.getByTestId('gl-map')).toHaveAttribute('data-ready', 'true');
  const canvas = page.getByRole('application', { name: /^Map of Maize production/ });
  await canvas.focus();
  await focusArea(page, 'Burkina Faso');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/agriculture\/m49:854\?/);
  await page.keyboard.press('+');
  await page.keyboard.press('Shift+ArrowLeft');
  await expect(page.getByTestId('map-focus')).toContainText('Burkina Faso');
  await expectNoAxeViolations(page);
});

test('a derived series is labelled derived, with its method, and no axe violations (R-BRAND-06)', async ({ page }) => {
  const SHARE = 'derived.share_of_world.qcl.56.5510'; // synthetic: computed from the fixture's maize rows
  await page.goto(`./#/agriculture?v=1&i=${SHARE}&p=2024`);
  await expect(page.getByTestId('series-select').locator(`option[value="${SHARE}"]`)).toHaveText(
    'Maize production, share of the world total (derived)',
  );
  await expect(page.getByTestId('series-provenance')).toHaveText(
    'Derived by AgriNexus from FAOSTAT values; not a published FAOSTAT statistic. Method: share of the world total.',
  );
  await expect(page.getByTestId('series-definition')).toContainText('AgriNexus calculation');
  await simpleMap(page);
  await expect(page.getByTestId('values-table').getByRole('row').nth(1)).toContainText('Burkina Faso');
  await expectNoAxeViolations(page);
  await inFilters(page, () => page.getByTestId('series-select').selectOption('faostat.qcl.56.5510'));
  await expect(page.getByTestId('series-provenance')).toHaveText('Published by FAO in FAOSTAT.');
});

test('the picker groups indicators by theme and item, and switching theme picks one of its indicators (R-UX-02)', async ({ page }) => {
  await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5510');
  const theme = page.getByTestId('theme-select');
  await expect(theme.locator('option')).toHaveText([
    'Production',
    'Area harvested',
    'Yield',
    'Fertilisers, pesticides, and irrigation',
    'Population and food security context',
  ]);
  await expect(theme).toHaveValue('agriculture.production');
  const series = page.getByTestId('series-select');
  // Maize, millet, and wheat (synthetic wheat production from M3-10), by name.
  await expect(series.locator('optgroup')).toHaveCount(3);
  await expect(series.locator('optgroup').first()).toHaveAttribute('label', 'Maize (corn)');
  // Within maize: the published series first, then the derived one.
  await expect(series.locator('optgroup').first().locator('option')).toHaveText([
    'Maize production',
    'Maize production, share of the world total (derived)',
  ]);
  await inFilters(page, () => theme.selectOption('agriculture.yield'));
  await expect(page).toHaveURL(/i=faostat\.qcl\.56\.5412/);
  await expect(page.getByRole('heading', { level: 2, name: 'Maize yield, 2024' })).toBeVisible();
  await expectNoAxeViolations(page);
});

test('the period slider moves between years from the keyboard, and the link round-trips (P-SH-08, R-UX-04)', async ({ page }) => {
  await page.goto('./#/agriculture/m49:854?v=1&i=faostat.qcl.56.5510&s=quantile');
  const slider = page.getByTestId('period-slider');
  await expect(slider).toBeEnabled();
  await expect(slider).toHaveAttribute('aria-valuetext', '2024');
  await expect(page.getByTestId('period-kind')).toHaveText('Period type: Calendar year');
  await slider.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(/p=2023/);
  await expect(page.getByRole('heading', { level: 2, name: 'Maize production, 2023' })).toBeVisible();
  await expect(page.getByTestId('period-value')).toHaveText('2023');
  await expectNoAxeViolations(page);
  // The link carries the series, period, scale, and area: a reload shows the same view.
  const link = page.url();
  await page.reload();
  expect(page.url()).toBe(link);
  await expect(page.getByRole('heading', { level: 2, name: 'Maize production, 2023' })).toBeVisible();
  await expect(page.getByTestId('period-slider')).toHaveAttribute('aria-valuetext', '2023');
  await inFilters(page, () => expect(page.getByRole('radio', { name: 'This period only' })).toBeChecked());
  await expect(page.getByRole('heading', { level: 2, name: 'Maize production in Burkina Faso' })).toBeVisible();
  await page.getByTestId('period-latest').click();
  await expect(page).not.toHaveURL(/p=/);
  await expect(page.getByRole('heading', { level: 2, name: 'Maize production, 2024' })).toBeVisible();
});


test('change between two years: relative change for amounts, reasons, the link, and no axe violations (P-SH-21)', async ({ page }) => {
  await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5510&p=2024');
  await inFilters(page, () => page.getByTestId('show-control').getByLabel('Change').check());
  await expect(page).toHaveURL(/[?&]f=2023/);
  const section = page.getByTestId('change-section');
  await expect(section).toBeVisible();
  await expect(page.getByTestId('change-rule')).toContainText('Relative change in %');
  const table = page.getByTestId('change-table');
  // Burkina Faso 1,000 to 1,100 (+10%); Côte d'Ivoire 700 to 750.5 (+7.21%), largest first.
  await expect(table.getByRole('row').nth(1)).toContainText('Burkina Faso');
  await expect(table.getByRole('row').nth(1)).toContainText('+10');
  await expect(table.getByRole('row').nth(2)).toContainText('+7.2');
  // The scale and map-mode controls belong to the values view.
  await expect(page.getByTestId('map-mode')).toHaveCount(0);
  const map = await simpleMap(page);
  expect(await map.locator('[data-feature="ne:BFA"]').getAttribute('fill')).toMatch(/^#[0-9a-f]{6}$/);
  await expectNoAxeViolations(page);

  // Regions: the World has no 2023 value, so no change, with the reason.
  await page.getByRole('radio', { name: 'Regions and groups' }).check();
  await expect(table).toContainText('not reported in 2023');

  // The download keeps both ends, their statuses, the rule, and the release.
  await openDownloads(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-change').click()]);
  const csv = readFileSync((await download.path()) as string, 'utf8');
  expect(csv).toContain('start_status');
  expect(csv).toContain('percent');
  expect(csv).toContain('fixture-0001');

  // The link round-trips; an invalid start shows values and says why.
  await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5510&p=2023&f=2024');
  await expect(page.getByTestId('change-unavailable')).toBeVisible();
  await expect(page.getByTestId('values-table')).toBeVisible();
});

test('ranks: competition ranks for countries, with the note (P-SH-20)', async ({ page }) => {
  await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5510&p=2024');
  const table = page.getByTestId('values-table');
  await expect(table.getByRole('columnheader', { name: 'Rank' })).toBeVisible();
  await expect(table.getByTestId('rank-cell')).toHaveText(['1', '2']);
  await expect(page.getByTestId('rank-note')).toContainText('Regions and groups are never ranked');
});

test('proportional circles for amounts, sized by area, with reference circles and no axe violations (P-SH-05)', async ({ page }) => {
  await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5510&p=2024');
  await inFilters(page, () => page.getByTestId('map-mode').getByLabel('Circles').check());
  await expect(page).toHaveURL(/[?&]mm=symbols/);
  const map = await simpleMap(page);
  const circles = map.getByTestId('map-symbols').locator('circle');
  await expect(circles).toHaveCount(2);
  // Largest drawn first: Burkina Faso 1,100 at the full radius; Côte d'Ivoire sqrt(750.5 / 1100) of it.
  const r = async (geo: string) => Number(await map.locator(`circle[data-geo="${geo}"]`).getAttribute('r'));
  expect(await r('m49:854')).toBeCloseTo(26, 3);
  expect(await r('m49:384')).toBeCloseTo(26 * Math.sqrt(750.5 / 1100), 3);
  await expect(page.getByTestId('legend-sizes').locator('circle')).toHaveCount(3);
  await expectNoAxeViolations(page);

  // Rates are not offered circles.
  await page.goto('./#/food-security?v=1&i=faostat.fs.210041.6121');
  await expect(page.getByTestId('map-mode')).toHaveCount(0);
});
