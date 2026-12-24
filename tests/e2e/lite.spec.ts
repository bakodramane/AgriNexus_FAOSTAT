// Low-bandwidth mode with the synthetic fixture release (M2-12; P-SH-16, R-GOAL-04). The fixture's
// series have one shard each, so holding older shards is checked on the real release
// (real-release.spec.ts) and in the unit tests. Runs on desktop and at 360 px.
import { expectNoAxeViolations } from './axe';
import { expect, inFilters, test } from './data';
import { openSettings } from './shell';

test('the switch turns the mode on, the map starts simple, and the link keeps the choice', async ({ page }) => {
  await page.goto('./#/agriculture?v=1');
  await openSettings(page);
  const toggle = page.getByTestId('lite-toggle');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/#\/agriculture\?v=1&lite=1$/);
  await expect(page.getByTestId('lite-note')).toContainText('maps start as the simple map');
  await page.reload();
  await expect(page.locator('.geo-frame')).toHaveAttribute('data-renderer', 'simple');
  await expect(page.getByTestId('svg-map').locator('path[data-feature]').first()).toBeVisible();
  // The fixture release carries the series' fixed-scale classes (M3-01), so the mode keeps the fixed
  // scale: it needs no older shard. Without them it colours by the shown period (unit tests).
  await inFilters(page, () => expect(page.getByRole('radio', { name: 'Same in every period' })).toBeChecked());
  await expectNoAxeViolations(page);
  await openSettings(page);
  await toggle.click();
  await expect(page).toHaveURL(/#\/agriculture\?v=1&lite=0$/);
  await expect(page.getByTestId('lite-note')).toHaveCount(0);
});

test('French wording of the mode', async ({ page }) => {
  await page.goto('./#/agriculture?v=1&lite=1&lang=fr');
  await openSettings(page);
  await expect(page.getByTestId('lite-toggle')).toHaveText('Mode économie de données');
  await expect(page.getByTestId('lite-note')).toContainText('les cartes s’ouvrent en carte simple');
  await expectNoAxeViolations(page);
});
