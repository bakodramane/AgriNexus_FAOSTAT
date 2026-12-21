// The Food Security module (M2-07, M2-08; R-STAT-01, R-STAT-05, R-DATA-10, P-SH-04, P-FS-10, P-FS-12):
// three-year averages, a value below a reporting threshold, confidence-interval bounds, coverage, and
// acute food insecurity as status only, from the synthetic fixture release. Runs on desktop and at 360 px (playwright.config.ts projects).
import type { Page } from '@playwright/test';
import { expect, test } from './data';
import { expectNoAxeViolations } from './axe';

const POU = 'faostat.fs.210041.6121'; // synthetic: Burkina Faso 12.5 (2022–2024) and <2.5 (2023–2025)
const FIES = 'faostat.fs.210401.6121'; // synthetic: Côte d'Ivoire 0.9 with bounds <0.5 to 1.4

async function simpleMap(page: Page) {
  const simple = page.getByTestId('map-simple');
  if (await simple.isVisible()) await simple.click();
  const map = page.getByTestId('svg-map');
  await expect(map).toBeVisible();
  return map;
}

test('a three-year series: periods, a censored value, and the legend notes, with no axe violations', async ({ page }) => {
  await page.goto(`./#/food-security?v=1&i=${POU}`);
  await expect(page.getByRole('heading', { level: 2, name: 'Prevalence of undernourishment, 2023–2025 (3-year average)' })).toBeVisible();
  await expect(page.getByTestId('theme-select')).toHaveValue('food_security.undernourishment');
  await expect(page.getByTestId('period-kind')).toHaveText('Period type: 3-year average');
  await expect(page.getByTestId('measures-note')).toContainText('never combined');
  await expect(page.getByTestId('coverage')).toContainText(/^Coverage: a number for \d+ of the \d+ countries and territories this indicator covers\./);
  await expect(page.getByTestId('coverage')).toContainText('Below a reporting threshold: 1.');
  await expect(page.getByTestId('bounds-note')).toHaveCount(0);
  const map = await simpleMap(page);
  // <2.5 has no number: hatched, never coloured as zero.
  expect(await map.locator('[data-feature="ne:BFA"]').getAttribute('fill')).toMatch(/^url\(#agrinexus-hatch-reported/);
  const notes = page.getByTestId('legend-notes');
  await expect(notes).toContainText('Areas with a value published below a threshold, such as <2.5: 1.');
  await expect(notes).toContainText('Each value is a 3-year average (2023–2025), not a single year.');
  const row = page.getByTestId('values-table').getByRole('row', { name: /Burkina Faso/ });
  await expect(row).toContainText('2023–2025 (3-year average)');
  await expect(row).toContainText('<2.5');
  await expect(row).toContainText('Below a reporting threshold');
  await expect(page.getByTestId('values-table').getByRole('row', { name: /Côte d’Ivoire|Côte d'Ivoire/ })).toContainText('Missing');
  await expectNoAxeViolations(page);

  // The slider goes back to the window with a number, and the link keeps the window's own id.
  const slider = page.getByTestId('period-slider');
  await slider.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(/p=2022-2024/);
  await expect(page.getByTestId('values-table').getByRole('row', { name: /Burkina Faso/ })).toContainText('12.5');
  expect(await map.locator('[data-feature="ne:BFA"]').getAttribute('fill')).toMatch(/^#[0-9a-f]{6}$/);
});

test('bounds: the table names their type and keeps a censored bound; the trend says what the band is', async ({ page }) => {
  await page.goto(`./#/food-security?v=1&i=${FIES}`);
  const table = page.getByTestId('values-table');
  await expect(table.getByRole('columnheader', { name: 'Bounds (confidence interval)' })).toBeVisible();
  const civ = table.getByRole('row', { name: /Côte/ });
  await expect(civ).toContainText('0.9');
  await expect(civ).toContainText('<0.5 to 1.4');
  await expect(table.getByRole('row', { name: /Burkina Faso/ })).toContainText('Suppressed');
  await expect(page.getByTestId('bounds-note')).toHaveText(
    'Bounds: a confidence interval, the sampling range of a survey-based estimate, as published. The publisher does not state the level in this release, so none is assumed.',
  );
  await expectNoAxeViolations(page);
  await page.getByRole('button', { name: /Show the trend for Côte/ }).click();
  await expect(page.getByTestId('trend-band-note')).toHaveText(
    'The shaded band is the confidence interval; values without both bounds as numbers have no band.',
  );
  await page.getByText('Values as a table').click();
  await expect(page.getByTestId('trend-table').getByRole('row').nth(1)).toContainText('<0.5 to 1.4');
  await expectNoAxeViolations(page);
});

test('French: period types, bounds, and notes', async ({ page }) => {
  await page.goto(`./#/food-security?v=1&lang=fr&i=${FIES}`);
  await expect(page.getByTestId('values-table').getByRole('columnheader', { name: 'Bornes (intervalle de confiance)' })).toBeVisible();
  await expect(page.getByTestId('values-table').getByRole('row', { name: /Côte/ })).toContainText('< 0,5 à 1,4');
  await expect(page.getByTestId('period-kind')).toHaveText('Type de période : Moyenne sur 3 ans');
  await expectNoAxeViolations(page);
});

test('acute food insecurity: status, phases, and official links only, never inferred', async ({ page }) => {
  await page.goto(`./#/food-security?v=1&i=${POU}`);
  const acute = page.getByTestId('acute');
  await expect(acute.getByRole('heading', { level: 2, name: 'Acute food insecurity (IPC and Cadre Harmonisé)' })).toBeVisible();
  await expect(page.getByTestId('acute-status')).toContainText('No phase is shown, and none is ever inferred');
  await expect(page.getByTestId('acute-phases').getByRole('listitem')).toHaveCount(5);
  await expect(page.getByTestId('acute-links').getByRole('link')).toHaveCount(2);
  await expect(acute).not.toContainText('Burkina');
  await expectNoAxeViolations(page);
});

test('SDG 2 tracker: refuses a baseline the release does not carry, makes no claims, and has no axe violations (P-FS-07)', async ({ page }) => {
  await page.goto(`./#/food-security?v=1&i=${POU}`);
  const tracker = page.getByTestId('sdg-tracker');
  await expect(tracker.getByRole('heading', { level: 2, name: 'SDG 2 tracker: change since the baseline' })).toBeVisible();
  await expect(page.getByTestId('sdg-no-claims')).toContainText('does not say whether a target is met');
  // The synthetic PoU has 2023-2025 only: the World row has no 2014-2016 to start from, so no change.
  const pou = page.getByTestId('sdg-i211');
  await expect(pou.getByTestId('sdg-change')).toHaveText(['']);
  await expect(pou.getByTestId('sdg-reason')).toContainText('no 2014-2016 period');
  // The other four are not in the fixture release. SDG 2.2.1 and 2.2.2 come from the UNICEF feed, which the
  // FAOSTAT-only edition leaves out, so they carry the held-back reason (D-142).
  for (const key of ['i212', 'i223']) {
    await expect(page.getByTestId(`sdg-${key}`).getByTestId('sdg-status')).toHaveText('This indicator is not in this release.');
  }
  for (const key of ['i221', 'i222']) {
    await expect(page.getByTestId(`sdg-${key}`).getByTestId('sdg-status')).toContainText('Not in this release. This indicator comes from the UNICEF, WHO, and World Bank child malnutrition estimates');
  }
  await expectNoAxeViolations(page);
});
