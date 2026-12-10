import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('shell renders with the bilingual disclaimer and no axe violations (WCAG 2.2 AA)', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1, name: 'AgriNexus' })).toBeVisible();
  await expect(page.getByTestId('disclaimer-en')).toContainText('Dramane Bako');
  await expect(page.getByTestId('disclaimer-fr')).toContainText('Dramane Bako');

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test('language switch shows French with no axe violations, and keyboard reaches it', async ({ page }) => {
  await page.goto('./');
  const toFrench = page.getByRole('button', { name: 'Français' });
  await toFrench.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('aucune publication de données');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(toFrench).toHaveAttribute('aria-pressed', 'true');

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});
