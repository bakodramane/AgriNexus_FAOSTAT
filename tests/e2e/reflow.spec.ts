// Reflow at 320 CSS px (WCAG 1.4.10; M2-12 accessibility review): no page scrolls sideways. Tables
// and maps scroll inside their own regions; long option names and fieldsets must not widen the page.
import type { Page } from '@playwright/test';
import { expect, test } from './data';

const ROUTES = [
  './#/overview?v=1',
  './#/agriculture/m49:854?v=1',
  './#/food-security?v=1',
  './#/compare?v=1&cmp=m49:854,m49:384',
  './#/profile/m49:854?v=1',
  './#/catalogue?v=1',
];

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

test.use({ viewport: { width: 320, height: 640 } });

for (const route of ROUTES) {
  test(`${route} fits 320 CSS px without sideways scrolling`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator('main h1')).toBeVisible();
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    await expect.poll(() => overflow(page)).toBe(0);
  });
}
