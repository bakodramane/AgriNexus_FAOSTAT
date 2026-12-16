// The app with the real fixture release built by the pipeline (R-REL-01, R-REL-03, R-REL-05, P-SH-11).
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { expect, releaseFile, serveNothing, serveRelease, test } from './data';
import { expectNoAxeViolations } from './axe';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const manifest = () =>
  JSON.parse(readFileSync(releaseFile('fixture-0001/manifest.json'), 'utf8')) as { files: { path: string }[] };

test('overview shows the loaded release, its sources, and the synthetic warning, with no axe violations', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/data/')) requested.push(new URL(r.url()).pathname);
  });
  await page.goto('./');
  const panel = page.getByTestId('release-panel');
  await expect(panel).toContainText('fixture-0001');
  await expect(panel).toContainText('34 series, 12 geographies, 110 observations');
  await expect(page.getByTestId('synthetic-warning')).toContainText('Its figures are not real statistics');
  await expect(page.getByTestId('as-of')).toContainText('FS: edition 2026-11-23, retrieved 10 December 2026, licence Apache-2.0');
  await expect(page.getByTestId('as-of')).toContainText('QCL: edition 2025-12-31');
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);

  // Only the pointer, the manifest, and files the manifest lists were requested.
  const listed = new Set(['/data/current.json', '/data/fixture-0001/manifest.json', ...manifest().files.map((f) => `/data/fixture-0001/${f.path}`)]);
  expect(requested.length).toBeGreaterThan(0);
  expect(requested.filter((p) => !listed.has(p))).toEqual([]);
});

test('a link pinned to an unavailable release is explained (P-SH-11)', async ({ page }) => {
  await page.goto('./#/overview?v=1&r=2025-06');
  const notice = page.getByTestId('pin-notice');
  await expect(notice).toContainText('data release 2025-06, which is not available. Showing release fixture-0001 instead');
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test('link settings the release lacks are dropped and explained (R-UX-04)', async ({ page }) => {
  await page.goto('./#/agriculture/m49:999?v=1&p=2023');
  await expect(page.getByTestId('link-notice')).toContainText('geography');
  await expect(page).toHaveURL(/#\/agriculture\?v=1&p=2023$/);
});

test('without a published release, the app says so and shows no data', async ({ page }) => {
  await page.unrouteAll();
  await serveNothing(page);
  await page.goto('./');
  await expect(page.getByRole('status')).toContainText('No data release is available yet');
  await expect(page.getByTestId('release-panel')).toHaveCount(0);
});

for (const [lang, message, reload] of [
  ['en', 'This section could not be loaded', 'Reload the page'],
  ['fr', 'Cette section n’a pas pu être chargée', 'Recharger la page'],
] as const) {
  test(`offline, a section not yet loaded says so and the loaded one still opens (${lang})`, async ({ page, context }) => {
    await page.goto(`./#/agriculture?v=1&lang=${lang}`);
    await expect(page.getByTestId('period-slider')).toBeVisible();
    await context.setOffline(true);
    await page.evaluate(() => (window.location.hash = '#/climate?v=1'));
    await expect(page.getByTestId('module-failed')).toContainText(message);
    await expect(page.getByRole('button', { name: reload })).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    await page.evaluate(() => (window.location.hash = '#/agriculture?v=1'));
    await expect(page.getByTestId('period-slider')).toBeVisible();
    await expect(page.getByTestId('module-failed')).toHaveCount(0);
  });
}

test('a data file the server lacks is reported as such, not as a missing release', async ({ page }) => {
  await page.unrouteAll();
  await serveRelease(page, (path, body) => (path.includes('/shards/') ? null : body));
  await page.goto('./#/agriculture?v=1');
  await expect(page.getByRole('status').filter({ hasText: 'A data file could not be downloaded' })).toBeVisible();
});

test('a tampered data file is refused (R-REL-01)', async ({ page }) => {
  await page.unrouteAll();
  await serveRelease(page, (path, body) =>
    path === 'fixture-0001/catalogue/series.json' ? Buffer.from(body.toString('utf8').replace('Maize', 'Maiz')) : body,
  );
  await page.goto('./');
  await expect(page.getByRole('status')).toContainText('did not match its published checksum');
  await expect(page.getByTestId('release-panel')).toHaveCount(0);
});

test('the release panel shows the release’s own quality checks when opened (R-GATE)', async ({ page }) => {
  await page.goto('./');
  const checks = page.getByTestId('release-checks');
  await checks.getByText('Quality checks of this release').click();
  // The synthetic fixture is not built from source files, so it has no source re-reading.
  await expect(checks.getByTestId('check-reconciliation')).toHaveText('No values were re-read from source files: this release was not built from them.');
  await expect(checks.getByTestId('check-derived')).toContainText('All 13 values of the 5 derived series');
  await expect(checks.getByTestId('check-errors')).toHaveText('Errors: 0. A release with errors is not published.');
  await expect(checks.getByTestId('check-report')).toHaveAttribute('href', /fixture-0001\/validation\.json$/);
  await expectNoAxeViolations(page);
});
