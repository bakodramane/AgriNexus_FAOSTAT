import { readFileSync } from 'node:fs';
import { expectNoAxeViolations } from './axe';
import { expect, test } from './data';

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

  await page.getByRole('radio', { name: 'Change between two periods' }).check();
  await expect(page.getByTestId('change-rule')).toContainText('degrees Celsius');
  await expect(page.getByTestId('change-table').getByRole('row', { name: /Burkina Faso/ })).toContainText('0.5');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-change').click()]);
  const csv = readFileSync(await download.path(), 'utf8');
  expect(csv).toContain('baseline_id,baseline_period,baseline_provider,baseline_text,emissions_scope,gwp_basis,series_status');
  expect(csv).toContain(',0.5,°C,absolute,');
  expect(csv).toContain(',synthetic-1951-1980,1951-1980,Synthetic fixture,,,,stable');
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
