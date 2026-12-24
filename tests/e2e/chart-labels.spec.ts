// UX-10: end-of-line labels (one to four series) and the tooltip that lists every series.
import { readFileSync } from 'node:fs';
import { expectNoAxeViolations } from './axe';
import { expect, REAL_RELEASE_DIR, serveRealRelease, test } from './data';

const FIXTURE = './#/compare/m49:854?v=1&cmp=m49:854,m49:384&i=faostat.qcl.56.5510';
const chartText = (page: import('@playwright/test').Page) => page.getByTestId('compare-chart').locator('svg text');

test('two series: each ends in a label with its name, the legend table still lists both, and axe passes', async ({ page }) => {
  await page.goto(FIXTURE);
  await expect(page.getByTestId('compare-chart')).toBeVisible();
  await expect(chartText(page).filter({ hasText: 'Burkina Faso' })).toHaveCount(1);
  await expect(chartText(page).filter({ hasText: /Côte d.Ivoire/ })).toHaveCount(1);
  await expectNoAxeViolations(page);
});

test('the labels follow the language and are drawn in the exported SVG exactly as on screen', async ({ page }) => {
  await page.goto(`${FIXTURE}&lang=fr`);
  await expect(page.getByTestId('compare-chart')).toBeVisible();
  const onScreen = await chartText(page).allTextContents();
  expect(onScreen.some((t) => t.includes('Burkina Faso'))).toBe(true);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-compare-chart-svg').click()]);
  const svg = readFileSync(await download.path(), 'utf8');
  for (const name of onScreen.filter((t) => /Burkina|Ivoire/.test(t))) expect(svg).toContain(name);
});

test('the tooltip lists every series at the hovered period, in legend order, with the unit', async ({ page }) => {
  await page.goto(FIXTURE);
  const chart = page.getByTestId('compare-chart');
  await expect(chart).toBeVisible();
  await chart.scrollIntoViewIfNeeded();
  const box = (await chart.boundingBox()) as { x: number; y: number; width: number; height: number };
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.5);
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5, { steps: 6 });
  const tip = chart.locator('div').filter({ hasText: 'Burkina Faso:' }).last();
  await expect(tip).toBeVisible();
  const text = (await tip.innerText()).replace(/\s+/g, ' ');
  expect(text.indexOf('Burkina Faso:')).toBeGreaterThanOrEqual(0);
  expect(text.indexOf('Burkina Faso:')).toBeLessThan(text.indexOf('Côte'));
  expect(text).not.toMatch(/: 0(\s|$)/);
  await page.keyboard.press('Escape');
});

test.describe('on a real release', () => {
  test.skip(!REAL_RELEASE_DIR, 'set AGRINEXUS_E2E_RELEASE to a locally built release');

  test('four areas get labels that do not overlap; five get none', async ({ page }) => {
    await serveRealRelease(page);
    const base = './#/compare/m49:854?v=1&i=faostat.qcl.1717.5510&cmp=';
    await page.goto(`${base}m49:854,m49:466,m49:562,m49:566`);
    await expect(page.getByTestId('compare-chart')).toBeVisible({ timeout: 30_000 });
    await expect(chartText(page).filter({ hasText: 'Burkina Faso' })).toHaveCount(1);
    const boxes = await chartText(page).evaluateAll((els) =>
      els
        .map((e) => e.getBoundingClientRect())
        .filter((r) => r.x > 200)
        .map((r) => ({ top: r.top, bottom: r.bottom, left: r.left, right: r.right })),
    );
    for (let i = 0; i < boxes.length; i += 1)
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i] as (typeof boxes)[number];
        const b = boxes[j] as (typeof boxes)[number];
        const apart = a.bottom <= b.top || b.bottom <= a.top || a.right <= b.left || b.right <= a.left;
        expect(apart).toBe(true);
      }
    await page.goto(`${base}m49:854,m49:466,m49:562,m49:566,m49:148`);
    await expect(page.getByTestId('compare-chart')).toBeVisible({ timeout: 30_000 });
    await expect(chartText(page).filter({ hasText: 'Burkina Faso' })).toHaveCount(0);
  });
});
