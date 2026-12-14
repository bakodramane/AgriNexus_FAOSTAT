// Build with FAOSTAT hub e2e and axe checks (M5-08; R-MOD-01, R-FAO-03, R-FAO-06,
// R-BRAND-01 to R-BRAND-07, P-BU-01, D-130): all sections, copy buttons, keyboard navigation,
// bidirectional links with Catalogue and Example Gallery, EN/FR, desktop and 360 px.
import { expectNoAxeViolations } from './axe';
import { expect, test } from './data';

test('Build with FAOSTAT hub renders all sections, verified links, copy buttons, and keyboard nav in EN and FR with axe (M5-08)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.goto('./#/build?v=1');
  const mod = page.getByTestId('build-module');
  await expect(mod).toBeVisible({ timeout: 20_000 });

  // Every required section is rendered.
  await expect(page.getByTestId('build-brand-banner')).toBeVisible();
  await expect(page.getByTestId('build-section-bulk')).toBeVisible();
  await expect(page.getByTestId('build-section-api')).toBeVisible();
  await expect(page.getByTestId('build-section-recipes')).toBeVisible();
  await expect(page.getByTestId('build-section-capacity')).toBeVisible();
  await expect(page.getByTestId('build-international-vs-national')).toBeVisible();

  // Official FAOSTAT portal and official API developer-portal documentation links point to www.fao.org.
  await expect(page.getByTestId('build-official-portal')).toHaveAttribute('href', 'https://www.fao.org/faostat/en/');
  await expect(page.getByTestId('build-api-doc-link')).toHaveAttribute(
    'href',
    /^https:\/\/www\.fao\.org\/statistics\//,
  );
  await expect(page.getByTestId('build-api-login-note')).toContainText('sign-in');

  // All three recipes are listed with their CI status badges.
  for (const id of ['python', 'r', 'typescript']) {
    await expect(page.getByTestId(`build-recipe-${id}`)).toBeVisible();
    await expect(page.getByTestId(`build-recipe-status-${id}`)).toHaveText('Tested in CI (fixtures)');
  }

  // Copy buttons update label and live status region, including via keyboard Enter.
  const copyPython = page.getByTestId('build-copy-recipe-python-ci');
  await copyPython.focus();
  await page.keyboard.press('Enter');
  await expect(copyPython).toHaveText('Copied');
  await expect(page.getByTestId('build-copy-status')).toContainText('recipe-python-ci');

  const copyTemplate = page.getByTestId('build-copy-template-series-register');
  await copyTemplate.click();
  await expect(copyTemplate).toHaveText('Copied');

  await expectNoAxeViolations(page);

  // Keyboard activation of recipe -> matching Example Gallery link opens the gallery pinned to fixture-0001.
  const galleryLink = page.getByTestId('build-recipe-gallery-python');
  await galleryLink.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('gallery-module')).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => window.location.hash)).toContain('r=fixture-0001');

  // Cross-link from Example Gallery back to Build with FAOSTAT.
  await page.getByTestId('gallery-open-build').click();
  await expect(page.getByTestId('build-module')).toBeVisible();

  // Cross-link from Catalogue series detail to Build with FAOSTAT.
  await page.goto('./#/catalogue/faostat.qcl.56.5412?v=1');
  await expect(page.getByTestId('detail-open-build')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('detail-open-build').click();
  await expect(page.getByTestId('build-module')).toBeVisible();

  // French rendering with official French portal link, French status badges, and axe compliance.
  await page.goto('./#/build?v=1&lang=fr');
  await expect(page.getByTestId('build-module')).toBeVisible();
  await expect(page.getByTestId('build-official-portal')).toHaveAttribute('href', 'https://www.fao.org/faostat/fr/');
  await expect(page.getByTestId('build-recipe-status-python')).toHaveText('Testé en CI (fixtures)');
  await expect(page.getByTestId('build-api-login-note')).toContainText('connexion');
  await page.getByTestId('build-copy-recipe-typescript-ci').click();
  await expect(page.getByTestId('build-copy-recipe-typescript-ci')).toHaveText('Copié');
  await expectNoAxeViolations(page);

  expect(errors).toEqual([]);
});

test('Build with FAOSTAT hub passes axe and fits at 360 px mobile viewport in EN and FR (M5-08)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });

  for (const url of ['./#/build?v=1', './#/build?v=1&lang=fr']) {
    await page.goto(url);
    await expect(page.getByTestId('build-module')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('build-recipe-python')).toBeVisible();
    await expect(page.getByTestId('build-recipe-r')).toBeVisible();
    await expect(page.getByTestId('build-recipe-typescript')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(2);
    await expectNoAxeViolations(page);
  }
});
