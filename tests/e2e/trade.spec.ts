// The Trade & Markets module, national totals (M3-06; R-MOD-01, R-STAT-02; P-TR-01, P-TR-08, P-TR-10,
// P-TR-11): TCL imports and exports with a flow and measure choice, the derived balance and unit value, the
// nominal-dollar note, and compound annual growth with its missing years, from the synthetic fixture
// release. Runs on desktop and at 360 px (playwright.config.ts projects).
//
// Synthetic wheat rows (fixtures/faostat/TCL): import quantity Burkina Faso 1,200 t (2023) and 1,500 t
// (2024), Côte d'Ivoire 900 t (2024); import value Burkina Faso 400 and 520 (1000 USD); export quantity
// Burkina Faso 10 t and Côte d'Ivoire 1,000 t (2024). So the quantity balance is -1,490 and 100, and the unit
// value of Burkina Faso's imports is 333.33 and 346.67 USD/t.
import { expect, test } from './data';
import { expectNoAxeViolations } from './axe';

test('imports by default, the flow and measure choices, and the reporter’s own totals, with no axe violations', async ({ page }) => {
  await page.goto('./#/trade?v=1');
  await expect(page.getByTestId('trade')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Import quantity, wheat, 2024' })).toBeVisible();
  await expect(page.getByTestId('trade-flow-import')).toBeChecked();
  await expect(page.getByTestId('trade-measure-quantity')).toBeChecked();
  await expect(page.getByTestId('trade-reported')).toContainText('never replaced by a sum of partners');
  await expect(page.getByTestId('trade-nominal')).toHaveCount(0);
  await expect(page.getByTestId('values-table').getByRole('row', { name: /Burkina Faso/ })).toContainText('1,500');
  await expectNoAxeViolations(page);

  // Value: the same commodity and flow; dollars are said to be nominal.
  await page.getByTestId('trade-measure-value').check();
  await expect(page).toHaveURL(/i=faostat\.tcl\.15\.5622/);
  await expect(page.getByTestId('trade-nominal')).toContainText('current US dollars (nominal)');
  await expect(page.getByTestId('values-table').getByRole('row', { name: /Burkina Faso/ })).toContainText('520');
  // The synthetic release has no value balance for wheat: the choice says so rather than showing nothing.
  await expect(page.getByTestId('trade-flow-balance')).toBeDisabled();
  await expect(page.getByTestId('trade-choices')).toContainText('not in this release for this commodity');
});

test('the derived balance: both signs, a diverging legend, and its method', async ({ page }) => {
  await page.goto('./#/trade?v=1&i=faostat.tcl.15.5610');
  await page.getByTestId('trade-flow-balance').check();
  await expect(page).toHaveURL(/i=derived\.trade_balance\.tcl\.15\.quantity/);
  await expect(page.getByTestId('trade-measure-unit_value')).toBeDisabled();
  await expect(page.getByTestId('series-provenance')).toContainText('Derived by AgriNexus');
  await expect(page.getByTestId('series-provenance')).toContainText('exports minus imports');
  const table = page.getByTestId('values-table');
  await expect(table.getByRole('row', { name: /Burkina Faso/ })).toContainText('-1,490');
  await expect(table.getByRole('row', { name: /Côte/ })).toContainText('100');
  await expect(page.getByTestId('legend-notes')).toContainText('Values lie on both sides of zero');
  await expectNoAxeViolations(page);
});

test('unit value, and compound annual growth with its missing years in the trend', async ({ page }) => {
  await page.goto('./#/trade?v=1&i=faostat.tcl.15.5610');
  await page.getByTestId('trade-measure-unit_value').check();
  await expect(page).toHaveURL(/i=derived\.unit_value\.tcl\.15\.import/);
  await expect(page.getByTestId('trade-nominal')).toBeVisible();
  await expect(page.getByTestId('values-table').getByRole('row', { name: /Burkina Faso/ })).toContainText('347');

  await page.getByTestId('trade-measure-quantity').check();
  await page.getByRole('button', { name: 'Show the trend for Burkina Faso' }).click();
  // 1,200 t (2023) to 1,500 t (2024): 25 % a year, no year missing in between.
  await expect(page.getByTestId('trend-growth')).toHaveText('Compound annual growth from 2023 to 2024: 25.0% a year. Every year in between has a value.');
  await expectNoAxeViolations(page);
});
