// Comparison set, module switches, and World headline cards with the synthetic fixture release (M2-10;
// R-UX-02, R-UX-03, R-PROF-02; P-AG-08, P-FS-09). Runs on desktop and at 360 px.
import { readFileSync } from 'node:fs';
import { expectNoAxeViolations } from './axe';
import { expect, test } from './data';

const PRODUCTION = 'faostat.qcl.56.5510'; // synthetic maize production: Burkina Faso and Côte d'Ivoire, 2023 and 2024
const CLIMATE_IDS = {
  temperature: 'faostat.et.7020.7271',
  temperatureAlt: 'faostat.et.7020.7272', // fixture-only synthetic 1991-2020 baseline (M5-02)
  farmGate: 'faostat.gt.6996.723113.source-3050',
  agrifood: 'faostat.gt.6518.723113.source-3050',
  farmGateAr6: 'faostat.gt.6996.723114.source-3050', // fixture-only synthetic AR6 GWP basis (M5-02)
  waterStress: 'faostat.sdgb.24027-_T.6121',
  landCover: 'faostat.lc.6974.5007',
} as const;

test('a comparison is built in the link, shown as aligned trends and a table, with no axe violations (P-AG-08)', async ({ page }) => {
  await page.goto(`./#/compare?v=1&i=${PRODUCTION}`);
  await expect(page.getByTestId('compare-need')).toBeVisible();
  const choose = page.getByTestId('compare-add-select');
  await choose.selectOption({ label: 'Burkina Faso' });
  await page.getByTestId('compare-add').click();
  // The first area is the selected area; the second makes the set.
  await expect(page).toHaveURL(/#\/compare\/m49:854\?/);
  await choose.selectOption({ label: "Côte d'Ivoire" });
  await page.getByTestId('compare-add').click();
  await expect(page).toHaveURL(/cmp=m49:854,m49:384/);

  const table = page.getByTestId('compare-table');
  await expect(table.getByRole('columnheader')).toHaveText(['Period', 'Burkina Faso', "Côte d'Ivoire"]);
  await expect(table.getByRole('row')).toHaveCount(3);
  await expect(table.getByRole('row').nth(2)).toContainText('Imputed');
  await expect(page.getByTestId('compare-chart')).toBeVisible();
  await expectNoAxeViolations(page);

  // The link restores the comparison.
  await page.reload();
  await expect(page.getByTestId('compare-picks').getByRole('listitem')).toHaveCount(2);

  // A World with one value in 2024 joins; it is marked not reported in 2023.
  await choose.selectOption({ label: 'World' });
  await page.getByTestId('compare-add').click();
  await expect(table.getByRole('row').nth(1)).toContainText('Not reported');

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-compare').click()]);
  const csv = readFileSync((await download.path()) as string, 'utf8');
  // The release is named in the file name, the source release on every row, and statuses are kept.
  expect(download.suggestedFilename()).toMatch(/fixture-0001.*compare_SYNTHETIC\.csv$/);
  expect(csv).toContain('source_release_id');
  expect(csv).toContain('imputed');

  // Removing down to one area returns it to the selected area.
  await page.getByRole('button', { name: 'Remove Burkina Faso' }).click();
  await page.getByRole('button', { name: 'Remove World' }).click();
  await expect(page).toHaveURL(/#\/compare\/m49:384\?/);
  await expect(page).not.toHaveURL(/cmp=/);
  await expect(page.getByTestId('compare-need')).toBeVisible();
});

test('switching module keeps the area and comparison, and says when it resets the indicator (R-UX-03)', async ({ page }) => {
  await page.goto(`./#/agriculture/m49:854?v=1&cmp=m49:854,m49:384&p=2024&i=${PRODUCTION}`);
  await expect(page.getByTestId('values-table')).toBeVisible();
  await page.getByRole('link', { name: 'Food security' }).click();
  const notice = page.getByTestId('switch-notice');
  await expect(notice).toContainText('Food security does not show “Maize production”');
  await expect(page).toHaveURL(/#\/food-security\/m49:854\?v=1&cmp=m49:854,m49:384&p=2024$/);
  await expectNoAxeViolations(page);

  // The comparison carries over to Compare, with the indicator it was given.
  await page.getByRole('link', { name: 'Compare' }).click();
  await expect(page.getByTestId('compare-picks').getByRole('listitem')).toHaveCount(2);
  await expect(page.getByTestId('switch-notice')).toHaveCount(0);

  // A link that names another module's indicator says what is shown instead.
  await page.goto(`./#/food-security?v=1&i=${PRODUCTION}`);
  await expect(page.getByTestId('indicator-replaced')).toContainText('This module does not show “Maize production”');
});

test('World headline cards say what the release lacks, and never fill a value (P-FS-09)', async ({ page }) => {
  await page.goto('./');
  const cards = page.getByTestId('headlines');
  await expect(cards.getByRole('heading', { level: 2, name: 'World headlines' })).toBeVisible();
  // The synthetic PoU has no World row; the other four are not in the fixture release.
  await expect(page.getByTestId('headline-pou').getByTestId('card-status')).toHaveText('No World value is published for this indicator in this release.');
  for (const key of ['fies', 'diet', 'stunting', 'cereals']) {
    await expect(page.getByTestId(`headline-${key}`).getByTestId('card-status')).toHaveText('This indicator is not in this release.');
  }
  await expect(cards.getByTestId('card-value')).toHaveCount(0);
  await expectNoAxeViolations(page);

  await page.getByTestId('headline-pou').getByTestId('headline-open').click();
  await expect(page).toHaveURL(/#\/food-security\?v=1&i=faostat\.fs\.210041\.6121$/);
});

test('Compare accepts trade totals (M3-10)', async ({ page }) => {
  await page.goto('./#/compare/m49:854?v=1&cmp=m49:854,m49:384&i=faostat.tcl.15.5610');
  const table = page.getByTestId('compare-table');
  await expect(table.getByRole('columnheader')).toHaveText(['Period', 'Burkina Faso', "Côte d'Ivoire"]);
  await expect(page.getByTestId('compare-series')).toHaveValue('faostat.tcl.15.5610');
  await expect(table).toContainText('1,500');
  await expectNoAxeViolations(page);
});

test('Compare accepts climate trends and enforces M4-02 comparability on split maps (M4-07, M5-02)', async ({ page }) => {
  // Trend mode accepts climate series, preserves meteorological-year labels, metadata, and missing values.
  await page.goto(`./#/compare/m49:854?v=1&cmp=m49:854,m49:384&i=${CLIMATE_IDS.temperature}`);
  await expect(page.getByTestId('compare-series')).toHaveValue(CLIMATE_IDS.temperature);
  await expect(page.getByTestId('climate-baseline')).toContainText('1951–1980 (Synthetic fixture)');
  const table = page.getByTestId('compare-table');
  await expect(table.getByRole('row', { name: /2023 \(Dec to Nov\)/ })).toContainText('1.25');
  await expect(table.getByRole('row', { name: /2024 \(Dec to Nov\)/ })).toContainText('No data');
  await expect(table.getByRole('row', { name: /2024 \(Dec to Nov\)/ })).toContainText('Missing');
  await expect(page.getByTestId('compare-missing')).toContainText("Côte d'Ivoire");
  await expectNoAxeViolations(page);

  // Experimental land cover shows its experimental label in Compare trends.
  await page.getByTestId('compare-series').selectOption(CLIMATE_IDS.landCover);
  await expect(page.getByTestId('climate-experimental')).toHaveText('Experimental indicator');

  // Split maps: shared scale only on a match; independent legends for different units; blocked pairs state why.
  await page.goto(`./#/compare/m49:854?v=1&i=${CLIMATE_IDS.farmGate}&p=2024&lite=1&i2=${CLIMATE_IDS.farmGate}`);
  await expect(page.getByTestId('map-legend')).toHaveCount(1);
  await expect(page.getByTestId('map-legend')).toContainText('Shared legend (kilotonnes)');
  await expectNoAxeViolations(page);

  await page.getByTestId('split-series-right').selectOption(CLIMATE_IDS.waterStress);
  await page.getByTestId('split-link').click();
  await expect(page.getByTestId('map-legend')).toHaveCount(2);
  await expect(page.getByTestId('map-legend').first()).toContainText('kilotonnes');
  await expect(page.getByTestId('map-legend').last()).toContainText('percent');
  await expectNoAxeViolations(page);

  await page.getByTestId('split-series-right').selectOption(CLIMATE_IDS.agrifood);
  await expect(page.getByTestId('split-blocked')).toContainText('The emissions scopes differ.');
  await expect(page.getByTestId('svg-map')).toHaveCount(0);
  await expectNoAxeViolations(page);

  await page.getByTestId('split-series-right').selectOption(CLIMATE_IDS.farmGateAr6);
  await expect(page.getByTestId('split-blocked')).toContainText('different global warming potential bases');
  await expect(page.getByTestId('svg-map')).toHaveCount(0);

  await page.goto(`./#/compare/m49:854?v=1&i=${CLIMATE_IDS.temperature}&p=met-2023&lite=1&i2=${CLIMATE_IDS.temperatureAlt}`);
  await expect(page.getByTestId('split-blocked')).toContainText('The temperature baselines differ.');
  await expect(page.getByTestId('svg-map')).toHaveCount(0);
  await expectNoAxeViolations(page);
});
