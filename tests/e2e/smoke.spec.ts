import { expectNoAxeViolations } from './axe';
import { expect, test } from './data';
import { openNav, openSettings } from './shell';

test('shell renders with the bilingual disclaimer and no axe violations (WCAG 2.2 AA)', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible();
  await expect(page.getByTestId('disclaimer-en')).toContainText('Dramane Bako');
  await expect(page.getByTestId('disclaimer-fr')).toContainText('Dramane Bako');
  await expect(page).toHaveURL(/#\/overview\?v=1$/);
  await expectNoAxeViolations(page);
});

test('language switch shows French with no axe violations, and keyboard reaches it', async ({ page }) => {
  await page.goto('./');
  await openSettings(page);
  const toFrench = page.getByRole('button', { name: 'Français' });
  await toFrench.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 2, name: 'Publication de données' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(toFrench).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/lang=fr/);
  await expectNoAxeViolations(page);
});

test('deep links survive a refresh, and back and forward move between modules (R-ARCH-04, R-UX-04)', async ({ page }) => {
  await page.goto('./#/trade/m49:854?v=1&lang=fr&p=2023');
  await expect(page.getByRole('heading', { level: 1, name: 'Commerce' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Commerce' })).toBeVisible();
  await expect(page).toHaveURL(/#\/trade\/m49:854\?v=1&lang=fr&p=2023$/);

  await openNav(page);
  await page.getByRole('link', { name: 'Climat et ressources' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Climat et ressources' })).toBeFocused();
  await expect(page).toHaveURL(/#\/climate\/m49:854\?v=1&lang=fr&p=2023$/);

  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Commerce' })).toBeVisible();
  await page.goForward();
  await expect(page.getByRole('heading', { level: 1, name: 'Climat et ressources' })).toBeVisible();
});

test('a malformed link is cleaned, explained, and accessible (R-UX-04)', async ({ page }) => {
  await page.goto('./#/compare?v=1&cmp=m49:1&i=<script>alert(1)</script>&token=secret');
  const notice = page.getByRole('alert');
  await expect(notice).toContainText('have been ignored');
  await expect(notice).not.toContainText('secret');
  await expect(page).toHaveURL(/#\/compare\?v=1$/);
  await expectNoAxeViolations(page);
  await notice.getByRole('button', { name: 'Dismiss' }).click();
  await expect(notice).toBeHidden();
});

test('the FAOSTAT API section on the Overview is accessible in English and French, with the disclaimer in the footer', async ({ page }) => {
  await page.goto('./');
  const section = page.getByTestId('api-section');
  await expect(section.getByRole('heading', { level: 2, name: 'Get the data yourself: the FAOSTAT API' })).toBeVisible();
  await expect(section.getByRole('link', { name: 'FAOSTAT API Developer Portal (fao.org)' })).toHaveAttribute('href', 'https://www.fao.org/faostat/en/#developer-portal');
  // The section does not repeat the disclaimer (UX-11); the persistent footer carries it, in both languages, on this page.
  await expect(section.getByTestId('api-disclaimer')).toHaveCount(0);
  await expect(page.getByTestId('disclaimer-en')).toContainText('independent open-source project');
  await expect(page.getByTestId('disclaimer-fr')).toBeVisible();
  await expect(section.getByTestId('api-example-data')).toContainText('<YOUR_ACCESS_TOKEN>');
  await expectNoAxeViolations(page);
  await openSettings(page);
  await page.getByRole('button', { name: 'Français' }).click();
  const fr = page.getByTestId('api-section');
  await expect(fr.getByRole('heading', { level: 2, name: /Accéder vous-même aux données/ })).toBeVisible();
  await expect(fr.getByTestId('api-portal-link')).toHaveAttribute('href', 'https://www.fao.org/faostat/fr/#developer-portal');
  await expectNoAxeViolations(page);
});
