import { readFileSync } from 'node:fs';
import { expectNoAxeViolations } from './axe';
import { expect, inFilters, test } from './data';
import { openSettings, openDownloads } from './shell';

test('temperature uses its reporting year, a zero-centred scale, and an absolute change', async ({ page }) => {
  await page.goto('./#/climate/m49:854?v=1&p=met-2023&lite=1');
  await expect(page.getByTestId('series-select')).toHaveValue('faostat.et.7020.7271');
  await expect(page.getByTestId('theme-select')).toHaveValue('climate.temperature');
  await expect(page.getByTestId('climate-baseline')).toContainText('1951–1980 (Synthetic fixture)');
  await expect(page.getByTestId('period-value')).toHaveText('2023 (Dec to Nov)');
  await expect(page.getByTestId('period-kind')).toHaveText('Period type: Meteorological year');
  // Both observations with a number are positive. Negative legend thresholds still straddle zero.
  await expect(page.getByTestId('map-legend')).toContainText('-');
  await expectNoAxeViolations(page);

  await inFilters(page, () => page.getByRole('radio', { name: 'Change between two periods' }).check());
  await expect(page.getByTestId('change-rule')).toContainText('degrees Celsius');
  await expect(page.getByTestId('change-table').getByRole('row', { name: /Burkina Faso/ })).toContainText('0.5');
  await openDownloads(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-change').click()]);
  const csv = readFileSync(await download.path(), 'utf8');
  expect(csv).toContain('baseline_id,baseline_period,baseline_provider,baseline_text,emissions_scope,gwp_basis,series_status');
  expect(csv).toContain(',0.5,°C,absolute,');
  expect(csv).toContain(',synthetic-1951-1980,1951-1980,Synthetic fixture,,,,stable');
  await openSettings(page);
  await page.getByTestId('lang-fr').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Climat et ressources' })).toBeVisible();
  await expect(page.getByTestId('climate-baseline')).toContainText('Période de référence');
  await expect(page.getByTestId('period-kind')).toContainText('Année météorologique');
});

test('the climate crop picker labels experimental series and carries area and period to Agriculture', async ({ page }) => {
  await page.goto('./#/climate/m49:854?v=1&i=faostat.qcl.56.5312&p=2024&lite=1');
  await expect(page.getByTestId('theme-select')).toHaveValue('climate.crops');
  await expect(page.getByTestId('series-select').locator('option:checked')).toContainText('(experimental)');
  await expect(page.getByTestId('climate-experimental')).toBeVisible();
  const links = page.getByTestId('climate-crop-links');
  await expect(links.getByRole('link', { name: 'View crop production in Agriculture' })).toHaveAttribute('href', /#\/agriculture\/m49:854\?.*p=2024.*i=faostat\.qcl\.56\.5510/);
  await links.getByRole('link', { name: 'View published crop yield in Agriculture' }).click();
  await expect(page.getByTestId('series-select')).toHaveValue('faostat.qcl.56.5412');
  await expect(page).toHaveURL(/#\/agriculture\/m49:854\?/);
  await expect(page.getByTestId('period-value')).toHaveText('2024');
});

test('climate presets open a bilingual comparison and explain the rainfall quarantine (M4-06)', async ({ page }) => {
  await page.goto('./#/climate/m49:854?v=1&lite=1');
  await page.getByText('Climate comparison presets', { exact: true }).click();
  const rainfall = page.getByTestId('climate-preset-yield-rainfall');
  await rainfall.locator('summary').click();
  await expect(rainfall).toContainText('inputs are quarantined');
  await expect(rainfall.getByRole('link')).toHaveCount(0);
  const preset = page.getByTestId('climate-preset-yield-temperature');
  await preset.locator('summary').click();
  await expect(preset).toContainText('What the comparison cannot tell you');
  await preset.getByRole('link').click();
  await expect(page).toHaveURL(/#\/compare\/m49:854\?.*preset=yield-temperature/);
  await expect(page.getByTestId('split-period-left')).toHaveValue('2023');
  await expect(page.getByTestId('split-period-right')).toHaveValue('met-2023');
  await page.getByRole('button', { name: 'Compare temperature and yield over time' }).click();
  const table = page.getByTestId('climate-yield-table');
  await expect(table.locator('[data-year="2023"]')).toContainText('1.25');
  await expect(table.locator('[data-year="2024"]')).toContainText('Missing');
  await expect(table.locator('[data-year="2022"]')).toHaveCount(0);
  await expect(page.getByText(/cannot establish whether temperature affected yield/)).toBeVisible();
  await expect(page.getByTestId('trend-chart')).toHaveCount(2);
  await expectNoAxeViolations(page);
  await page.reload();
  await expect(table).toBeVisible();
  await openSettings(page);
  await page.getByTestId('lang-fr').click();
  await expect(page.getByRole('heading', { name: 'Rendement et anomalie de température' })).toBeVisible();
  await expect(table.locator('[data-year="2023"]')).toContainText('1,25');
  await expectNoAxeViolations(page);
});

test('the climate production link keeps the selected crop, area, and period when opening paired trends', async ({ page }) => {
  await page.goto('./#/climate/m49:854?v=1&i=faostat.qcl.56.5312&p=2024&lite=1');
  await page.getByTestId('climate-crop-links').getByRole('link', { name: 'Compare temperature and yield over time' }).click();
  await expect(page).toHaveURL(/#\/compare\/m49:854\?v=1&p=2024&i=faostat.qcl.56.5412.*preset=yield-temperature/);
  await expect(page.getByLabel('Country or territory')).toHaveValue('m49:854');
  await expect(page.getByTestId('climate-yield-table')).toContainText('1,200');
});
