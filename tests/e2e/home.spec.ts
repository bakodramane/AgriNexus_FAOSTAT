// The map-first home (UX-06, D-150). On the synthetic fixture release, which has no cereal production
// series, the home shows its honest empty state and everything around it; the map itself is checked on a
// locally built real release (AGRINEXUS_E2E_RELEASE), where the series exists. Runs on desktop and at 360 px.
import { expectNoAxeViolations } from './axe';
import { expect, REAL_RELEASE_DIR, serveRealRelease, test } from './data';

for (const hash of ['./', './#/', './#/overview', './#/overview?v=1', './#/overview?v=1&lang=fr', './#/overview?v=1&lite=1', './#/overview?v=1&lang=fr&lite=0']) {
  test(`old link ${hash} opens the Overview home`, async ({ page }) => {
    await page.goto(hash);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByTestId('headlines')).toBeVisible();
    await expect(page.getByTestId('home-cards')).toBeVisible();
    await expect(page.getByTestId('api-section')).toBeVisible();
    await expect(page).toHaveURL(/#\/overview\?v=1/);
  });
}

test('without the series the home says so, shows no other series, and keeps the rest', async ({ page }) => {
  await page.goto('./#/overview?v=1');
  await expect(page.getByTestId('home-map-empty')).toHaveText(/does not include the cereal production series/);
  await expect(page.getByTestId('svg-map')).toHaveCount(0);
  await expect(page.getByTestId('map-legend')).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'World headlines' })).toBeVisible();
  const cards = page.getByTestId('home-cards').getByRole('listitem');
  await expect(cards).toHaveCount(4);
  await expect(page.getByTestId('api-section')).toBeVisible();
  await expect(page.getByTestId('disclaimer-en')).toBeVisible();
  await expect(page.getByTestId('disclaimer-fr')).toBeVisible();
});

test('the four cards are ordinary links that open their theme pages', async ({ page }) => {
  await page.goto('./#/overview?v=1');
  const link = page.getByRole('link', { name: 'Open Trade: imports, exports, and partners by commodity' });
  await expect(link).toHaveAttribute('href', '#/trade?v=1');
  await link.click();
  await expect(page).toHaveURL(/#\/trade\?v=1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trade');
});

for (const scheme of ['light', 'dark'] as const) {
  for (const lang of ['en', 'fr'] as const) {
    test(`axe on the home (${scheme}, ${lang})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(`./#/overview?v=1&lang=${lang}`);
      await expect(page.getByTestId('headlines')).toBeVisible();
      await expectNoAxeViolations(page);
    });
  }
}

test.describe('on a real release', () => {
  test.skip(!REAL_RELEASE_DIR, 'set AGRINEXUS_E2E_RELEASE to a built real release');
  test.beforeEach(async ({ page }) => serveRealRelease(page));

  test('the first screen is the cereal production map for the latest well covered period, with axe clean in both themes', async ({ page }) => {
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto('./#/overview?v=1');
      await expect(page.getByRole('heading', { level: 2, name: /^Cereal production, \d{4}$/ })).toBeVisible({ timeout: 40_000 });
      await expect(page.getByTestId('map-legend')).toBeVisible();
      await expect(page.getByTestId('home-coverage')).toContainText('a number for');
      await expect(page.getByTestId('headline-cereals').getByTestId('card-value')).toBeVisible();
      await expectNoAxeViolations(page);
    }
  });

  test('low-bandwidth mode draws the simple map and fetches no MapLibre code', async ({ page }) => {
    const requested: string[] = [];
    page.on('request', (r) => requested.push(new URL(r.url()).pathname));
    await page.goto('./#/overview?v=1&lite=1');
    await expect(page.getByTestId('svg-map').locator('path[data-feature]').first()).toBeVisible({ timeout: 40_000 });
    await expect(page.locator('.geo-frame')).toHaveAttribute('data-renderer', 'simple');
    expect(requested.filter((p) => /maplibre/i.test(p))).toEqual([]);
    // It loads the older shards of the series? Never: the home needs one period.
    expect(requested.filter((p) => /shards\/faostat\.qcl\.1717\.5510\//.test(p))).toHaveLength(1);
  });

  test('selecting an area writes the area into the link and the link opens in a new tab', async ({ page, context }) => {
    await page.goto('./#/overview?v=1&lite=1');
    const area = page.getByTestId('svg-map').locator('path[data-feature]').first();
    await expect(area).toBeVisible({ timeout: 40_000 });
    await area.dispatchEvent('click');
    await expect(page).toHaveURL(/#\/overview\/[^?]+\?v=1/);
    const url = page.url();
    const tab = await context.newPage();
    await serveRealRelease(tab);
    await tab.goto(url);
    await expect(tab.getByRole('heading', { level: 1 })).toHaveText('Overview');
    await expect(tab.getByTestId('home-area-value')).toBeVisible({ timeout: 40_000 });
  });
});
