import { expectNoAxeViolations } from './axe';
import { expect, test } from './data';

const MAIZE = 'faostat.qcl.56.5510';
const AREA = 'faostat.qcl.56.5312';
const TEMPERATURE = 'faostat.et.7020.7271';

test('split maps link and unlink the camera, period, and keyboard selection (P-SH-06)', async ({ page }) => {
  await page.goto(`./#/compare?v=1&i=${MAIZE}&p=2023&lite=1`);
  await page.getByRole('button', { name: 'Compare on split maps' }).click();
  const left = page.getByRole('region', { name: 'Left map', exact: true });
  const right = page.getByRole('region', { name: 'Right map', exact: true });
  const leftMap = left.getByTestId('svg-map');
  const rightMap = right.getByTestId('svg-map');
  await expect(leftMap).toBeVisible();
  await expect(rightMap).toBeVisible();
  await expect(page.getByTestId('map-legend')).toHaveCount(1);
  await expect(page.getByTestId('map-legend')).toContainText('Shared legend (tonnes)');

  await right.getByTestId('split-period-right').selectOption('2024');
  await expect(left.getByTestId('split-period-left')).toHaveValue('2024');
  const keyboard = left.getByTestId('map-keyboard');
  await keyboard.press('PageDown');
  await keyboard.press('Enter');
  await expect(left.getByTestId('split-selected')).toBeVisible();
  await expect(right.getByTestId('split-selected')).toHaveText(await left.getByTestId('split-selected').innerText());
  await keyboard.press('=');
  await expect(page).toHaveURL(/cam=0,0,1/);
  const linkedViewBox = await leftMap.getAttribute('viewBox');
  if (!linkedViewBox) throw new Error('The left map has no viewBox');
  await expect(rightMap).toHaveAttribute('viewBox', linkedViewBox);

  await page.getByTestId('split-link').click();
  await right.getByTestId('split-period-right').selectOption('2023');
  await right.getByRole('button', { name: 'Clear the selected area' }).click();
  await right.getByTestId('map-keyboard').press('=');
  await expect(page).toHaveURL(/p2=2023.*cam2=0,0,2/);
  await expect(left.getByTestId('split-selected')).toBeVisible();
  await expect(right.getByTestId('split-selected')).toHaveCount(0);
  await expect(left.getByTestId('split-period-left')).toHaveValue('2024');
  await expect(rightMap).not.toHaveAttribute('viewBox', linkedViewBox);

  await page.reload();
  await expect(right.getByTestId('split-period-right')).toHaveValue('2023');
  await expect(right.getByTestId('split-selected')).toHaveCount(0);
  await expect(rightMap).not.toHaveAttribute('viewBox', linkedViewBox);
  await page.getByTestId('split-link').click();
  await expect(right.getByTestId('split-period-right')).toHaveValue('2024');
  await expect(right.getByTestId('split-selected')).toHaveText(await left.getByTestId('split-selected').innerText());
  await expect(rightMap).toHaveAttribute('viewBox', linkedViewBox);
  await expect(page).not.toHaveURL(/link=0|cam2=/);

  await left.getByText('Show values for the Left map').click();
  await right.getByText('Show values for the Right map').click();
  await expect(left.getByTestId('values-table')).toContainText('Imputed');
  await expect(right.getByTestId('values-table')).toContainText('Imputed');
  await expectNoAxeViolations(page);
});

test('split maps give different units independent legends and keep calendars distinct', async ({ page }) => {
  await page.goto(`./#/compare?v=1&i=${MAIZE}&lite=1&i2=${AREA}&lang=fr`);
  await expect(page.getByTestId('map-legend')).toHaveCount(2);
  await expect(page.getByTestId('map-legend').first()).toContainText('tonnes');
  await expect(page.getByTestId('map-legend').last()).toContainText('hectares');
  await page.getByTestId('split-series-right').selectOption(TEMPERATURE);
  await expect(page.getByText('Ces indicateurs n’ont aucune période de référence en commun.', { exact: false })).toBeVisible();
  await expect(page.getByTestId('svg-map')).toHaveCount(0);
  await page.getByRole('button', { name: 'Dissocier les cartes' }).click();
  await expect(page.getByTestId('split-period-left')).toHaveValue('2024');
  await expect(page.getByTestId('split-period-right')).toHaveValue('met-2023');
  await expect(page.getByTestId('map-legend')).toHaveCount(2);
  await expectNoAxeViolations(page);
});

test('interactive cameras follow the active pane and keep the same view when switching to SVG', async ({ page }) => {
  await page.goto(`./#/compare?v=1&i=${MAIZE}&i2=${MAIZE}`);
  const left = page.getByRole('region', { name: 'Left map', exact: true });
  const right = page.getByRole('region', { name: 'Right map', exact: true });
  await expect(left.getByRole('application')).toBeVisible();
  test.skip(!(await left.getByTestId('map-interactive').isVisible()), 'requires WebGL for the interactive renderer');
  await expect(left.getByTestId('gl-map')).toHaveAttribute('data-ready', 'true');
  await expect(right.getByTestId('gl-map')).toHaveAttribute('data-ready', 'true');
  await left.getByRole('application').press('=');
  await expect(page).toHaveURL(/cam=[^&]*,1&/);
  await expect(right.getByRole('application')).toHaveAttribute('data-zoom', '1.00');
  await page.getByTestId('split-link').click();
  await right.getByRole('application').press('=');
  await expect(right.getByRole('application')).toHaveAttribute('data-zoom', '2.00');
  await expect(left.getByRole('application')).toHaveAttribute('data-zoom', '1.00');
  await page.getByTestId('split-link').click();
  await expect(right.getByRole('application')).toHaveAttribute('data-zoom', '1.00');
  await left.getByTestId('map-simple').click();
  await left.getByTestId('map-keyboard').press('=');
  await expect(right.getByRole('application')).toHaveAttribute('data-zoom', '2.00');
  await expectNoAxeViolations(page);
});
