// Every visible <summary> is a target of at least 24 px (WCAG 2.2 2.5.8, UX-10b), on the home, Agriculture, split maps, and
// the profile, at 1280 and 360 px. Disclosures nested in a closed <details> have no box and are not measured; the
// ones that open with the page are measured after the first is opened too.
import type { Page } from '@playwright/test';
import { expect, REAL_RELEASE_DIR, serveRealRelease, test } from './data';

const MIN = 24;
const AGRIFOOD = 'faostat.gt.6518.723113.source-3050';
const FARM_GATE = 'faostat.gt.6996.723113.source-3050';

async function undersized(page: Page): Promise<string[]> {
  await page.evaluate(() => window.scrollTo(0, 0));
  return page.evaluate((min) => {
    const out: string[] = [];
    for (const el of document.querySelectorAll('summary')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.height < min || r.width < min)
        out.push(`${(el.textContent ?? '').trim().slice(0, 40)} ${Math.round(r.width)}×${Math.round(r.height * 10) / 10} (${el.parentElement?.className || el.parentElement?.tagName})`);
    }
    return out;
  }, MIN);
}

async function openAll(page: Page) {
  // Open each top-level disclosure so the summaries nested in them are in the page too.
  for (let pass = 0; pass < 3; pass += 1) {
    const closed = page.locator('details:not([open]) > summary:visible');
    const n = await closed.count();
    if (n === 0) return;
    for (let i = n - 1; i >= 0; i -= 1)
      await closed
        .nth(i)
        .click({ force: true })
        .catch(() => undefined);
  }
}

const pages = (real: boolean): Array<[string, string, string]> => [
  ['home', './#/?v=1', real ? 'headline-pou' : 'overview'],
  ['agriculture', './#/agriculture/m49:854?v=1', 'agriculture'],
  ['split maps', `./#/compare/m49:076?v=1&i=${AGRIFOOD}&p=2022&lite=1&i2=${AGRIFOOD}`, 'split-maps'],
  ['profile', './#/profile/m49:854?v=1', 'profile'],
];

for (const width of [1280, 360] as const) {
  test(`every visible summary is at least ${MIN} px at ${width} px (fixture)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const [name, url] of pages(false)) {
      await page.goto(url);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(500);
      expect(await page.locator('summary:visible').count(), `${name} has disclosures to measure`).toBeGreaterThan(0);
      expect(await undersized(page), `${name}, closed`).toEqual([]);
      await openAll(page);
      expect(await undersized(page), `${name}, opened`).toEqual([]);
    }
  });

  test(`every visible summary is at least ${MIN} px at ${width} px (real release)`, async ({ page }) => {
    test.skip(!REAL_RELEASE_DIR, 'set AGRINEXUS_E2E_RELEASE to a locally built release');
    test.setTimeout(120_000);
    await serveRealRelease(page);
    await page.setViewportSize({ width, height: 800 });
    for (const [name, url] of [...pages(true).slice(0, 2), pages(true)[3] as [string, string, string]]) {
      await page.goto(url);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);
      expect(await page.locator('summary:visible').count(), `${name} has disclosures to measure`).toBeGreaterThan(0);
      expect(await undersized(page), `${name}, closed`).toEqual([]);
      await openAll(page);
      expect(await undersized(page), `${name}, opened`).toEqual([]);
    }
    // Split maps need two series of the same scope.
    await page.goto(`./#/compare/m49:076?v=1&i=${AGRIFOOD}&p=2022&lite=1&i2=${FARM_GATE}`);
    await page.getByTestId('split-link').click();
    await page.getByTestId('split-series-right').selectOption(AGRIFOOD);
    await expect(page.getByTestId('svg-map')).toHaveCount(2);
    await page.waitForTimeout(1000);
    expect(await undersized(page), 'split maps, closed').toEqual([]);
    await openAll(page);
    expect(await undersized(page), 'split maps, opened').toEqual([]);
  });
}
