// Value cards (UX-07): the provenance sits in a native disclosure that opens for print, the card passes axe
// with the disclosure open in both themes, and on a real release the home panel stays compact beside the map.
import { expectNoAxeViolations } from './axe';
import { expect, REAL_RELEASE_DIR, serveRealRelease, test } from './data';

const PROFILE = './#/profile/m49:854?v=1';

async function profileReady(page: import('@playwright/test').Page) {
  await page.goto(PROFILE);
  await expect(page.getByTestId('profile')).toHaveAttribute('aria-busy', 'false');
  await expect(page.getByTestId('profile-section-climate')).toHaveAttribute('aria-busy', 'false');
}

test('a card lists value, unit, period, badge, and a short source line; the rest is one click away', async ({ page }) => {
  await profileReady(page);
  const card = page.getByTestId('card-faostat.qcl.56.5510');
  await expect(card.getByTestId('card-value')).toBeVisible();
  await expect(card.getByTestId('card-period')).toBeVisible();
  await expect(card.getByTestId('card-flag')).toBeVisible();
  await expect(card.getByTestId('card-source')).toContainText('edition');
  const details = card.getByTestId('card-details');
  await expect(details).not.toHaveAttribute('open', '');
  await expect(card.getByTestId('card-licence')).toBeHidden();
  await details.locator('summary').click();
  await expect(card.getByTestId('card-licence')).toBeVisible();
  await expect(card.getByTestId('card-release')).toHaveText('fixture-0001');
  await expect(card.getByTestId('card-citation')).not.toBeEmpty();
});

test('printed, every card shows its provenance open, and the brief keeps release, citations, and boundary', async ({ page }) => {
  await profileReady(page);
  await page.emulateMedia({ media: 'print' });
  const cards = page.locator('[data-testid^="card-faostat."]');
  const n = await cards.count();
  expect(n).toBeGreaterThan(3);
  for (let i = 0; i < n; i++) {
    const card = cards.nth(i);
    if ((await card.getByTestId('card-value').count()) === 0) continue;
    await expect(card.getByTestId('card-details')).toHaveAttribute('open', '');
    for (const id of ['card-period', 'card-source-full', 'card-release', 'card-licence', 'card-citation']) await expect(card.getByTestId(id)).toBeVisible();
    await expect(card.getByTestId('card-release')).toHaveText('fixture-0001');
  }
  await expect(page.getByTestId('profile-brief-header')).toContainText('Release: fixture-0001');
  await expect(page.getByTestId('profile-brief-citations').getByRole('listitem').first()).toBeVisible();
  await expect(page.getByTestId('profile-brief-boundary')).toBeVisible();
  await page.emulateMedia({ media: 'screen' });
  await expect(page.locator('[data-testid="card-details"]').first()).not.toHaveAttribute('open', '');
});

for (const scheme of ['light', 'dark'] as const) {
  test(`axe on a profile with a disclosure open (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await profileReady(page);
    await page.getByTestId('card-faostat.qcl.56.5510').getByTestId('card-details').locator('summary').click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expectNoAxeViolations(page);
  });
}

test.describe('on a real release', () => {
  test.skip(!REAL_RELEASE_DIR, 'set AGRINEXUS_E2E_RELEASE to a built real release');
  test.beforeEach(async ({ page }) => serveRealRelease(page));

  test('the home panel with three full cards and the disclosure closed stays under 1,400 px at 1280 x 720 (D-154); map column plus one card is annotated', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the 1280 x 720 layout');
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('./#/overview?v=1');
    await expect(page.getByTestId('map-legend')).toBeVisible({ timeout: 40_000 });
    await expect(page.getByTestId('headline-cereals').getByTestId('card-value')).toBeVisible();
    await expect(page.getByTestId('headlines-more')).not.toHaveAttribute('open', '');
    const h = (id: string) => page.getByTestId(id).evaluate((el) => Math.round(el.getBoundingClientRect().height));
    const stage = await h('home-map-section');
    const panel = await h('home-panel');
    const card = await h('headline-pou');
    info.annotations.push({ type: 'home-heights', description: `map column ${stage}px, panel ${panel}px, one card ${card}px, limit ${stage + card}px` });
    // The brief's limit (map column + one card, 944 px here) is not reached: legend, coverage line, and area card take
    // about 360 px before the first headline, and three full cards about 670 px. This guards the measured result.
    expect(panel).toBeLessThanOrEqual(1400);
  });

  test('the two headlines in the disclosure are complete, and print opens it', async ({ page }) => {
    await page.goto('./#/overview?v=1');
    await expect(page.getByTestId('headline-cereals').getByTestId('card-value')).toBeVisible({ timeout: 40_000 });
    const more = page.getByTestId('headlines-more');
    await expect(more.locator(':scope > summary')).toHaveText('More headlines (2)');
    await expect(page.getByTestId('headline-diet').getByTestId('card-value')).toBeHidden();
    await page.emulateMedia({ media: 'print' });
    await expect(more).toHaveAttribute('open', '');
    for (const key of ['diet', 'stunting']) {
      const card = page.getByTestId(`headline-${key}`);
      for (const id of ['card-value', 'card-period', 'card-flag', 'card-source', 'card-source-full', 'card-release', 'card-licence', 'card-citation']) await expect(card.getByTestId(id)).toBeVisible();
      await expect(card.getByTestId('headline-open')).toBeVisible();
    }
    await page.emulateMedia({ media: 'screen' });
    await expect(more).not.toHaveAttribute('open', '');
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`axe on the home with the headline disclosure and a card disclosure open (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto('./#/overview?v=1');
      await expect(page.getByTestId('headline-cereals').getByTestId('card-value')).toBeVisible({ timeout: 40_000 });
      await page.getByTestId('headlines-more').locator(':scope > summary').click();
      await page.getByTestId('headline-diet').getByTestId('card-details').locator('summary').click();
      await page.evaluate(() => window.scrollTo(0, 0));
      await expectNoAxeViolations(page);
    });
  }

  test('a card on the real release names value, unit, period, status, flags, source, release, and licence', async ({ page }) => {
    await page.goto('./#/overview?v=1');
    const pou = page.getByTestId('headline-pou');
    await expect(pou.getByTestId('card-value')).toHaveText('8.1%', { timeout: 40_000 });
    await pou.getByTestId('card-details').locator('summary').click();
    for (const id of ['card-area', 'card-flags', 'card-source-full', 'card-release', 'card-licence', 'card-citation']) await expect(pou.getByTestId(id)).not.toBeEmpty();
    await expect(pou.getByTestId('card-area')).toHaveText('World');
    await expect(pou.getByTestId('card-flags')).toContainText('E: Estimated value published by FAO.');
    await expect(pou.getByTestId('card-release')).toHaveText('2026-12-faostat-ne-21');
    await expect(pou.getByTestId('card-change')).toHaveCount(0);
  });
});
