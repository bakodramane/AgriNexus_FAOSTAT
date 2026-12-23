// Tables (UX-08): the header sticks inside the table's scroll region, the filter and "Show all" only hide rows,
// a filtered row keeps its rank, and the page passes axe with the filter active and every row shown. The long
// tables are on a locally built real release (AGRINEXUS_E2E_RELEASE); the fixture release's tables are short.
import { readFileSync } from 'node:fs';
import type { Download, Page } from '@playwright/test';
import { expectNoAxeViolations } from './axe';
import { expect, REAL_RELEASE_DIR, serveRealRelease, test } from './data';

const CEREALS = './#/agriculture?v=1&i=faostat.qcl.1717.5510';

test('the filter field is a 44 px control, like the header search', async ({ page }) => {
  await page.goto('./#/agriculture?v=1');
  const input = page.getByLabel('Filter by name');
  await expect(input).toBeVisible();
  const box = await input.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  const height = await input.evaluate((el) => parseFloat(getComputedStyle(el).height));
  expect(height).toBeGreaterThanOrEqual(44);
  const viewport = page.viewportSize()?.width ?? 0;
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(viewport);
  // Up to 20 rem on a wide screen; on a narrow one it takes the whole row under its label.
  if (viewport > 480) expect(box?.width ?? 0).toBeLessThanOrEqual(20 * 16 + 1);
  await input.focus();
  const ring = await input.evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(ring).not.toBe('none');
});

test('on a short table the filter narrows the rows and the count says so, with axe clean in both themes', async ({ page }) => {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('./#/agriculture?v=1');
    const table = page.getByTestId('values-table');
    await expect(table).toBeVisible();
    const total = await table.locator('tbody tr').count();
    await expect(page.getByTestId('table-count')).toHaveText(new RegExp(`of ${total} rows`));
    await page.getByLabel('Filter by name').fill('zzz');
    await expect(page.getByTestId('table-empty')).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expectNoAxeViolations(page);
    await page.getByLabel('Filter by name').fill('');
    await expect(table.locator('tbody tr')).toHaveCount(total);
  }
});

test('the trade partners table filters by name over every partner, keeps ranks, and passes axe in both themes', async ({ page }) => {
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('./#/trade/m49:854?v=1&i=faostat.tcl.15.5622&p=2024');
    const table = page.getByTestId('partner-table');
    await expect(table).toBeVisible();
    if ((await page.getByTestId('partners-show-all').count()) > 0) await page.getByTestId('partners-show-all').click();
    const rows = table.locator('tbody tr');
    const total = await rows.count();
    expect(total).toBeGreaterThan(0);
    const before = await rows.evaluateAll((trs) => trs.map((tr) => [tr.getAttribute('data-partner'), tr.querySelector('td')?.textContent]));
    const lastName = await rows.last().locator('th').innerText();
    await page.getByTestId('trade-partners').getByLabel('Filter by name').fill(lastName.slice(0, 4).toLowerCase());
    await expect(table).toHaveAttribute('data-filtered', 'true');
    const shown = await rows.evaluateAll((trs) => trs.map((tr) => [tr.getAttribute('data-partner'), tr.querySelector('td')?.textContent]));
    expect(shown.length).toBeGreaterThan(0);
    for (const row of shown) expect(before).toContainEqual(row);
    await expect(page.getByTestId('trade-partners').getByTestId('table-count')).toContainText(`of ${total} rows`);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expectNoAxeViolations(page);
    await page.getByTestId('trade-partners').getByLabel('Filter by name').fill('');
    expect(await rows.evaluateAll((trs) => trs.map((tr) => [tr.getAttribute('data-partner'), tr.querySelector('td')?.textContent]))).toEqual(before);
  }
});

test.describe('on a real release', () => {
  test.skip(!REAL_RELEASE_DIR, 'set AGRINEXUS_E2E_RELEASE to a built real release');
  test.beforeEach(async ({ page }) => serveRealRelease(page));

  async function ready(page: Page) {
    await page.goto(CEREALS);
    await expect(page.getByTestId('values-table')).toBeVisible({ timeout: 40_000 });
  }

  test('the header row stays visible and unobscured after scrolling 20 rows', async ({ page }) => {
    await ready(page);
    await expect(page.getByTestId('values-table').locator('tbody tr')).toHaveCount(25);
    const region = page.locator('.table-scroll', { has: page.getByTestId('values-table') });
    await region.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await page.evaluate(() => window.scrollBy(0, -120)); // clear of the page header, as a reader would
    const moved = await region.evaluate((el) => {
      const row = el.querySelector('tbody tr') as HTMLElement;
      el.scrollTop = 20 * row.getBoundingClientRect().height;
      return el.scrollTop;
    });
    expect(moved).toBeGreaterThan(0);
    // Every header cell that is inside the region's visible width (a narrow screen scrolls the rest sideways)
    // sits at the region's top edge, and is the element at its own centre: nothing covers it.
    const result = await region.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const out: { offset: number; free: boolean }[] = [];
      for (const th of el.querySelectorAll('thead th')) {
        const b = th.getBoundingClientRect();
        const cx = b.left + b.width / 2;
        if (cx < r.left || cx > r.right) continue;
        const hit = document.elementFromPoint(cx, b.top + b.height / 2);
        out.push({ offset: Math.abs(b.top - r.top), free: hit === th || th.contains(hit) });
      }
      return out;
    });
    expect(result.length).toBeGreaterThan(0);
    for (const h of result) {
      expect(h.offset).toBeLessThanOrEqual(2);
      expect(h.free).toBe(true);
    }
  });

  test('a filtered row keeps its rank, and "Show all" never renumbers or reorders', async ({ page }) => {
    await ready(page);
    expect((await page.getByTestId('table-show-all').boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    await page.getByTestId('table-show-all').click();
    const rows = page.getByTestId('values-table').locator('tbody tr');
    const before = await rows.evaluateAll((trs) => trs.map((tr) => [tr.getAttribute('data-geo'), tr.querySelector('[data-testid=rank-cell]')?.textContent]));
    expect(before.length).toBeGreaterThan(100);
    await page.getByLabel('Filter by name').fill('cote d');
    const hit = rows.filter({ hasText: /Côte d.Ivoire/ });
    await expect(hit).toHaveCount(1);
    const geo = await hit.getAttribute('data-geo');
    const rankText = await hit.getByTestId('rank-cell').textContent();
    expect(before).toContainEqual([geo, rankText]);
    expect(Number(rankText?.replace(/\D/g, ''))).toBeGreaterThan(25);
    await page.getByLabel('Filter by name').fill('');
    const after = await rows.evaluateAll((trs) => trs.map((tr) => [tr.getAttribute('data-geo'), tr.querySelector('[data-testid=rank-cell]')?.textContent]));
    expect(after).toEqual(before);
    await page.getByTestId('table-show-all').click();
    await expect(rows).toHaveCount(25);
    await expect(page.getByTestId('table-show-all')).toBeFocused();
  });

  test('the download is the whole table whatever the filter and the rows shown', async ({ page }) => {
    await ready(page);
    const csv = async (d: Download) => readFileSync((await d.path()) as string, 'utf8');
    const get = async () => {
      await page.getByTestId('download-menu-toggle').click();
      const [d] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-year').click()]);
      return csv(d);
    };
    const whole = await get();
    await page.getByLabel('Filter by name').fill('chad');
    await expect(page.getByTestId('values-table').locator('tbody tr')).toHaveCount(1);
    await expect(page.getByTestId('table-export-note')).toContainText('Downloads include all');
    expect(await get()).toBe(whole);
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`axe with the filter active and every row shown (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await ready(page);
      await page.getByTestId('table-show-all').click();
      await page.getByLabel('Filter by name').fill('a');
      await page.evaluate(() => window.scrollTo(0, 0));
      await expectNoAxeViolations(page);
    });
  }
});
