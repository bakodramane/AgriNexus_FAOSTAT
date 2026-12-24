// UX-11: the steps of docs/a11y/MANUAL_REVIEW_SCRIPT.md that a machine can check, run as Playwright
// assertions on the accessibility attributes and the DOM. Each test names the script step it covers.
// These are AUTOMATED checks. None of them hears a screen reader, reads on a real phone, or judges reading
// order by ear: those steps stay "not run: needs a person" (owner action 15, docs/ACCESSIBILITY_REVIEW.md).
// Runs on the fixture release, or on a locally built real release when AGRINEXUS_E2E_RELEASE names one.
import type { Page } from '@playwright/test';
import { expectNoAxeViolations } from './axe';
import { expect, serveRealRelease, test } from './data';

async function open(page: Page, route: string, lang = 'en') {
  await serveRealRelease(page);
  const [path, query] = route.split('?');
  await page.goto(`./#/${path}?v=1&lang=${lang}${query ? `&${query}` : ''}`);
  await expect(page.locator('main h1')).toBeVisible();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 30_000 });
}

test('A1, B2: the home page has one banner, one main, one footer, a navigation, one h1, and no skipped heading level', async ({ page }) => {
  await open(page, '');
  await expect(page.getByRole('banner')).toHaveCount(1);
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.getByRole('contentinfo')).toHaveCount(1);
  expect(await page.getByRole('navigation').count()).toBeGreaterThanOrEqual(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  const levels = await page.evaluate(() => [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter((h) => (h as HTMLElement).offsetParent !== null).map((h) => Number(h.tagName.slice(1))));
  const skipped = levels.filter((level, i) => i > 0 && level > (levels[i - 1] as number) + 1);
  expect(skipped, `heading levels in order: ${levels.join(',')}`).toEqual([]);
});

test('A2: the skip link is the first Tab stop and moves focus into the main content', async ({ page }) => {
  await open(page, '');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  const inMain = await page.evaluate(() => Boolean(document.activeElement?.closest('main')) || document.activeElement?.id === 'main');
  expect(inMain).toBe(true);
});

test('A4, B4: the values table has a caption with the indicator, unit, and period, column headers, and a row header per area', async ({ page }) => {
  await open(page, 'agriculture/m49:854');
  const table = page.getByTestId('values-table');
  await expect(table).toBeVisible({ timeout: 25_000 });
  const caption = ((await table.locator('caption').textContent()) ?? '').trim();
  expect(caption.length, 'caption').toBeGreaterThan(10);
  expect(caption).toMatch(/\d{4}/);
  expect(await table.locator('thead th[scope="col"]').count()).toBeGreaterThanOrEqual(3);
  const rows = table.locator('tbody tr');
  const n = await rows.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < Math.min(n, 5); i += 1) expect(await rows.nth(i).locator('th[scope="row"]').count(), `row ${i} has a row header`).toBe(1);
});

test('A6, A7: the period slider speaks the period, the caption follows it, and playback never starts by itself', async ({ page }) => {
  await open(page, 'agriculture/m49:854?i=faostat.qcl.56.5510');
  const slider = page.getByTestId('period-slider');
  await expect(slider).toBeEnabled({ timeout: 25_000 });
  await expect(slider, 'aria-valuetext is the period, not a bare index').toHaveAttribute('aria-valuetext', '2024');
  await expect(page.getByTestId('period-play')).toHaveAttribute('aria-pressed', 'false');
  await slider.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(slider).toHaveAttribute('aria-valuetext', '2023');
  await expect(page.getByTestId('values-table').locator('caption')).toContainText('2023');
  await expect(page.getByTestId('period-announcement')).toHaveAttribute('aria-live', 'polite');
  await expect(page.getByTestId('period-play')).toHaveAttribute('aria-pressed', 'false');
});

test('A8, A9: on Compare every control has a name, each chosen area has a named remove button, and the chart has a table', async ({ page }) => {
  await open(page, 'compare?cmp=m49:854,m49:384');
  const picks = page.getByTestId('compare-picks').locator('li');
  await expect(picks).toHaveCount(2);
  for (let i = 0; i < 2; i += 1) {
    const remove = picks.nth(i).getByRole('button');
    expect(((await remove.getAttribute('aria-label')) ?? '').length, 'the remove button names the area').toBeGreaterThan(8);
  }
  await expect(page.getByTestId('compare-chart')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.getByTestId('compare-table')).toBeVisible({ timeout: 25_000 });
  expect(await page.getByTestId('compare-table').locator('tbody tr').count()).toBeGreaterThan(0);
  await expectNoAxeViolations(page);
});

test('A12: filtering the catalogue to nothing announces a count of 0', async ({ page }) => {
  await open(page, 'catalogue');
  const count = page.getByTestId('catalogue-result-count');
  await expect(count).toHaveAttribute('role', 'status');
  await page.getByRole('searchbox').first().fill('zzzz');
  await expect(count).toContainText('0');
});

test('A13, A14: a failed catalogue file shows an alert with Retry, and Retry recovers without losing the page', async ({ page }) => {
  await serveRealRelease(page);
  let blocked = true;
  await page.route('**/catalogue/domains.json', (route) => (blocked ? route.abort() : route.fallback()));
  await page.goto('./#/catalogue?v=1&cv=domains');
  const alert = page.getByTestId('catalogue-extras-error');
  await expect(alert).toBeVisible({ timeout: 30_000 });
  await expect(alert).toHaveAttribute('role', 'alert');
  blocked = false;
  await alert.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByTestId('catalogue-module')).toBeVisible();
  await expect(alert).toHaveCount(0);
  await expect(page.locator('main h1')).toBeVisible();
});

test('B1: every button, link, field, and select on each module has an accessible name', async ({ page }) => {
  for (const route of ['', 'agriculture/m49:854', 'compare?cmp=m49:854,m49:384', 'profile/m49:854', 'catalogue']) {
    await open(page, route);
    const unnamed = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="slider"]')]
        .filter((el) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed')
        .filter((el) => {
          const labelled = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title');
          const labels = Array.from((el as HTMLInputElement).labels ?? [])
            .map((l) => l.textContent)
            .join('');
          return !(labelled || labels.trim() || (el.textContent ?? '').trim());
        })
        .map((el) => `${el.tagName.toLowerCase()}[data-testid=${el.getAttribute('data-testid')}]`),
    );
    expect(unnamed, `unnamed controls on "${route || 'home'}"`).toEqual([]);
  }
});
