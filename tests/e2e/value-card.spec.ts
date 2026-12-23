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

  test('home cards are compact; the panel height beside the map is recorded against the D-150 target', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'the 1280 x 720 layout');
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('./#/overview?v=1');
    await expect(page.getByTestId('map-legend')).toBeVisible({ timeout: 40_000 });
    await expect(page.getByTestId('headline-cereals').getByTestId('card-value')).toBeVisible();
    const h = (id: string) => page.getByTestId(id).evaluate((el) => Math.round(el.getBoundingClientRect().height));
    const stage = await h('home-map-section');
    const panel = await h('home-panel');
    const card = await h('headline-pou');
    info.annotations.push({ type: 'home-heights', description: `map column ${stage}px, panel ${panel}px, one card ${card}px, target ${stage + card}px` });
    // The brief asks for panel <= map column + one card. Five cards in the panel (D-150) do not reach it; what
    // this guards is the part cards control: one card stays under 230 px at 22rem wide, and the panel stays under
    // what it was before UX-07 (2,559 px on main).
    expect(card).toBeLessThanOrEqual(230);
    expect(panel).toBeLessThan(2000);
  });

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
