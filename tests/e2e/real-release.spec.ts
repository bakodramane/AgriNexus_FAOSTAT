// The Food Security module on a real release (M2-08 acceptance; R-STAT-01, R-UX-06, R-UX-07; P-FS-01 to
// P-FS-06, P-FS-10, P-FS-12). Real releases are built locally and never committed or published by CI, so
// this spec runs only when AGRINEXUS_E2E_RELEASE names a built release folder, for example:
//
//   AGRINEXUS_E2E_RELEASE=/path/to/releases/2026-12-agri-fs-6 npm run e2e -- real-release
//
// Without it every test here is skipped, with that reason. The page gets a `current.json` pointer made
// from the release's own manifest, as `scripts/perf.mjs` does; nothing else is served from outside it.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import type { Page } from '@playwright/test';
import { expectNoAxeViolations } from './axe';
import { expect, filterTable, inFilters, test } from './data';
import { isFixedDimensionLatestVersion } from '../../src/core/contracts/constants';
import { openDownloads, openSettings } from './shell';

const RELEASE = process.env.AGRINEXUS_E2E_RELEASE ? resolve(process.env.AGRINEXUS_E2E_RELEASE) : null;
const NO_BILATERAL = RELEASE !== null && !(JSON.parse(readFileSync(resolve(RELEASE, 'manifest.json'), 'utf8')) as { trade?: unknown[] }).trade?.length;

const POU = 'faostat.fs.210041.6121';
const FIES = 'faostat.fs.210091.6121';
const STUNTING = 'unicef_jme.nutrition.NT_ANT_HAZ_NE2_MOD.PCNT';
const WASTING = 'unicef_jme.nutrition.NT_ANT_WHZ_NE2.PCNT';

// Releases -19 and -20 carry the UNICEF JME series; -21 and later are FAOSTAT and Natural Earth only (D-142).
// Each test below that needs them says so and is skipped on a release without them.
const HAS_JME =
  RELEASE !== null &&
  (JSON.parse(readFileSync(resolve(RELEASE, 'catalogue/series.json'), 'utf8')) as { series_id: string }[]).some((x) => x.series_id === STUNTING);

const hasEntry = (): boolean => RELEASE !== null && existsSync(resolve(RELEASE, 'entry.json'));

// The pointer names the release's entry when it has one (contracts 1.9.0, ADR 0006), as the pipeline's
// own pointer does; `entry: false` serves the complete manifest alone, as a pre-1.9.0 pointer would.
async function serveReal(page: Page, { entry = true }: { entry?: boolean } = {}) {
  if (!RELEASE) return;
  const root = dirname(RELEASE);
  const manifestBytes = readFileSync(resolve(RELEASE, 'manifest.json'));
  const manifest = JSON.parse(manifestBytes.toString('utf8')) as { schema_family_version: string; release_id: string; synthetic: boolean };
  const entryFields =
    entry && hasEntry()
      ? {
          entry: `${manifest.release_id}/entry.json`,
          entry_sha256: createHash('sha256').update(readFileSync(resolve(RELEASE, 'entry.json'))).digest('hex'),
        }
      : {};
  const pointer = JSON.stringify({
    schema_family_version: manifest.schema_family_version,
    release_id: manifest.release_id,
    synthetic: manifest.synthetic,
    manifest: `${manifest.release_id}/manifest.json`,
    manifest_sha256: createHash('sha256').update(manifestBytes).digest('hex'),
    ...entryFields,
  });
  // Registered after the fixture route, so it takes precedence.
  await page.route('**/data/**', async (route) => {
    const rel = decodeURIComponent(new URL(route.request().url()).pathname.replace(/^.*?\/data\//, ''));
    if (rel === 'current.json') return route.fulfill({ status: 200, contentType: 'application/json', body: pointer });
    const file = resolve(root, rel);
    if (!file.startsWith(RELEASE + sep) || !existsSync(file) || !statSync(file).isFile()) return route.fulfill({ status: 404, body: 'not found' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: readFileSync(file) });
  });
}

test.describe('Food Security on a real release', () => {
  test.skip(!RELEASE, 'AGRINEXUS_E2E_RELEASE is not set: real releases are built locally, never in CI');
  test.beforeEach(async ({ page }) => serveReal(page));

  test('PoU: three-year averages, censored values kept, coverage, no inferred phase', async ({ page }) => {
    await page.goto(`./#/food-security?v=1&i=${POU}`);
    await expect(page.getByRole('heading', { level: 2, name: /^Prevalence of undernourishment, \d{4}–\d{4} \(3-year average\)$/ })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('period-kind')).toHaveText('Period type: 3-year average');
    await expect(page.getByTestId('coverage')).toContainText(/^Coverage: a number for [\d,]+ of the [\d,]+ countries and territories this indicator covers\./);
    await expect(page.getByTestId('coverage')).toContainText(/Below a reporting threshold: [\d,]+\./);
    await expect(page.getByTestId('legend-notes')).toContainText(/Each value is a 3-year average \(\d{4}–\d{4}\), not a single year\./);
    // The table shows 25 rows to start with (UX-08); "Show all" brings in the rows below the reporting threshold, which sort last.
    await expect(page.getByTestId('table-show-all')).toBeVisible();
    await page.getByTestId('table-show-all').click();
    const censored = page.getByTestId('values-table').getByRole('cell', { name: '<2.5', exact: true }).first();
    await expect(censored).toBeVisible();
    // The published text is kept verbatim, and a censored value has no bar.
    await expect(censored.locator('xpath=..').locator('.table-bar')).toHaveCount(0);
    await expect(page.getByTestId('acute-status')).toContainText('No phase is shown, and none is ever inferred');
    await expectNoAxeViolations(page);
  });

  test('a monthly series links to its annual means, not to another indicator', async ({ page }) => {
    const monthly = 'faostat.cp.23013.6125';
    const annual = 'derived.annual_mean_of_months.cp.23013.6125';
    const manifest = JSON.parse(readFileSync(resolve(RELEASE ?? '', 'manifest.json'), 'utf8')) as { coverage: { series_id: string }[] };
    test.skip(!manifest.coverage.some((c) => c.series_id === monthly), 'this release has no monthly food price index');
    await page.goto(`./#/catalogue/${monthly}?v=1`);
    const detail = page.getByTestId('catalogue-series-detail');
    await expect(detail.getByTestId('detail-annual-note')).toContainText('annual means', { timeout: 30_000 });
    await detail.getByTestId('detail-open-food-security').click();
    await expect(page.getByTestId('series-select')).toHaveValue(annual);
    await expect(page.getByTestId('indicator-replaced')).toHaveCount(0);
  });

  test('FIES: a confidence interval with no stated level, and a trend band', async ({ page }) => {
    await page.goto(`./#/food-security?v=1&i=${FIES}`);
    const table = page.getByTestId('values-table');
    await expect(table.getByRole('columnheader', { name: 'Bounds (confidence interval)' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('bounds-note')).toContainText('a confidence interval, the sampling range of a survey-based estimate');
    await expect(page.getByTestId('bounds-note')).toContainText('The publisher does not state the level in this release, so none is assumed.');
    await expectNoAxeViolations(page);
    await table.getByRole('button', { name: /^Show the trend for / }).first().click();
    await expect(page.getByTestId('trend-band-note')).toContainText('The shaded band is the confidence interval');
    await expectNoAxeViolations(page);
  });

  test('JME stunting: modelled values with model bounds, never called a confidence interval', async ({ page }) => {
    test.skip(!HAS_JME, 'this release has no UNICEF JME series (FAOSTAT and Natural Earth only, D-142)');
    await page.goto(`./#/food-security?v=1&i=${STUNTING}`);
    const table = page.getByTestId('values-table');
    await expect(table.getByRole('columnheader', { name: 'Bounds (model bounds)' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('bounds-note')).toContainText('Model bounds are not a survey confidence interval.');
    await expect(page.getByTestId('bounds-note')).not.toContainText('sampling range');
    await expect(table.getByRole('cell', { name: 'Modelled' }).first()).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('JME wasting: each area its latest survey, periods named, mixed periods said', async ({ page }) => {
    test.skip(!HAS_JME, 'this release has no UNICEF JME series (FAOSTAT and Natural Earth only, D-142)');
    await page.goto(`./#/food-security?v=1&i=${WASTING}`);
    await expect(page.getByTestId('latest-per-area')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('period-slider')).toHaveCount(0);
    await expect(page.getByTestId('legend-notes')).toContainText(/Areas show different periods, each its latest survey, from .+ to .+\./);
    await expect(page.getByTestId('values-table').getByRole('columnheader', { name: 'Bounds (confidence interval)' })).toBeVisible();
    await expectNoAxeViolations(page);
  });

  test('French: coverage, bounds, and the acute section', async ({ page }) => {
    test.skip(!HAS_JME, 'this release has no UNICEF JME series (FAOSTAT and Natural Earth only, D-142)');
    await page.goto(`./#/food-security?v=1&lang=fr&i=${STUNTING}`);
    await expect(page.getByTestId('values-table').getByRole('columnheader', { name: 'Bornes (bornes du modèle)' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('coverage')).toContainText('Couverture : un nombre pour');
    await expect(page.getByTestId('bounds-note')).toContainText('ne sont pas un intervalle de confiance d’enquête');
    await expect(page.getByTestId('acute-status')).toContainText('aucune n’est jamais déduite');
    await expectNoAxeViolations(page);
  });
  test('SDG 2 tracker: World change from the exact baselines, in percentage points, with no claims (P-FS-07)', async ({ page }) => {
    await page.goto(`./#/food-security?v=1&i=${POU}`);
    const row = (key: string) => page.getByTestId(`sdg-${key}`).locator('tr[data-geo="fao:5000"]');
    // The World values in release -6: PoU 7.7 to 8.1, FIES 21.6 to 26.8, stunting 26.4475 to 23.2250,
    // overweight 5.2997 to 5.4692, anaemia 27.6 to 30.7. A rebuilt release may differ: check against it.
    await expect(row('i211').getByTestId('sdg-change')).toHaveText('+0.4\u00a0pp', { timeout: 30_000 });
    await expect(row('i212').getByTestId('sdg-change')).toHaveText('+5.2\u00a0pp');
    // SDG 2.2.1 and 2.2.2 read FAOSTAT's own FS 21025 and 21041 (D-144). FS bulk archive 2026-11-23, World:
    // stunting 26.4 (2012) to 23.2 (2024), overweight 5.3 to 5.5, both flag X.
    await expect(row('i221').getByTestId('sdg-change')).toHaveText('-3.2\u00a0pp');
    await expect(row('i222').getByTestId('sdg-change')).toHaveText('+0.2\u00a0pp');
    await expect(row('i223').getByTestId('sdg-change')).toHaveText('+3.1\u00a0pp');
    for (const table of await page.getByTestId('sdg-table').all()) await expect(table).not.toContainText(/on track|off track|achieved|met\b/i);
    await expectNoAxeViolations(page);

    // Opening one on the map shows the change from its baseline.
    await page.getByTestId('sdg-i211').getByTestId('sdg-open').click();
    await expect(page).toHaveURL(/[?&]f=2014-2016/);
    await expect(page.getByTestId('change-rule')).toContainText('percentage points', { timeout: 30_000 });
    await expect(page.getByTestId('change-table').getByRole('row').nth(1)).toBeVisible();
    await expectNoAxeViolations(page);
  });
  test('World headline cards: value, period, status, and source each, periods kept apart (P-FS-09, R-PROF-02)', async ({ page }) => {
    await page.goto('./');
    const card = (key: string) => page.getByTestId(`headline-${key}`);
    // Release -6: PoU 8.1 (2023-2025, E), FIES 26.8 (2023-2025, E), unaffordable 32.7 (2025, E), stunting
    // 23.2250 (2024, modelled), cereals 3,133,222,740.92 t (2024, A). A rebuilt release may differ.
    await expect(card('pou').getByTestId('card-value')).toHaveText('8.1%', { timeout: 30_000 });
    await expect(card('pou').getByTestId('card-period')).toHaveText('2023–2025');
    await expect(card('pou').getByTestId('card-flag')).toHaveText('Estimated (flags: E)');
    await expect(card('pou').getByTestId('card-source')).toHaveText('FAO FS, edition 2026-11-23');
    await expect(card('fies').getByTestId('card-value')).toHaveText('26.8%');
    await expect(card('diet').getByTestId('card-period')).toHaveText('2025');
    // The diet and stunting cards sit in "More headlines", closed to start with (D-154); a reader opens it first.
    const more = page.getByTestId('headlines-more');
    await expect(more).toContainText('More headlines');
    await expect(more).not.toHaveAttribute('open', '');
    await more.locator(':scope > summary').click();
    await expect(more).toHaveAttribute('open', '');
    // The stunting card shows FAOSTAT's own prevalence (FS 21025), under FAOSTAT's label.
    await expect(card('stunting').getByRole('heading', { level: 3 })).toHaveText('Stunting among children under 5 (modelled estimates)');
    await expect(card('stunting').getByTestId('card-source')).toHaveText(/^FAO FS, edition /);
    await expect(card('cereals').getByTestId('card-period')).toHaveText('2024');
    await expect(card('cereals').getByTestId('card-value')).toContainText('3,133,222,74');
    await expectNoAxeViolations(page);
  });

  test('Compare: three Sahel countries on PoU, every value with its status (P-AG-08)', async ({ page }) => {
    await page.goto(`./#/compare?v=1&cmp=m49:854,m49:466,m49:562&i=${POU}`);
    const table = page.getByTestId('compare-table');
    await expect(table.getByRole('columnheader')).toHaveText(['Period', 'Burkina Faso', 'Mali', 'Niger'], { timeout: 30_000 });
    await expect(table.getByRole('row').nth(1)).toContainText('2000–2002');
    await expect(page.getByTestId('compare-chart')).toBeVisible();
    await expectNoAxeViolations(page);
  });
  test('Country profile: Burkina Faso across themes, each card with its own period and source (R-PROF-01, R-PROF-02)', async ({ page }) => {
    await page.goto('./#/profile/m49:854?v=1');
    await expect(page.getByTestId('profile-heading')).toHaveText('Burkina Faso', { timeout: 30_000 });
    const crops = page.getByTestId('profile-section-crops');
    await expect(crops.getByRole('article')).toHaveCount(6, { timeout: 30_000 });
    const pou = page.getByTestId('profile-section-foodSecurity').getByTestId('card-faostat.fs.210041.6121');
    await expect(pou.getByTestId('card-period')).toHaveText(/^\d{4}–\d{4}$/);
    await expect(pou.getByTestId('card-source')).toHaveText(/^FAO FS, edition /);
    await expect(page.getByTestId('profile-section-nutrition').getByTestId('card-faostat.fs.21025.6121').getByTestId('card-source')).toHaveText(/^FAO FS, edition /);
    await expect(page.getByTestId('profile-section-nutrition').getByTestId(`card-${STUNTING}`)).toHaveCount(0);
    await expect(page.getByTestId('profile-coverage')).toContainText(/^Of the \d+ agriculture and food security indicators on this profile/, { timeout: 30_000 });
    await expectNoAxeViolations(page);
  });
  test('Food prices: monthly food price inflation and the derived annual index, under Food prices (P-FS-08)', async ({ page }) => {
    await page.goto('./#/food-security?v=1&i=faostat.cp.23014.6121');
    await expect(page.getByTestId('theme-select').locator('option:checked')).toHaveText('Food prices', { timeout: 30_000 });
    await expect(page.getByTestId('period-kind')).toContainText('Month', { timeout: 30_000 });
    await expect(page.getByTestId('values-table')).toBeVisible();
    await page.goto('./#/food-security?v=1&i=derived.annual_mean_of_months.cp.23013.6125');
    await expect(page.getByTestId('series-provenance')).toContainText('Derived by AgriNexus from FAOSTAT values', { timeout: 30_000 });
    await expect(page.getByTestId('values-table')).toBeVisible();
  });
  test('Release quality checks: the reconciliation sample and the derived recomputation, with counts (R-GATE)', async ({ page }) => {
    await page.goto('./');
    const checks = page.getByTestId('release-checks');
    await checks.getByText('Quality checks of this release').click();
    await expect(checks.getByTestId('check-reconciliation')).toHaveText(/^[\d,]+ of [\d,]+ published source observations, drawn in \d+ strata, were re-read from the source files by a separate reader: 0 mismatches\.$/, { timeout: 30_000 });
    await expect(checks.getByTestId('check-derived')).toContainText(/All [\d,]+ values of the \d+ derived series were recomputed by a separate implementation: 0 mismatches/);
    await expect(checks.getByTestId('check-warnings')).toContainText('yield_identity');
  });
  test('Trade & Markets: TCL totals, the derived balance and unit value, and growth with its missing years (M3-06)', async ({ page }) => {
    const hasTrade = JSON.parse(readFileSync(resolve(RELEASE as string, 'catalogue/series.json'), 'utf8')).some(
      (s: { series_id: string }) => s.series_id === 'derived.unit_value.tcl.15.import',
    );
    test.skip(!hasTrade, 'this release predates the derived trade series (M3-06)');
    await page.goto('./#/trade/m49:818?v=1&i=faostat.tcl.15.5610');
    await expect(page.getByRole('heading', { level: 2, name: /^Import quantity, wheat, \d{4}$/ })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('trade-flow-import')).toBeChecked();
    await expect(page.getByTestId('trend-growth')).toContainText(/^Compound annual growth from \d{4} to \d{4}: -?[\d.]+% a year\./, { timeout: 30_000 });
    await expectNoAxeViolations(page);
    await page.getByTestId('trade-flow-balance').check();
    await expect(page).toHaveURL(/i=derived\.trade_balance\.tcl\.15\.quantity/);
    await expect(page.getByTestId('series-provenance')).toContainText('exports minus imports', { timeout: 30_000 });
    await page.getByTestId('trade-measure-value').check();
    await expect(page.getByTestId('trade-nominal')).toContainText('current US dollars (nominal)');
    await page.getByTestId('trade-flow-import').check();
    await page.getByTestId('trade-measure-unit_value').check();
    await expect(page).toHaveURL(/i=derived\.unit_value\.tcl\.15\.import/);
    await expect(page.getByTestId('values-table')).toBeVisible({ timeout: 30_000 });
    await expectNoAxeViolations(page);
  });

  test('Trade & Markets: Egypt’s wheat import partners on a flow map and in a table, as Egypt reports them (M3-07)', async ({ page }) => {
    const manifest = JSON.parse(readFileSync(resolve(RELEASE as string, 'manifest.json'), 'utf8')) as { trade?: { item_code: string }[] };
    test.skip(!(manifest.trade ?? []).some((t) => t.item_code === '15'), 'this release has no bilateral trade files (M3-04)');
    await page.goto('./#/trade/m49:818?v=1&i=faostat.tcl.15.5610&p=2024');
    const partners = page.getByTestId('trade-partners');
    await expect(partners.getByRole('heading', { level: 2, name: 'Trading partners of Egypt' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('partners-direction')).toContainText('each line runs from a partner to Egypt');
    // FTN's golden case: Egypt ← Russia, wheat, 2024, quantity 9,012,082.58 t, flag I (imputed).
    const russia = page.getByTestId('partner-table').getByRole('row', { name: /Russian Federation/ });
    await expect(russia).toContainText('9,012,083', { timeout: 30_000 });
    await expect(russia).toContainText('Imputed (I)');
    await expect(russia.getByRole('cell').first()).toHaveText('1');
    await expect(page.getByTestId('partners-omitted')).toContainText(/largest 10 identified partners|every identified partner/);
    if ((await partners.getByTestId('map-interactive').count()) > 0) {
      await expect(partners.getByTestId('gl-map')).toHaveAttribute('data-flows-drawn', /^\d+$/, { timeout: 30_000 });
    }
    await expectNoAxeViolations(page);
    const ranked = page.getByTestId('partner-table').locator('tbody tr[data-partner]');
    const atTen = await ranked.count();
    expect(atTen).toBeLessThanOrEqual(10);
    await page.getByTestId('trade-top-20').check();
    await expect.poll(() => ranked.count()).toBeGreaterThanOrEqual(atTen);
    expect(await ranked.count()).toBeLessThanOrEqual(20);
    await partners.getByTestId('map-simple').click();
    await expect(partners.getByTestId('flow-layer')).toHaveAttribute('data-lines', /^\d+$/);
    await expectNoAxeViolations(page);
  });

  test('Trade & Markets: FTN’s golden cases for coverage, concentration, mirrors, regions, and the partner CSV (M3-08)', async ({ page }) => {
    const manifest = JSON.parse(readFileSync(resolve(RELEASE as string, 'manifest.json'), 'utf8')) as {
      trade?: { item_code: string; regions?: string }[];
    };
    test.skip(!(manifest.trade ?? []).some((t) => t.item_code === '15' && t.regions), 'this release has no regional trade sums (1.11.0, M3-08)');
    // Egypt's wheat import value, 2024: the TCL total and the identified partner sum are both 4,442,761
    // (1000 USD), as FTN's validation found ("equal in both series"). Concentration is shown: HHI 0.499;
    // the largest three (Russian Federation 3,057,344, Ukraine 595,132, Romania 278,224) are 88.5 % of the
    // total. Figures computed from the release's own rows, outside the app.
    await page.goto('./#/trade/m49:818?v=1&i=faostat.tcl.15.5622&p=2024');
    const coverage = page.getByTestId('partners-coverage');
    await expect(coverage.getByTestId('coverage-total')).toContainText('4,442,761', { timeout: 30_000 });
    await expect(coverage.getByTestId('coverage-identified')).toContainText('Identified partners (15)');
    await expect(coverage.getByTestId('coverage-share')).toContainText('100.0%');
    await expect(coverage.getByTestId('concentration-hhi')).toContainText('0.499');
    await expect(coverage.getByTestId('concentration-top3')).toContainText('88.5%');
    const russia = page.getByTestId('partner-table').getByRole('row', { name: /Russian Federation/ });
    await expect(russia).toContainText('3,057,344');
    await expect(russia).toContainText('Observed (A)');
    await expectNoAxeViolations(page);

    // FTN's CSV row for the same partner (tests/explorer.spec.ts), here with its citation and note.
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-partners').click()]);
    const text = Buffer.concat(await (await download.createReadStream()).toArray()).toString('utf8');
    const lines = text.replace(/^\uFEFF/, '').trimEnd().split('\r\n');
    expect(lines).toHaveLength(1 + 15);
    const row = lines.find((l) => l.includes('m49:643')) ?? '';
    expect(row).toContain(',3057344.000000,3057344,observed,');
    for (const line of lines.slice(1)) expect(line).toContain('Includes data that FAO obtained from UNSD (UN Comtrade) and Eurostat.');

    // Partial coverage: Seychelles' cocoa bean import value, 2024: identified partners 2 of a total of 3
    // (66.7 %), so concentration is withheld (FTN's reconcile sample, key 2024/661/196/iv).
    await page.goto('./#/trade/m49:690?v=1&i=faostat.tcl.661.5622&p=2024');
    const seychelles = page.getByTestId('partners-coverage');
    await expect(seychelles.getByTestId('coverage-share')).toContainText('66.7%', { timeout: 30_000 });
    await expect(seychelles.getByTestId('concentration-withheld')).toHaveAttribute('data-reason', 'coverage_below_threshold');
    await expect(seychelles.getByTestId('concentration-hhi')).toHaveCount(0);

    // Mirror (FTN's France ← Germany case): France declares wheat imports of 20,064 from Germany, Germany
    // exports of 31,285 to France (1000 USD, 2024): +43.7 % of their mean. France's value is kept.
    await page.goto('./#/trade/m49:250?v=1&i=faostat.tcl.15.5622&p=2024&pt=m49:276');
    const mirror = page.getByTestId('partners-mirror');
    await expect(mirror.getByTestId('mirror-imports')).toContainText('20,064', { timeout: 30_000 });
    await expect(mirror.getByTestId('mirror-exports')).toContainText('31,285');
    await expect(mirror.getByTestId('mirror-relative')).toContainText('+43.7%');
    await expect(mirror).toContainText('Germany to France');
    await expect(page.getByTestId('partner-table').getByRole('row', { name: /Germany/ })).toContainText('20,064');

    // Regional shares, from the reporters' perspective (FTN: "Africa" in the regional table).
    const regions = page.getByTestId('partners-regions');
    await regions.getByText('Regional trade by UN M49 region').click();
    const table = regions.getByTestId('regions-table');
    await expect(table.locator('tr[data-region="002"]')).toContainText('Africa', { timeout: 30_000 });
    await expect(table.locator('tbody tr')).toHaveCount(5);
    await expectNoAxeViolations(page);
  });

  test('Trade & Markets: FTN’s food-balance dependency, Egypt 2024 wheat, kept apart from FAOSTAT’s cereal ratio (M3-09)', async ({ page }) => {
    const series = JSON.parse(readFileSync(resolve(RELEASE as string, 'catalogue/series.json'), 'utf8')) as { series_id: string }[];
    test.skip(!series.some((s) => s.series_id === 'derived.import_dependency.fbs.2511'), 'this release has no wheat food-balance dependency series (M3-09)');
    // FTN's validation case, from FAOSTAT's FBS rows for Egypt, Wheat and products, 2024 (thousand tonnes):
    // production 9,437, imports 13,430, exports 1,749 (all I), so 13,430 / 21,118 = 63.60 % and
    // 9,437 / 21,118 = 44.69 %. Stock variation 2,547 and domestic supply 18,571 are shown as published.
    // Figures read from the FBS archive outside the app.
    // The table loads when opened, and stays open on the same page; open it only when it is closed.
    const openFoodBalance = async (p: typeof page) => {
      const button = p.getByTestId('food-balance-open');
      await expect(button).toBeVisible({ timeout: 30_000 });
      if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
      await expect(button).toHaveAttribute('aria-expanded', 'true');
    };
    await page.goto('./#/trade/m49:818?v=1&i=faostat.tcl.15.5610&p=2024');
    await openFoodBalance(page);
    const panel = page.getByTestId('food-balance');
    const table = panel.getByTestId('food-balance-table');
    await expect(table).toHaveAttribute('data-year', '2024', { timeout: 30_000 });
    await expect(table.getByTestId('food-balance-production')).toContainText('9,437 thousand tonnes');
    await expect(table.getByTestId('food-balance-imports')).toContainText('13,430 thousand tonnes');
    await expect(table.getByTestId('food-balance-exports')).toContainText('1,749 thousand tonnes');
    await expect(table.getByTestId('food-balance-stock_variation')).toContainText('2,547 thousand tonnes');
    await expect(table.getByTestId('food-balance-domestic_supply')).toContainText('18,571 thousand tonnes');
    await expect(table.getByTestId('food-balance-import_dependency')).toContainText('63.6%');
    await expect(table.getByTestId('food-balance-self_sufficiency')).toContainText('44.7%');
    await expect(table.getByTestId('food-balance-imports')).toContainText('Imputed (I)');
    await expect(panel.getByTestId('food-balance-not-fs')).toBeVisible();
    await expectNoAxeViolations(page);

    // France 2024 wheat: 26,607 / (26,607 + 3,995 - 17,863) = 208.9 %, kept above 100 %.
    await page.goto('./#/trade/m49:250?v=1&i=faostat.tcl.15.5610&p=2024');
    await openFoodBalance(page);
    await expect(page.getByTestId('food-balance-self_sufficiency')).toContainText('208.9%', { timeout: 30_000 });
    // Burkina Faso 2024 wheat: FBS publishes no production row, so neither ratio has a value (never zero).
    await page.goto('./#/trade/m49:854?v=1&i=faostat.tcl.15.5610&p=2024');
    await openFoodBalance(page);
    await expect(page.getByTestId('food-balance-production')).toContainText('Not published for this year', { timeout: 30_000 });
    await expect(page.getByTestId('food-balance-imports')).toContainText('454 thousand tonnes');
    await expect(page.getByTestId('food-balance-import_dependency')).toContainText('Not published for this year');
    await expect(page.getByTestId('food-balance-no-ratio')).toBeVisible();
    // Thailand 2024, milled rice: the group "Rice and products" is shared with paddy; self-sufficiency
    // 33,551 / (33,551 + 61 - 14,136) = 172.3 %.
    await page.goto('./#/trade/m49:764?v=1&i=faostat.tcl.31.5610&p=2024');
    await openFoodBalance(page);
    await expect(page.getByTestId('food-balance-shared')).toContainText('Rice', { timeout: 30_000 });
    await expect(page.getByTestId('food-balance-self_sufficiency')).toContainText('172.3%');
    // Butter has no food-balance group; the panel says why.
    await page.goto('./#/trade/m49:250?v=1&i=faostat.tcl.886.5610&p=2024');
    await expect(page.getByTestId('food-balance-none')).toContainText('Butter has no food-balance group', { timeout: 30_000 });
    await expectNoAxeViolations(page);
  });
  test('Profile: Egypt’s trade, wheat first, with its main suppliers as shares of the reported total (M3-10)', async ({ page }) => {
    const series = JSON.parse(readFileSync(resolve(RELEASE as string, 'catalogue/series.json'), 'utf8')) as { series_id: string }[];
    test.skip(!series.some((s) => s.series_id === 'faostat.tcl.15.5622'), 'this release has no wheat trade totals (1.10.0, M3-04)');
    // Read outside the app: Egypt's 2024 import value of wheat is 4,442,761 (1000 USD, TCL), the largest of the
    // eleven commodities; the raw TM archive gives its five largest suppliers (Russian Federation 3,057,344,
    // Ukraine 595,132, Romania 278,224, Bulgaria 176,600, France 175,645), so 68.8, 13.4, 6.3, 4.0, and 4.0 %.
    await page.goto('./#/profile/m49:818?v=1');
    const trade = page.getByTestId('profile-section-trade');
    await expect(trade.getByTestId('profile-trade-item')).toHaveValue('15', { timeout: 30_000 });
    const cards = trade.locator('.value-card');
    await expect(cards).toHaveCount(7, { timeout: 30_000 });
    await expect(cards.nth(1)).toContainText('4,442,761');
    await expect(cards.nth(4)).toContainText('-4,440,467');
    await expect(cards.nth(5)).toContainText('63.6%');
    // Suppliers come from the bilateral matrix; without it the section says so and draws no table.
    if (NO_BILATERAL) {
      await expect(trade.getByTestId('profile-suppliers-bilateral-absent')).toContainText('third-party terms');
      await expect(trade.getByTestId('profile-suppliers-table')).toHaveCount(0);
      await expectNoAxeViolations(page);
      return;
    }
    const table = trade.getByTestId('profile-suppliers-table');
    await expect(table).toHaveAttribute('data-year', '2024', { timeout: 30_000 });
    const rows = table.locator('tbody tr');
    await expect(rows).toHaveCount(5);
    await expect(rows.nth(0)).toContainText('Russian Federation');
    await expect(rows.nth(0)).toContainText('3,057,344');
    await expect(rows.nth(0)).toContainText('68.8%');
    await expect(rows.nth(1)).toContainText('Ukraine');
    await expect(rows.nth(1)).toContainText('13.4%');
    await expect(rows.nth(2)).toContainText('6.3%');
    await expect(rows.nth(4)).toContainText('France');
    await expect(rows.nth(4)).toContainText('4.0%');
    await expect(trade.getByTestId('profile-suppliers-note')).toContainText('100.0%');
    await expectNoAxeViolations(page);
  });
  test('Crop thread: production and trade of the same item, and different commodities said to differ (M3-10)', async ({ page }) => {
    const manifest = JSON.parse(readFileSync(resolve(RELEASE as string, 'manifest.json'), 'utf8')) as {
      trade?: { item_code: string; production?: { relation: string } }[];
    };
    // A release without TM has no `trade[]`; the app then applies the reviewed links itself (M6-01).
    test.skip(!!manifest.trade?.length && !manifest.trade.some((e) => e.production), 'this release has no production links (1.13.0, M3-10)');
    // Rice (27, paddy) is produced and traded under one code; milled rice (31) is traded only.
    await page.goto('./#/agriculture/m49:818?v=1&p=2024&i=faostat.qcl.27.5510');
    const thread = page.getByTestId('thread');
    await expect(thread.getByTestId('thread-link-27')).toHaveAttribute('data-relation', 'same', { timeout: 30_000 });
    await expect(thread.getByTestId('thread-link-31')).toHaveAttribute('data-relation', 'related');
    await expect(thread.getByTestId('thread-link-31')).toContainText('not comparable');
    await thread.getByTestId('thread-link-31').getByRole('button').click();
    await expect(page).toHaveURL(/#\/trade\/m49:818\?v=1&p=2024&i=faostat\.tcl\.31\.5610/);
    await expect(page.getByTestId('thread').getByTestId('thread-link-27')).toContainText('paddy');
    // Butter: FAOSTAT publishes its production, this release does not carry it.
    await page.goto('./#/trade/m49:818?v=1&i=faostat.tcl.886.5610');
    await expect(page.getByTestId('thread-none')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('thread-note')).toContainText('butter production (item 886) is not in this release');
    // Wheat back to production, area and year kept.
    await page.goto('./#/trade/m49:818?v=1&p=2023&i=faostat.tcl.15.5610');
    await page.getByTestId('thread').getByRole('button', { name: 'Production of Wheat' }).click({ timeout: 30_000 });
    await expect(page).toHaveURL(/#\/agriculture\/m49:818\?v=1&p=2023&i=faostat\.qcl\.15\.5510/);
    await expectNoAxeViolations(page);
  });
  test('Low-bandwidth mode: the map draws from the newest decade, and earlier years load on request (P-SH-16)', async ({ page }) => {
    await page.goto('./#/agriculture?v=1&lite=1');
    await expect(page.locator('.geo-frame')).toHaveAttribute('data-renderer', 'simple', { timeout: 30_000 });
    const held = page.getByTestId('earlier-held');
    await expect(held).toContainText(/the years \d{4} to \d{4} are not loaded yet/, { timeout: 30_000 });
    await openDownloads(page);
    await expect(page.getByTestId('download-series')).toBeDisabled();
    await expectNoAxeViolations(page);
    await held.getByTestId('load-earlier').click();
    await expect(held).toHaveCount(0, { timeout: 30_000 });
    await openDownloads(page);
    await expect(page.getByTestId('download-series')).toBeEnabled();
  });
  test('Profile from the latest-value index: one area file, no shards, coverage at once (M3-02, ADR 0006)', async ({ page }) => {
    test.skip(!hasEntry(), 'this release predates contracts 1.9.0 and has no latest-value index');
    const shards: string[] = [];
    page.on('request', (r) => {
      if (/\/data\/[^/]+\/shards\//.test(r.url())) shards.push(r.url());
    });
    await page.goto('./#/profile/m49:854?v=1&lite=1');
    await expect(page.getByTestId('profile-coverage')).toContainText(/^Of the \d+ agriculture and food security indicators on this profile/, { timeout: 30_000 });
    await expect(page.getByTestId('profile-held')).toHaveCount(0);
    await expect(page.getByTestId('profile-section-crops').getByRole('article')).toHaveCount(6);
    // Every zero-dimension series comes from the per-area latest file with zero shard requests. Only
    // fixed-dimension series omitted from the 1.9.0 latest index (GT source 3050) fall back to their
    // newest shard (M4-07).
    const nonGtShards = shards.filter((u) => !/\/shards\/faostat\.gt\.\d+\.723113\.source-3050\/2020-2029\.json$/.test(u));
    expect(nonGtShards).toEqual([]);
    expect(shards.length).toBeLessThanOrEqual(2);
    await expectNoAxeViolations(page);
  });

  test('Trade & Markets stress (M3-11): densest reporter, top-N caps, all partners, untruncated CSV, rapid filters, and bounded memory', async ({ page }) => {
    const manifest = JSON.parse(readFileSync(resolve(RELEASE as string, 'manifest.json'), 'utf8')) as {
      trade?: { item_code: string; index: string }[];
    };
    test.skip(!manifest.trade?.length, 'this release has no bilateral trade files (M3-04)');
    // Pick the reporter and commodity with the largest latest-decade trade shard in this release.
    let best: { item_code: string; path: string; reporter_geo_id: string; rows: number } | null = null;
    for (const t of manifest.trade ?? []) {
      const idx = JSON.parse(readFileSync(resolve(RELEASE as string, t.index), 'utf8')) as {
        files: { path: string; reporter_geo_id: string; period_start: string; rows: number }[];
      };
      const latestStart = idx.files.reduce((m, f) => (f.period_start > m ? f.period_start : m), '');
      for (const f of idx.files) {
        if (f.period_start === latestStart && (!best || f.rows > best.rows)) best = { item_code: t.item_code, path: f.path, reporter_geo_id: f.reporter_geo_id, rows: f.rows };
      }
    }
    expect(best).not.toBeNull();
    const shard = JSON.parse(readFileSync(resolve(RELEASE as string, (best as NonNullable<typeof best>).path), 'utf8')) as {
      rows: unknown[][];
    };
    const latestYear = shard.rows.reduce((m, r) => (String(r[2]) > m ? String(r[2]) : m), '');
    const counts = new Map<string, number>();
    for (const r of shard.rows) {
      if (String(r[2]) !== latestYear) continue;
      const el = String(r[3]);
      counts.set(el, (counts.get(el) ?? 0) + 1);
    }
    const [bestEl, expectedRows] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] as [string, number];
    expect(expectedRows).toBeGreaterThan(20);

    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    const heapUsed = async () => {
      const { metrics } = await cdp.send('Performance.getMetrics');
      return metrics.find((m) => m.name === 'JSHeapUsedSize')?.value ?? 0;
    };

    const target = best as NonNullable<typeof best>;
    await page.goto(`./#/trade/${target.reporter_geo_id}?v=1&i=faostat.tcl.${target.item_code}.${bestEl}&p=${latestYear}`);
    const partners = page.getByTestId('trade-partners');
    const rankedRows = partners.locator('[data-testid="partner-table"] tbody tr[data-partner]');
    await expect(rankedRows).toHaveCount(10, { timeout: 30_000 });
    const heapBefore = await heapUsed();

    // Switch top-N caps (5 / 20 / 10) rapidly without errors.
    for (const cap of [5, 20, 10]) {
      await page.getByTestId(`trade-top-${cap}`).check();
      await expect(rankedRows).toHaveCount(cap);
    }

    // Expand all partner rows and confirm CSV exports every row without truncation.
    await page.getByTestId('partners-show-all').click();
    await expect(partners.getByTestId('partner-table')).toHaveAttribute('data-mode', 'all');
    await expect(rankedRows).toHaveCount(expectedRows);
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-partners').click()]);
    const text = Buffer.concat(await (await download.createReadStream()).toArray()).toString('utf8');
    const lines = text.replace(/^\uFEFF/, '').trimEnd().split('\r\n');
    expect(lines).toHaveLength(1 + expectedRows);
    for (const line of lines.slice(1)) expect(line).toContain('Includes data that FAO obtained from UNSD (UN Comtrade) and Eurostat.');

    // Rapid year changes in the same decade.
    const years = await page.getByTestId('partners-year').locator('option').evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));
    for (const yr of years.slice(-4).reverse()) {
      await page.getByTestId('partners-year').selectOption(yr);
      await expect(page.getByTestId('partners-direction')).toContainText(yr);
    }

    await expectNoAxeViolations(page);
    const heapAfter = await heapUsed();
    expect(heapAfter).toBeGreaterThan(0);
    expect(heapAfter - heapBefore).toBeLessThan(150 * 1024 * 1024);
    expect(errors).toEqual([]);
  });

  test('Trade & Markets World-level items (M3-11): aggregate items (1882, 1944) and World area keep aggregates apart', async ({ page }) => {
    const series = JSON.parse(readFileSync(resolve(RELEASE as string, 'catalogue/series.json'), 'utf8')) as { series_id: string }[];
    test.skip(!series.some((s) => s.series_id === 'faostat.tcl.1882.5622'), 'this release lacks TCL aggregate items (M3-04)');
    // Agricultural Products (1882): value totals only, no bilateral flows, no balance/unit value, no FBS, no crop thread.
    await page.goto('./#/trade/fao:5000?v=1&i=faostat.tcl.1882.5622');
    await expect(page.getByTestId('values-table')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('trade-nominal')).toBeVisible();
    await expect(page.getByTestId('trade-flow-balance')).toBeDisabled();
    await expect(page.getByTestId('trade-measure-quantity')).toBeDisabled();
    await expect(page.getByTestId('trade-measure-unit_value')).toBeDisabled();
    await expect(page.getByTestId('partners-none')).toBeVisible();
    await expect(page.getByTestId('food-balance')).toHaveCount(0);
    await expectNoAxeViolations(page);

    // Cereals aggregate (1944): quantity and value totals, no derived balance or unit value, no bilateral flows.
    await page.goto('./#/trade/fao:5000?v=1&i=faostat.tcl.1944.5610');
    await expect(page.getByTestId('values-table')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('trade-flow-balance')).toBeDisabled();
    await expect(page.getByTestId('trade-measure-unit_value')).toBeDisabled();
    await expect(page.getByTestId('partners-none')).toBeVisible();
    await expectNoAxeViolations(page);

    // World (fao:5000) on a traded item (wheat): no bilateral files, FBS quantities without derived ratios.
    await page.goto('./#/trade/fao:5000?v=1&i=faostat.tcl.15.5610&p=2024');
    await expect(page.getByTestId(NO_BILATERAL ? 'partners-bilateral-absent' : 'partners-empty')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('partner-table')).toHaveCount(0);
    const fbOpen = page.getByTestId('food-balance-open');
    if ((await fbOpen.count()) > 0) {
      if ((await fbOpen.getAttribute('aria-expanded')) !== 'true') await fbOpen.click();
      const fbTable = page.getByTestId('food-balance-table');
      await expect(fbTable).toBeVisible({ timeout: 30_000 });
      await expect(fbTable.getByTestId('food-balance-import_dependency')).toContainText('Not published for this year');
      await expect(fbTable.getByTestId('food-balance-self_sufficiency')).toContainText('Not published for this year');
    }
    await expectNoAxeViolations(page);
  });
});

test.describe('M6-01 real release without bilateral TM', () => {
  test.skip(!NO_BILATERAL, 'requires AGRINEXUS_E2E_RELEASE with no bilateral trade in its manifest');
  test.beforeEach(async ({ page }) => serveReal(page));

  for (const lang of ['en', 'fr'] as const) {
    const locale = lang === 'fr' ? '&lang=fr' : '';
    const ownerNotice = lang === 'fr' ? 'conditions tierces' : 'third-party terms';

    test(`Trade, profile, Compare, and Catalogue retain honest data states (${lang})`, async ({ page }) => {
      await page.goto(`./#/trade/m49:818?v=1&i=faostat.tcl.15.5622&p=2024${locale}`);
      await expect(page.getByTestId('values-table')).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId('partners-bilateral-absent')).toContainText(ownerNotice);
      for (const id of ['partners-flow-map-absent', 'partners-table-absent', 'partners-regions-absent', 'partners-csv-absent']) {
        await expect(page.getByTestId(id)).toBeVisible();
      }
      await expect(page.getByTestId('partner-table')).toHaveCount(0);
      await expect(page.getByTestId('flow-layer')).toHaveCount(0);
      await expect(page.getByTestId('download-partners')).toHaveCount(0);
      await expect(page.getByTestId('regions-table')).toHaveCount(0);
      await page.getByTestId('trade-flow-balance').check();
      await expect(page).toHaveURL(/i=derived\.trade_balance\.tcl\.15\.value/);
      await expect(page.getByTestId('values-table')).toBeVisible();
      await page.getByTestId('trade-flow-import').check();
      await page.getByTestId('trade-measure-quantity').check();
      await expect(page.getByTestId('food-balance-open')).toBeVisible();
      await page.getByTestId('food-balance-open').click();
      await expect(page.getByTestId('food-balance-table')).toBeVisible();
      await expectNoAxeViolations(page);

      await page.goto(`./#/profile/m49:818?v=1${locale}`);
      await expect(page.getByTestId('profile-section-trade')).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId('profile-suppliers-bilateral-absent')).toContainText(ownerNotice);
      await expect(page.getByTestId('profile-suppliers-table')).toHaveCount(0);
      await expect(page.getByTestId('profile-section-trade').locator('.value-cards li').first()).toBeVisible();
      await expectNoAxeViolations(page);

      await page.goto(`./#/compare/m49:818?v=1&c=15&story=trade-exposure${locale}`);
      await expect(page.getByTestId('compare-stories')).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
      await expect(page.getByTestId('story-statement-observed-suppliers')).toContainText(ownerNotice);
      await expect(page.getByTestId('story-statement-hypothetical-exposure')).toHaveCount(0);
      await expect(page.getByTestId('story-statement-concentration')).toHaveCount(0);
      await expect(page.getByTestId('story-note-owner-12')).toBeVisible();
      await expectNoAxeViolations(page);

      await page.goto(`./#/catalogue?v=1&cv=domains${locale}`);
      await expect(page.getByTestId('domain-availability-TM')).toHaveText(lang === 'fr'
        ? 'Restreint ou en attente de vérification' : 'Restricted or pending verification', { timeout: 30_000 });
      await expectNoAxeViolations(page);
    });

    test(`Gallery flags the bilateral example and opens the other five (${lang})`, async ({ page }) => {
      const otherExamples = [
        { id: 'production-and-yield', ready: 'values-table' },
        { id: 'food-security-diet-affordability', ready: 'values-table' },
        { id: 'environmental-comparison', ready: 'split-maps' },
        { id: 'cereal-production-trade-food-security', ready: 'compare-stories' },
        { id: 'temperature-anomaly-crop-yield', ready: 'compare-scatter' },
      ] as const;
      await page.goto(`./#/catalogue/examples?v=1${locale}`);
      await expect(page.getByTestId('gallery-module')).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
      await expect(page.getByTestId('gallery-bilateral-absent-bilateral-trade-supplier-concentration')).toContainText(ownerNotice);
      await expect(page.getByTestId('gallery-live-hhi')).toHaveCount(0);
      await expectNoAxeViolations(page);
      for (const { id, ready } of otherExamples) {
        await page.goto(`./#/catalogue/examples?v=1${locale}`);
        await expect(page.getByTestId('gallery-module')).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
        await page.getByTestId(`gallery-open-${id}`).click();
        await expect(page.getByTestId(ready)).toBeVisible({ timeout: 30_000 });
        await expectNoAxeViolations(page);
      }
    });
  }
});

test.describe('A real release loaded from its complete manifest (pre-1.9.0 pointer)', () => {
  test.skip(!RELEASE, 'AGRINEXUS_E2E_RELEASE is not set: real releases are built locally, never in CI');
  test.beforeEach(async ({ page }) => serveReal(page, { entry: false }));

  test('Low-bandwidth mode: the profile holds series with no recent value, and loads them on request (P-SH-16)', async ({ page }) => {
    await page.goto('./#/profile/m49:854?v=1&lite=1');
    const held = page.getByTestId('profile-held');
    await expect(held).toContainText(/\d+ series have no value for Burkina Faso in their latest decade/, { timeout: 30_000 });
    await expect(page.getByTestId('profile-coverage')).toHaveText('Coverage is counted once the earlier years are loaded.');
    await expect(page.getByTestId('profile-section-crops').getByRole('article')).toHaveCount(6);
    await held.getByTestId('load-earlier').click();
    await expect(page.getByTestId('profile-coverage')).toContainText(/^Of the \d+ agriculture and food security indicators on this profile/, { timeout: 60_000 });
    await expectNoAxeViolations(page);
  });
});

test.describe('Climate & Resources on the integrated release (M4-04)', () => {
  const hasClimate = RELEASE !== null && readFileSync(resolve(RELEASE, 'manifest.json'), 'utf8').includes('faostat.et.7020.7271');
  test.skip(!hasClimate, 'requires a real release with the M4 climate series');
  test.beforeEach(async ({ page }) => serveReal(page));

  test('Germany temperature keeps the source baseline, year and anomaly', async ({ page }) => {
    await page.goto('./#/climate/m49:276?v=1&p=met-2021&lite=1');
    await expect(page.getByTestId('climate-baseline')).toContainText('1951–1980 (NASA GISS GISTEMP)');
    await expect(page.getByTestId('period-value')).toHaveText('2021 (Dec to Nov)');
    await filterTable(page, 'Germany');
    const germany = page.getByTestId('values-table').getByRole('row', { name: /Germany/ });
    await expect(germany).toContainText('1.32', { timeout: 30_000 });
    await expect(page.getByTestId('earlier-held')).toContainText('earlier meteorological years');
    await expectNoAxeViolations(page);
  });

  test('Brazil emissions states the scope and AR5 in the view and CSV', async ({ page }) => {
    await page.goto('./#/climate/m49:076?v=1&i=faostat.gt.6518.723113.source-3050&p=2022&lite=1');
    await expect(page.getByTestId('climate-emissions-scope')).toContainText('Agrifood systems');
    await expect(page.getByTestId('climate-gwp')).toContainText('AR5');
    await expect(page.getByTestId('values-table').getByRole('row', { name: /Brazil/ })).toContainText('2,306,999', { timeout: 30_000 });
    await openDownloads(page);
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-year').click()]);
    const csv = readFileSync(await download.path(), 'utf8');
    expect(csv).toContain(',agrifood_systems,AR5,stable');
    expect(csv).toContain(',2306998.6217,estimated,');
  });

  test('split maps block different emissions scopes and recover with the same series (M4-05)', async ({ page }) => {
    const farmGate = 'faostat.gt.6996.723113.source-3050';
    const agrifood = 'faostat.gt.6518.723113.source-3050';
    await page.goto(`./#/compare/m49:076?v=1&i=${agrifood}&p=2022&lite=1&i2=${farmGate}`);
    await expect(page.getByTestId('split-blocked')).toContainText('The emissions scopes differ.');
    await expect(page.getByTestId('svg-map')).toHaveCount(0);
    await expectNoAxeViolations(page);
    await page.getByTestId('split-link').click();
    await expect(page.getByTestId('split-blocked')).toBeVisible();
    await page.getByTestId('split-series-right').selectOption(agrifood);
    await expect(page.getByTestId('svg-map')).toHaveCount(2);
    await expect(page.getByTestId('map-legend')).toHaveCount(1);
    const left = page.getByRole('region', { name: 'Left map', exact: true });
    await left.getByText('Show values for the Left map').click();
    await expect(left.getByTestId('values-table').getByRole('row', { name: /Brazil/ })).toContainText('2,306,999');
    await expectNoAxeViolations(page);
  });

  test('climate presets retain native reporting periods and archive values (M4-06)', async ({ page }) => {
    await page.goto('./#/climate/m49:276?v=1&i=faostat.qcl.56.5412&p=2021&lite=1');
    await page.getByTestId('climate-crop-links').getByRole('link', { name: 'Compare temperature and yield over time' }).click();
    await expect(page).toHaveURL(/#\/compare\/m49:276\?.*p=2021.*preset=yield-temperature/);
    const row = page.getByTestId('climate-yield-table').locator('[data-year="2021"]');
    await expect(row.getByRole('cell').first()).toContainText('10,361');
    await expect(row.getByRole('cell').last()).toContainText('1.32');
    await expect(row.getByRole('cell').last()).toContainText('2021 (Dec to Nov)');
    await expect(row.getByRole('cell').last()).toContainText('Estimated');
    await expectNoAxeViolations(page);
    await page.getByRole('button', { name: 'Open the comparison maps' }).click();
    await expect(page.getByTestId('split-period-left')).toHaveValue('2021');
    await expect(page.getByTestId('split-period-right')).toHaveValue('met-2021');
  });

  test('the change, two-year, and Africa presets retain their parameters (M4-06)', async ({ page }) => {
    await page.goto('./#/climate/m49:276?v=1&lite=1');
    await page.getByText('Climate comparison presets', { exact: true }).click();
    const change = page.getByTestId('climate-preset-cropland-forest-change');
    await change.locator('summary').click();
    await change.getByRole('link').click();
    await expect(page).toHaveURL(/f=2000.*preset=cropland-forest-change/);
    await expect(page.getByTestId('change-section')).toHaveCount(2);
    await page.getByTestId('split-period-left').selectOption('2021');
    // Germany sits below the first 25 rows; each section's own filter brings it in. On -21 (shards, m49:276): cropland 12,020 (2000) to
    // 11,860 (2021) is -1.33 %, and forest land 11,354 to 11,462.2 (imputed) is +0.95 %, which the table rounds to -1.3 and +1.
    await expect(page.getByTestId('table-filter')).toHaveCount(2);
    await page.getByTestId('table-filter').first().fill('Germany');
    await page.getByTestId('table-filter').last().fill('Germany');
    await expect(page.getByTestId('change-table').first().getByRole('row', { name: /Germany/ }).getByRole('cell').nth(2)).toHaveText('-1.3');
    await expect(page.getByTestId('change-table').last().getByRole('row', { name: /Germany/ }).getByRole('cell').nth(2)).toHaveText('+1');
    await expectNoAxeViolations(page);

    await page.goto('./#/compare/m49:276?v=1&lite=1&preset=same-indicator-years');
    await expect(page.getByTestId('split-period-right')).toHaveValue('2000');
    await expect(page.getByTestId('map-legend')).toHaveCount(1);

    await page.goto('./#/compare?v=1&lite=1&preset=sahel-millet');
    const area = page.getByLabel('Country or territory');
    await expect(area.locator('option[value="m49:276"]')).toHaveCount(0);
    await area.selectOption('m49:854');
    await expect(page.getByTestId('climate-yield-table').locator('[data-year="2021"]').getByRole('cell').first()).toContainText('722');
    await page.getByRole('button', { name: 'Open the comparison maps' }).click();
    await expect(page.getByTestId('svg-map').first().locator('[data-feature="ne:BFA"]')).toBeAttached();
    await expect(page.getByTestId('svg-map').first().locator('[data-feature="ne:DEU"]')).toHaveCount(0);
  });

  test('Egypt water stress stays above 100%, and MODIS is visibly experimental', async ({ page }) => {
    await page.goto('./#/climate/m49:818?v=1&i=faostat.sdgb.24027-_T.6121&p=2021&lite=1');
    await expect(page.getByText(/AQUASTAT via FAOSTAT.*exceed 100%/)).toBeVisible();
    await expect(page.getByTestId('values-table').getByRole('row', { name: /Egypt/ })).toContainText('112.9', { timeout: 30_000 });
    await inFilters(page, async () => {
      await page.getByTestId('theme-select').selectOption('climate.land_and_irrigation');
      await page.getByTestId('series-select').selectOption('faostat.rl.6690.5110');
      await expect(page.getByText('The irrigation data come primarily from FAO AQUASTAT via FAOSTAT.')).toBeVisible();
      await page.getByTestId('series-select').selectOption('faostat.lc.6974.5007');
      await expect(page.getByTestId('series-select').locator('option:checked')).toContainText('(experimental)');
    });
    await expect(page.getByTestId('climate-experimental')).toBeVisible();
    await openDownloads(page);
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-year').click()]);
    expect(readFileSync(await download.path(), 'utf8')).toMatch(/,experimental\r?\n/);
  });

  test('Profile climate cards show Germany, Egypt, and Brazil with separate emissions scopes and experimental MODIS (M4-07, M5-02)', async ({ page }) => {
    const manifest = RELEASE ? (JSON.parse(readFileSync(resolve(RELEASE, 'manifest.json'), 'utf8')) as { schema_family_version?: string }) : null;
    const since115 = isFixedDimensionLatestVersion(manifest?.schema_family_version ?? '');
    const shardRequests: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (/\/data\/[^/]+\/shards\//.test(url)) shardRequests.push(url);
    });

    await page.goto('./#/profile/m49:276?v=1&lite=1');
    await expect(page.getByTestId('coming-climate')).toHaveCount(0);
    const climate = page.getByTestId('profile-section-climate');
    await expect(climate.getByRole('heading', { name: 'Climate and resources', exact: true })).toBeVisible();
    await expect(climate).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
    await expect(climate.locator('.value-card')).toHaveCount(8);

    const temp = climate.getByTestId('card-faostat.et.7020.7271');
    await expect(temp.getByTestId('card-period')).toHaveText('2025 (Dec to Nov)', { timeout: 30_000 });
    await expect(temp.getByTestId('card-value')).toHaveText('2.11');
    await expect(temp.getByTestId('card-flag')).toContainText('Estimated (flags: E)');
    await expect(temp.getByTestId('climate-baseline')).toContainText('1951–1980 (NASA GISS GISTEMP)');

    const farmGate = climate.getByTestId('card-faostat.gt.6996.723113.source-3050');
    await expect(farmGate.getByTestId('card-value')).toHaveText('91,350', { timeout: 30_000 });
    await expect(farmGate.getByTestId('card-period')).toHaveText('2024');
    await expect(farmGate.getByTestId('card-flag')).toContainText('Estimated (flags: E)');
    await expect(farmGate.getByTestId('climate-emissions-scope')).toContainText('Farm gate');
    await expect(farmGate.getByTestId('climate-gwp')).toContainText('AR5');

    const agrifood = climate.getByTestId('card-faostat.gt.6518.723113.source-3050');
    await expect(agrifood.getByTestId('card-value')).toHaveText('213,554', { timeout: 30_000 });
    await expect(agrifood.getByTestId('card-period')).toHaveText('2024');
    await expect(agrifood.getByTestId('card-flag')).toContainText('Estimated (flags: E)');
    await expect(agrifood.getByTestId('climate-emissions-scope')).toContainText('Agrifood systems');
    await expect(agrifood.getByTestId('climate-gwp')).toContainText('AR5');
    await expect(climate.getByTestId('profile-climate-scopes')).toContainText('Adding the two totals would count those emissions twice.');

    await expect(climate.getByTestId('card-faostat.rl.6690.5110').getByTestId('card-value')).toHaveText('791.8');
    await expect(climate.getByTestId('card-faostat.rl.6646.5110').getByTestId('card-value')).toHaveText('11,481');
    const modis = climate.getByTestId('card-faostat.lc.6974.5007');
    await expect(modis.getByTestId('card-value')).toHaveText('16,119');
    await expect(modis.getByTestId('climate-experimental')).toHaveText('Experimental indicator');
    await expectNoAxeViolations(page);

    // Egypt profile: water stress > 100 % with flag E.
    await page.goto('./#/profile/m49:818?v=1&lite=1');
    const egyptWater = climate.getByTestId('card-faostat.sdgb.24027-_T.6121');
    await expect(egyptWater.getByTestId('card-value')).toHaveText('112.9%', { timeout: 30_000 });
    await expect(egyptWater.getByTestId('card-period')).toHaveText('2023');
    await expect(egyptWater.getByTestId('card-flag')).toContainText('Estimated (flags: E)');

    // Brazil profile: farm-gate and agrifood-system emissions kept separate with AR5 and flag E.
    await page.goto('./#/profile/m49:076?v=1&lite=1');
    const brazilAgrifood = climate.getByTestId('card-faostat.gt.6518.723113.source-3050');
    await expect(brazilAgrifood.getByTestId('card-value')).toHaveText('2,344,886', { timeout: 30_000 });
    await expect(brazilAgrifood.getByTestId('card-period')).toHaveText('2024');
    await expect(brazilAgrifood.getByTestId('card-flag')).toContainText('Estimated (flags: E)');
    await expect(climate.getByTestId('card-faostat.gt.6996.723113.source-3050').getByTestId('card-value')).toHaveText('616,611');
    await expect(climate).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
    if (since115) {
      expect(shardRequests.filter((u) => u.includes('/faostat.gt.'))).toEqual([]);
      expect(shardRequests).toEqual([]);
    }
    await expectNoAxeViolations(page);
  });

  test('Compare climate trends preserve the Germany 2021, Egypt 2021, and Brazil 2022 goldens (M4-07)', async ({ page }) => {
    // Germany 2021 temperature: 1.319 °C, flag E.
    await page.goto('./#/compare/m49:276?v=1&cmp=m49:276,m49:818&i=faostat.et.7020.7271');
    await expect(page.getByTestId('climate-baseline')).toContainText('1951–1980 (NASA GISS GISTEMP)');
    const tempRow = page.getByTestId('compare-table').getByRole('row', { name: /2021 \(Dec to Nov\)/ });
    await expect(tempRow).toContainText('1.32', { timeout: 30_000 });
    await expect(tempRow).toContainText('Estimated');
    const [tempDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-compare').click()]);
    const tempCsv = readFileSync(await tempDl.path(), 'utf8');
    expect(tempCsv).toMatch(/,m49:276,Germany,[^,\n]*,DEU,276,[^,\n]*,met-2021,2020-12-01,2021-11-30,annual,1\.319000,1\.319,estimated,,,E,/);
    await expectNoAxeViolations(page);

    // Egypt 2021 water stress: 112.93 %, flag E.
    await page.getByTestId('compare-series').selectOption('faostat.sdgb.24027-_T.6121');
    const waterRow = page.getByTestId('compare-table').getByRole('row', { name: /^2021\b/ });
    await expect(waterRow).toContainText('112.9%', { timeout: 30_000 });
    await expect(waterRow).toContainText('Estimated');
    const [waterDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-compare').click()]);
    const waterCsv = readFileSync(await waterDl.path(), 'utf8');
    expect(waterCsv).toMatch(/,m49:818,Egypt,[^,\n]*,EGY,818,[^,\n]*,2021,2021-01-01,2021-12-31,annual,112\.93,112\.93,estimated,,,E,/);

    // Brazil 2022 agrifood emissions: 2,306,998.6217 kt, flag E.
    await page.goto('./#/compare/m49:076?v=1&cmp=m49:076,m49:276&i=faostat.gt.6518.723113.source-3050');
    await expect(page.getByTestId('climate-emissions-scope')).toContainText('Agrifood systems');
    await expect(page.getByTestId('climate-gwp')).toContainText('AR5');
    const gtRow = page.getByTestId('compare-table').getByRole('row', { name: /^2022\b/ });
    await expect(gtRow).toContainText('2,306,999', { timeout: 30_000 });
    await expect(gtRow).toContainText('Estimated');
    const [gtDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-compare').click()]);
    const gtCsv = readFileSync(await gtDl.path(), 'utf8');
    expect(gtCsv).toMatch(/,m49:076,Brazil,[^,\n]*,BRA,076,[^,\n]*,2022,2022-01-01,2022-12-31,annual,2306998\.621700,2306998\.6217,estimated,,,E,/);
    expect(gtCsv).toContain(',agrifood_systems,AR5,stable');
    await expectNoAxeViolations(page);
  });

  test('Compare scatter on the real release pairs countries, excludes aggregates and missing areas, and reports n and caveats (M5-03)', async ({ page }) => {
    await page.goto('./#/compare?v=1&p=2021&lite=1&sx=faostat.sdgb.24027-_T.6121&sy=faostat.rl.6690.5110');
    await expect(page.getByTestId('scatter-chart')).toBeVisible({ timeout: 30_000 });
    const nText = await page.getByTestId('scatter-n').textContent();
    const n = Number((nText ?? '0').replace(/,/g, ''));
    expect(n).toBeGreaterThanOrEqual(10);
    await expect(page.getByTestId('scatter-withheld')).toHaveCount(0);
    await expect(page.getByTestId('scatter-pearson')).toHaveText(/^-?\d\.\d{3}$/);
    await expect(page.getByTestId('scatter-spearman')).toHaveText(/^-?\d\.\d{3}$/);
    await expect(page.getByTestId('scatter-caveats')).toContainText('Ecological-inference caveat');
    await expect(page.getByTestId('scatter-table').locator('tbody tr')).toHaveCount(n);
    const excludedRows = page.getByTestId('scatter-excluded-table').locator('tbody tr');
    expect(await excludedRows.count()).toBeGreaterThan(0);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-scatter').click()]);
    const csv = readFileSync((await dl.path()) as string, 'utf8');
    expect(csv).toContain(`summary,${JSON.parse(readFileSync(resolve(RELEASE as string, 'manifest.json'), 'utf8')).release_id},strict,pearson_and_spearman,${n},`);
    await expectNoAxeViolations(page);
  });

  test('Profile regional comparison (published Africa aggregate), full CSV, and print brief on the real release (M5-04)', async ({ page }) => {
    const manifest = JSON.parse(readFileSync(resolve(RELEASE as string, 'manifest.json'), 'utf8')) as {
      release_id: string;
      schema_family_version?: string;
    };
    const since115 = isFixedDimensionLatestVersion(manifest.schema_family_version ?? '');
    const shardRequests: string[] = [];
    page.on('request', (req) => {
      if (/\/data\/[^/]+\/shards\//.test(req.url())) shardRequests.push(req.url());
    });

    await page.goto('./#/profile/m49:854?v=1&lite=1');
    await expect(page.getByTestId('profile')).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
    await expect(page.getByTestId('profile-section-climate')).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });

    // Burkina Faso suggests the published Africa aggregate (fao:5100), loaded from index/latest with zero shards.
    // Regional goldens queried independently from the raw FAOSTAT archives via DuckDB:
    //   FS (Food_Security_Data_E_All_Data_(Normalized).csv):
    //     SELECT "Area Code", Area, "Item Code", "Element Code", Year, Unit, Value, Flag
    //     FROM read_csv(?, all_varchar=true)
    //     WHERE "Area Code" = '5100' AND "Item Code" = '210041' AND "Element Code" = '6121'
    //     ORDER BY Year DESC LIMIT 1;
    //     -> ('5100', 'Africa', '210041', '6121', '2023-2025', '%', '20.1', 'E')
    //   ET (Environment_Temperature_change_E_All_Data_(Normalized).csv):
    //     SELECT "Area Code", Area, "Months Code", "Element Code", Year, Unit, Value, Flag
    //     FROM read_csv(?, all_varchar=true)
    //     WHERE "Area Code" = '5100' AND "Months Code" = '7020' AND "Element Code" = '7271'
    //     ORDER BY CAST(Year AS INTEGER) DESC LIMIT 1;
    //     -> ('5100', 'Africa', '7020', '7271', '2025', '°C', '1.318000', 'E')
    const regional = page.getByTestId('profile-section-regional');
    await expect(regional.getByTestId('profile-region-quick')).toContainText('Compare with Africa');
    await regional.getByTestId('profile-region-quick').click();
    const regTable = regional.getByTestId('profile-regional-table');
    await expect(regTable).toHaveAttribute('data-region', 'fao:5100', { timeout: 30_000 });
    await expect(regTable.locator('tr[data-series="faostat.qcl.1717.5510"]')).toBeVisible();
    const africaPouCell = regTable.locator('tr[data-series="faostat.fs.210041.6121"] td').nth(1);
    await expect(africaPouCell).toContainText('20.1%');
    await expect(africaPouCell).toContainText('2023–2025');
    await expect(africaPouCell).toContainText('Estimated · E');
    const africaTempCell = regTable.locator('tr[data-series="faostat.et.7020.7271"] td').nth(1);
    await expect(africaTempCell).toContainText('1.32');
    await expect(africaTempCell).toContainText('2025 (Dec to Nov)');
    await expect(africaTempCell).toContainText('Estimated · E');
    if (since115) expect(shardRequests).toEqual([]);

    // Full profile CSV carries all themes plus the active Africa regional aggregate rows and source-verified goldens.
    const csvBtn = page.getByTestId('download-profile-csv');
    await expect(csvBtn).toBeEnabled({ timeout: 30_000 });
    const [dl] = await Promise.all([page.waitForEvent('download'), csvBtn.click()]);
    const csv = readFileSync((await dl.path()) as string, 'utf8');
    expect(csv).toContain(`${manifest.release_id},production,subject,,faostat.qcl.1717.5510,`);
    expect(csv).toContain(`${manifest.release_id},foodSecurity,subject,,faostat.fs.210041.6121,`);
    expect(csv).toContain(`${manifest.release_id},climate,subject,,faostat.gt.6518.723113.source-3050,`);
    expect(csv).toContain(`${manifest.release_id},regional_comparison,regional_aggregate,false,faostat.fs.210041.6121,`);
    expect(csv).toMatch(/,fao:5100,Africa,aggregate,,,5100,2023-2025,2023-01-01,2025-12-31,multi_year,20\.1,20\.1,estimated,,,E,/);
    expect(csv).toMatch(/,fao:5100,Africa,aggregate,,,5100,met-2025,2024-12-01,2025-11-30,annual,1\.318000,1\.318,estimated,,,E,/);

    // Print media hides interactive navigation and controls while keeping brief content and citations visible.
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.shell__nav')).toBeHidden();
    await expect(page.getByTestId('profile-actions')).toBeHidden();
    await expect(page.getByTestId('profile-brief-disclaimer')).toBeVisible();
    await expect(regTable).toBeVisible();
    await expect(page.getByTestId('profile-brief-footer')).toBeVisible();
    await page.emulateMedia({ media: 'screen' });
    await expectNoAxeViolations(page);
  });

  test('Story preset 1 and the preset 5 official total on the real release match DuckDB-verified Egypt FAOSTAT source rows (M5-05)', async ({ page }) => {
    const manifest = JSON.parse(readFileSync(resolve(RELEASE as string, 'manifest.json'), 'utf8')) as { trade?: unknown[] };
    // Egypt (m49:818, FAOSTAT Area Code '59') goldens queried independently from raw FAOSTAT ZIPs via DuckDB:
    //   QCL (Production_Crops_Livestock_E_All_Data_(Normalized).csv):
    //     SELECT "Area Code", Area, "Item Code", "Element Code", Year, Unit, Value, Flag
    //     FROM read_csv(?, all_varchar=true)
    //     WHERE "Area Code" = '59' AND "Item Code" = '1717' AND "Element Code" = '5412'
    //     ORDER BY Year DESC LIMIT 1;
    //     -> ('59', 'Egypt', '1717', '5412', '2024', 'kg/ha', '7360.400000', 'E')
    //   TCL (Trade_CropsLivestock_E_All_Data_(Normalized).csv):
    //     SELECT "Area Code", Area, "Item Code", "Element Code", Year, Unit, Value, Flag
    //     FROM read_csv(?, all_varchar=true)
    //     WHERE "Area Code" = '59' AND "Item Code" = '15' AND "Element Code" = '5622'
    //     ORDER BY Year DESC LIMIT 1;
    //     -> ('59', 'Egypt', '15', '5622', '2024', '1000 USD', '4442761.000000', 'A')
    //   FBS (FoodBalanceSheets_E_All_Data_(Normalized).csv):
    //     SELECT "Area Code", Area, "Item Code", "Element Code", Year, Unit, Value, Flag
    //     FROM read_csv(?, all_varchar=true)
    //     WHERE "Area Code" = '59' AND "Item Code" = '2511' AND "Element Code" IN ('5511', '5611', '5911') AND Year = '2024';
    //     -> P = 9437, M = 13430, X = 1749 (1000 t) -> M / (P + M - X) = 13430 / 21118 = 63.595% -> 63.6%
    //   FS (Food_Security_Data_E_All_Data_(Normalized).csv):
    //     SELECT "Area Code", Area, "Item Code", "Element Code", Year, Unit, Value, Flag
    //     FROM read_csv(?, all_varchar=true)
    //     WHERE "Area Code" = '59' AND "Item Code" = '210041' AND "Element Code" = '6121'
    //     ORDER BY Year DESC LIMIT 1;
    //     -> ('59', 'Egypt', '210041', '6121', '2023-2025', '%', '8.4', 'E')

    // Preset 1: Production, trade, and food security for Egypt, wheat (c=15).
    await page.goto('./#/compare/m49:818?v=1&c=15&story=production-trade-food-security');
    const root = page.getByTestId('compare-stories');
    await expect(root).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
    await expect(page.getByTestId('story-statement-cereal-yield')).toContainText('7,360');
    await expect(page.getByTestId('story-statement-cereal-yield')).toContainText('2024');
    await expect(page.getByTestId('story-statement-import-dependency')).toContainText('63.6%');
    if (!manifest.trade?.length) {
      await expect(page.getByTestId('story-statement-main-suppliers')).toContainText('third-party terms');
    }
    await expect(page.getByTestId('story-statement-pou')).toContainText('8.4%');
    await expect(page.getByTestId('story-statement-pou')).toContainText('2023–2025');
    await expectNoAxeViolations(page);

    // Preset 5: the official TCL import total does not depend on the bilateral matrix.
    await page.getByTestId('story-tab-trade-exposure').click();
    await expect(root).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
    await expect(page.getByTestId('story-statement-reported-total')).toContainText('4,442,761');
    await expectNoAxeViolations(page);
  });

  test('Story presets 1 and 5 supplier and exposure goldens match the Egypt TM source rows (M5-05)', async ({ page }) => {
    const manifest = JSON.parse(readFileSync(resolve(RELEASE as string, 'manifest.json'), 'utf8')) as { trade?: unknown[] };
    test.skip(!manifest.trade?.length, 'the source-row goldens for suppliers and hypothetical exposure require bilateral TM (M5-05)');
    //   TM (FTN audit §12 spot-check & local TM archive):
    //     Egypt (59) <- Russian Federation (185) item 15 element 5622 year 2024 = 3,057,344 (1000 USD, flag A).
    //     Static 25% hypothetical exposure: 3,057,344 * 0.25 = 764,336 (1000 USD); 100 * 764,336 / 4,442,761 = 17.2%.

    // Preset 1: the main supplier of Egypt's wheat.
    await page.goto('./#/compare/m49:818?v=1&c=15&story=production-trade-food-security');
    const root = page.getByTestId('compare-stories');
    await expect(root).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
    await expect(page.getByTestId('story-statement-main-suppliers')).toContainText('Russian Federation');
    await expect(page.getByTestId('story-statement-main-suppliers')).toContainText('3,057,344');
    await expectNoAxeViolations(page);

    // Preset 5: Trade exposure for Egypt, wheat (c=15), default 25% static hypothetical reduction.
    await page.getByTestId('story-tab-trade-exposure').click();
    await expect(root).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
    const expCard = page.getByTestId('story-statement-hypothetical-exposure');
    await expect(expCard).toHaveAttribute('data-hypothetical', 'true');
    await expect(expCard.getByTestId('story-hypothetical-badge')).toHaveText('Hypothetical');
    await expect(expCard).toContainText('Russian Federation');
    await expect(expCard).toContainText('764,336');
    await expect(expCard).toContainText('17.2%');
    await expectNoAxeViolations(page);
  });

  test('Data Catalogue domain inventory matches datasets_E.json, marks TM restricted/pending, and preserves raw source codes (M5-06)', async ({ page }) => {
    const domainsFile = resolve(RELEASE as string, 'catalogue/domains.json');
    test.skip(!existsSync(domainsFile), 'this release predates contracts 1.16.0 (catalogue/domains.json)');

    // Independently verified against the fetched FAOSTAT datasets_E.json (cached 2026-12-14):
    //   jq '.Datasets.Dataset | length' datasets_E.json
    //   -> 69
    //   jq -r '.Datasets.Dataset[] | select(.DatasetCode == "TM") | [.DatasetCode, .DatasetName]' datasets_E.json
    //   -> ["TM", "Trade: Detailed trade matrix"]
    //   Raw GT archive (Emissions_Totals_E_All_Data_(Normalized).csv):
    //     Item Code = '6518' (Agrifood systems), Element Code = '723113' (Emissions (CO2eq) (AR5)), Source Code = '3050' (FAO TIER 1)
    const inv = JSON.parse(readFileSync(domainsFile, 'utf8')) as {
      counts: { total_live: number; in_agrinexus: number; at_source_not_integrated: number; restricted_or_pending: number };
      domains: { code: string; availability: string }[];
    };
    expect(inv.counts.total_live).toBe(69);
    expect(inv.domains.length).toBe(69);

    await page.goto('./#/catalogue?v=1&cv=domains');
    await expect(page.getByTestId('catalogue-domain-counts')).toContainText(
      `${inv.counts.in_agrinexus} of ${inv.counts.total_live} live FAOSTAT domains`,
      { timeout: 30_000 },
    );
    await expect(page.getByTestId('domain-availability-TM')).toHaveText('Restricted or pending verification');
    await expect(page.getByTestId('domain-reason-TM')).toContainText('owner action 12');
    await expect(page.getByTestId('domain-availability-OEA')).toHaveText('Restricted or pending verification');
    await expect(page.getByTestId('domain-availability-PP')).toHaveText('At source, not yet integrated');
    await expectNoAxeViolations(page);

    // Stable series entry for agrifood emissions preserves original FAOSTAT domain, item, element, and fixed source dimension.
    await page.goto('./#/catalogue/faostat.gt.6518.723113.source-3050?v=1');
    const detail = page.getByTestId('catalogue-series-detail');
    await expect(detail).toBeVisible({ timeout: 30_000 });
    await expect(detail.getByTestId('detail-codes')).toContainText('GT');
    await expect(detail.getByTestId('detail-codes')).toContainText('6518');
    await expect(detail.getByTestId('detail-codes')).toContainText('723113');
    await expect(detail.getByTestId('detail-dimensions')).toContainText('source=3050');
    await expectNoAxeViolations(page);
  });

  test('Example Gallery opens all six release-pinned examples and matches DuckDB-verified FAOSTAT goldens (M5-07)', async ({ page }) => {
    const domainsFile = resolve(RELEASE as string, 'catalogue/domains.json');
    test.skip(!existsSync(domainsFile), 'this release predates contracts 1.16.0 (catalogue/domains.json)');

    // Independently verified against the fetched FAOSTAT raw archives via DuckDB (2026-12-14):
    //   QCL (Production_Crops_Livestock_E_All_Data_(Normalized).csv):
    //     SELECT "Area Code", Area, "Item Code", "Element Code", Year, Unit, Value, Flag
    //     FROM read_csv_auto('Production_Crops_Livestock_E_All_Data_(Normalized).csv', all_varchar=true)
    //     WHERE "Area Code" = '233' AND "Item Code" = '56' AND "Element Code" = '5412'
    //     ORDER BY CAST(Year AS INTEGER) DESC LIMIT 1;
    //     -> ('233', 'Burkina Faso', '56', '5412', '2024', 'kg/ha', '1681.800000', 'X')  [display_precision 0 -> 1,682]
    //   CAHD (Cost_Affordability_Healthy_Diet_(CoAHD)_E_All_Data_(Normalized).csv):
    //     SELECT "Area Code", Area, "Item Code", "Element Code", Year, Unit, Value, Flag
    //     FROM read_csv_auto('Cost_Affordability_Healthy_Diet_(CoAHD)_E_All_Data_(Normalized).csv', all_varchar=true)
    //     WHERE "Area Code" = '233' AND "Item Code" = '70040' AND "Element Code" = '6226'
    //     ORDER BY CAST(Year AS INTEGER) DESC LIMIT 1;
    //     -> ('233', 'Burkina Faso', '70040', '6226', '2025', 'Int$ (PPP) per person per day', '3.92', 'E')
    const manifest = JSON.parse(readFileSync(resolve(RELEASE as string, 'manifest.json'), 'utf8')) as {
      release_id: string;
      trade?: unknown[];
    };
    const releaseId = manifest.release_id;

    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/catalogue/examples?v=1');
    const gallery = page.getByTestId('gallery-module');
    await expect(gallery).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
    await expect(page.getByTestId('gallery-pinned-release')).toContainText(`r=${releaseId}`);
    await expect(gallery.locator('[data-testid^="gallery-example-"]')).toHaveCount(6);

    // Live gallery figures match the raw FAOSTAT archives (never hardcoded in gallery copy).
    await expect(page.getByTestId('gallery-live-yield')).toContainText('1,682');
    await expect(page.getByTestId('gallery-live-yield')).toContainText('2024');
    await expect(page.getByTestId('gallery-live-yield')).toContainText('X');
    await expect(page.getByTestId('gallery-live-cahd')).toContainText('3.92');
    await expect(page.getByTestId('gallery-live-cahd')).toContainText('2025');
    await expect(page.getByTestId('gallery-live-cahd')).toContainText('E');
    if (manifest.trade?.length) {
      await expect(page.getByTestId('gallery-live-hhi')).toContainText('0–1 scale');
    } else {
      await expect(page.getByTestId('gallery-bilateral-absent-bilateral-trade-supplier-concentration')).toContainText('third-party terms');
      await expect(page.getByTestId('gallery-live-hhi')).toHaveCount(0);
    }
    await expect(page.getByTestId('gallery-live-d117-strict')).toContainText('calendar_vs_meteorological');
    await expectNoAxeViolations(page);

    // Every one of the six release-pinned examples opens its target view cleanly on the real release.
    const targets = [
      { id: 'production-and-yield', readyTestId: 'values-table' },
      { id: 'food-security-diet-affordability', readyTestId: 'values-table' },
      { id: 'bilateral-trade-supplier-concentration', readyTestId: 'trade' },
      { id: 'environmental-comparison', readyTestId: 'split-maps' },
      { id: 'cereal-production-trade-food-security', readyTestId: 'compare-stories' },
      { id: 'temperature-anomaly-crop-yield', readyTestId: 'compare-scatter' },
    ] as const;

    for (const target of targets) {
      await page.goto('./#/catalogue/examples?v=1');
      await expect(gallery).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
      await page.getByTestId(`gallery-open-${target.id}`).click();
      await expect.poll(() => page.evaluate(() => window.location.hash)).toContain(`r=${releaseId}`);
      await expect(page.getByTestId(target.readyTestId)).toBeVisible({ timeout: 30_000 });
    }

    expect(errors).toEqual([]);
  });

  test('Build with FAOSTAT hub renders cleanly on the real release with verified links and gallery cross-links (M5-08)', async ({ page }) => {
    const manifest = JSON.parse(readFileSync(resolve(RELEASE as string, 'manifest.json'), 'utf8')) as {
      release_id: string;
    };
    const releaseId = manifest.release_id;

    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('./#/build?v=1');
    await expect(page.getByTestId('build-module')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('build-official-portal')).toHaveAttribute('href', 'https://www.fao.org/faostat/en/');
    await expect(page.getByTestId('build-api-doc-link')).toHaveAttribute(
      'href',
      /^https:\/\/www\.fao\.org\/statistics\//,
    );
    await expect(page.getByTestId('build-recipe-python')).toBeVisible();
    await expect(page.getByTestId('build-recipe-r')).toBeVisible();
    await expect(page.getByTestId('build-recipe-typescript')).toBeVisible();
    await expectNoAxeViolations(page);

    await page.getByTestId('build-recipe-gallery-typescript').click();
    await expect(page.getByTestId('gallery-module')).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
    await expect.poll(() => page.evaluate(() => window.location.hash)).toContain(`r=${releaseId}`);
    expect(errors).toEqual([]);
  });

  test('Share, Reproduce panel, and captioned PNG export work on Trade and Climate on the real release (M5-09)', async ({ page }) => {
    const manifest = JSON.parse(readFileSync(resolve(RELEASE as string, 'manifest.json'), 'utf8')) as {
      release_id: string;
    };
    const releaseId = manifest.release_id;
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    // Trade view: Share URL pinned to releaseId, Reproduce panel with codes/downloads, and captioned PNG export.
    await page.goto('./#/trade/m49:818?v=1&i=faostat.tcl.15.5610&p=2024');
    await openDownloads(page);
    await expect(page.getByTestId('export-map-png')).toBeVisible({ timeout: 30_000 });
    await page.getByTestId('reproduce-toggle').click();
    await expect(page.getByTestId('reproduce-share-url')).toHaveValue(new RegExp(`r=${releaseId}`));
    await expect(page.getByTestId('reproduce-codes-faostat.tcl.15.5610')).toContainText('TCL');
    await expect(page.getByTestId('reproduce-recipe-command')).toContainText(releaseId);

    await openDownloads(page);
    const [tradePngDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-map-png').click()]);
    expect(tradePngDl.suggestedFilename()).toContain(releaseId);
    expect(tradePngDl.suggestedFilename()).not.toContain('_SYNTHETIC');
    const tradeStream = await tradePngDl.createReadStream();
    const tradeChunks: Buffer[] = [];
    if (tradeStream) {
      for await (const chunk of tradeStream) tradeChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const tradePng = Buffer.concat(tradeChunks);
    expect(tradePng.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    expect(tradePng.readUInt32BE(16)).toBeGreaterThanOrEqual(1500);
    expect(tradePng.length).toBeGreaterThan(15_000);
    await expectNoAxeViolations(page);

    // Climate view: Share, Reproduce panel, and captioned SVG/PNG on Germany temperature anomaly.
    await page.goto('./#/climate/m49:276?v=1&i=faostat.et.7020.7271&p=met-2021');
    await openDownloads(page);
    await expect(page.getByTestId('export-map-svg')).toBeVisible({ timeout: 30_000 });
    await page.getByTestId('reproduce-toggle').click();
    await expect(page.getByTestId('reproduce-share-url')).toHaveValue(new RegExp(`r=${releaseId}`));
    await expect(page.getByTestId('reproduce-codes-faostat.et.7020.7271')).toContainText('ET');
    await openDownloads(page);
    const [climSvgDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-map-svg').click()]);
    const climStream = await climSvgDl.createReadStream();
    const climChunks: Buffer[] = [];
    if (climStream) {
      for await (const chunk of climStream) climChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const climSvg = Buffer.concat(climChunks).toString('utf8');
    expect(climSvg).toContain(releaseId);
    expect(climSvg).toContain('data-export-section="caption"');
    await expectNoAxeViolations(page);

    // Agriculture, QCL: experimental by register status but rank-eligible, so the caption says the first and never the second.
    await page.goto('./#/agriculture/m49:818?v=1&i=faostat.qcl.15.5510&p=2024');
    await openDownloads(page);
    await expect(page.getByTestId('export-map-svg')).toBeVisible({ timeout: 30_000 });
    await openDownloads(page);
    const [qclSvgDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-map-svg').click()]);
    const qclStream = await qclSvgDl.createReadStream();
    const qclChunks: Buffer[] = [];
    if (qclStream) {
      for await (const chunk of qclStream) qclChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const qclSvg = Buffer.concat(qclChunks).toString('utf8');
    expect(qclSvg).toContain('Experimental product: interpret with caution.');
    expect(qclSvg).not.toContain('rank-eligible');

    expect(errors).toEqual([]);
  });

  test('playback advances through at least three real periods, and dark, forced-colours, and globe checks pass on a real map (M5-10)', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    // Real Agriculture cereal production starting at 2021: play through 2021 -> 2022 -> 2023 -> 2024.
    await page.emulateMedia({ colorScheme: 'light', forcedColors: 'none', reducedMotion: 'no-preference' });
    await page.goto('./#/agriculture?v=1&i=faostat.qcl.1717.5510&p=2021');
    await expect(page.getByTestId('period-value')).toHaveText('2021', { timeout: 30_000 });
    const playBtn = page.getByTestId('period-play');
    await expect(playBtn).toBeEnabled({ timeout: 30_000 });

    const seen = new Set<string>(['2021']);
    await playBtn.focus();
    await page.keyboard.press('Enter');
    await expect(playBtn).toHaveAttribute('aria-pressed', 'true');

    await expect
      .poll(
        async () => {
          const cur = (await page.getByTestId('period-value').textContent())?.trim();
          if (cur) seen.add(cur);
          return seen.size;
        },
        { timeout: 15_000, intervals: [200] },
      )
      .toBeGreaterThanOrEqual(4);

    // Pause playback cleanly and confirm the table matches the displayed period.
    if ((await playBtn.getAttribute('aria-pressed')) === 'true') {
      await page.keyboard.press('Space');
    }
    await expect(playBtn).toHaveAttribute('aria-pressed', 'false');
    const finalPeriod = ((await page.getByTestId('period-value').textContent()) ?? '').trim();
    await expect(page.getByTestId('values-table').locator('caption')).toContainText(finalPeriod);

    // Dark mode check on the real Agriculture map view.
    await page.emulateMedia({ colorScheme: 'dark', forcedColors: 'none' });
    // The theme buttons are in the Settings menu (UX-04).
    await openSettings(page);
    await page.getByTestId('theme-dark').click();
    await expect(page.getByTestId('theme-dark')).toHaveAttribute('aria-pressed', 'true');
    await expectNoAxeViolations(page);

    // Forced-colours (Windows High Contrast) check on the real Agriculture map view.
    await page.emulateMedia({ colorScheme: 'dark', forcedColors: 'active' });
    await expect(page.getByTestId('map-legend')).toBeVisible();
    expect(await page.getByTestId('map-legend').locator('pattern').count()).toBeGreaterThanOrEqual(1);
    await expectNoAxeViolations(page);

    // Globe toggle on the real Agriculture interactive map.
    await page.emulateMedia({ colorScheme: 'light', forcedColors: 'none' });
    await openSettings(page);
    await page.getByTestId('theme-system').click();
    await expect(page.getByTestId('gl-map')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    await page.getByTestId('map-proj-globe').click();
    await expect(page.getByTestId('gl-map')).toHaveAttribute('data-projection', 'globe');
    await expectNoAxeViolations(page);

    expect(errors).toEqual([]);
  });
});
