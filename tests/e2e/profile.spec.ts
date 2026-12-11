// Country profile with the synthetic fixture release (M2-11; R-PROF-01, R-PROF-02, P-PR-01). Runs on
// desktop and at 360 px (playwright.config.ts projects).
import { expectNoAxeViolations } from './axe';
import { expect, test } from './data';

test('one area across themes: each card with its own period, unit, status, and source, and no axe violations', async ({ page }) => {
  await page.goto('./#/profile/m49:854?v=1');
  await expect(page.getByTestId('profile-heading')).toHaveText('Burkina Faso');
  // Key crops: maize ranks; millet's latest value is not applicable, so it is not ranked.
  const crops = page.getByTestId('profile-section-crops');
  await expect(crops.getByTestId('card-faostat.qcl.56.5510').getByTestId('card-value')).toHaveText('1,100');
  await expect(crops.getByTestId('card-faostat.qcl.56.5510').getByTestId('card-period')).toHaveText('2024');
  await expect(crops.getByTestId('card-faostat.qcl.56.5510').getByTestId('card-flag')).toContainText('Estimated');
  await expect(crops.getByTestId('card-faostat.qcl.79.5510')).toHaveCount(0);
  // Food security: PoU's latest is a three-year average, shown with that period, censored as published.
  const fs = page.getByTestId('profile-section-foodSecurity');
  await expect(fs.getByTestId('card-faostat.fs.210041.6121').getByTestId('card-period')).toHaveText('2023–2025');
  await expect(fs.getByTestId('card-faostat.fs.210041.6121').getByTestId('card-value')).toHaveText('<2.5%');
  // Sections the release cannot fill say so; trade and climate say when they arrive.
  await expect(page.getByTestId('profile-section-diet').getByTestId('profile-section-status')).toHaveText('This release has no indicator for this section.');
  await expect(page.getByTestId('coming-trade')).toContainText('M3');
  await expect(page.getByTestId('coming-climate')).toContainText('M4');
  await expect(page.getByTestId('profile-coverage')).toContainText(/^Of the \d+ indicators on this profile, \d+ have a number for Burkina Faso/);
  await expect(page.getByTestId('synthetic-module-warning')).toBeVisible();
  await expectNoAxeViolations(page);
});

test('the area comes from the link and stays when moving between modules (R-PROF-01)', async ({ page }) => {
  await page.goto('./#/profile?v=1');
  await expect(page.getByTestId('profile-choose')).toBeVisible();
  await page.getByTestId('profile-area').selectOption({ label: "Côte d'Ivoire" });
  await expect(page).toHaveURL(/#\/profile\/m49:384\?v=1$/);
  await expect(page.getByTestId('profile-heading')).toHaveText("Côte d'Ivoire");
  // Opening a card's series keeps the area.
  await page.getByTestId('card-faostat.qcl.56.5510').getByRole('button', { name: 'Open in Agriculture' }).click();
  await expect(page).toHaveURL(/#\/agriculture\/m49:384\?v=1&i=faostat\.qcl\.56\.5510$/);
  await page.getByRole('link', { name: 'Country profile' }).click();
  await expect(page.getByTestId('profile-heading')).toHaveText("Côte d'Ivoire");
});

test('French profile, and an aggregate says its values are published aggregates', async ({ page }) => {
  await page.goto('./#/profile/fao:5000?v=1&lang=fr');
  await expect(page.getByTestId('profile-heading')).toHaveText('Monde');
  await expect(page.getByText('ses valeurs sont les agrégats publiés par la source')).toBeVisible();
  await expect(page.getByTestId('profile-coverage')).toContainText('Sur les');
  await expectNoAxeViolations(page);
});
