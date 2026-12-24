// UX-10: below 48 rem the indicator filters open in a bottom sheet (native modal dialog).
import { expectNoAxeViolations } from './axe';
import { expect, test } from './data';

const URL_PATH = './#/agriculture?v=1&p=2024';
const PROD_PATH = './#/agriculture?v=1&i=faostat.qcl.56.5510&p=2024';
const SHEET = 'filters-sheet';

test('from 48 rem the filters stay on the page and there is no button', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(URL_PATH);
  await expect(page.getByTestId('series-select')).toBeVisible();
  await expect(page.getByTestId('filters-button')).toHaveCount(0);
  await page.setViewportSize({ width: 768, height: 800 });
  await expect(page.getByTestId('filters-button')).toHaveCount(0);
  await expect(page.getByTestId('series-select')).toBeVisible();
});

test('opens on the first control, traps Tab, closes with Escape, Close, and Done, and returns focus', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(URL_PATH);
  const button = page.getByTestId('filters-button');
  await expect(button).toHaveText('Filters');
  await expect(page.getByTestId(SHEET)).toBeHidden();

  await button.click();
  const sheet = page.getByRole('dialog', { name: 'Filters' });
  await expect(sheet).toBeVisible();
  await expect(page.getByTestId('theme-select')).toBeFocused();
  // Body scroll is locked while it is open.
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe('hidden');
  // Tab stays inside the sheet.
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('dialog.filter-sheet'))).toBe(true);
  }
  for (let i = 0; i < 12; i += 1) {
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('dialog.filter-sheet'))).toBe(true);
  }

  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(button).toBeFocused();
  // The dialog's close event arrives a task after it is hidden; the scroll lock goes with it.
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toBe('hidden');

  await button.click();
  await page.getByTestId('filters-close').click();
  await expect(sheet).toBeHidden();
  await expect(button).toBeFocused();

  await button.click();
  await page.getByTestId('filters-done').click();
  await expect(sheet).toBeHidden();
  await expect(button).toBeFocused();
});

test('the sheet and the desktop page write the same link, as the controls are used', async ({ page }) => {
  const steps = async (open: () => Promise<void>, close: () => Promise<void>) => {
    await open();
    await page.getByTestId('show-control').getByLabel('Change').check();
    const afterChange = page.url();
    await page.getByTestId('theme-select').selectOption('agriculture.yield');
    const afterTheme = page.url();
    await close();
    return { afterChange, afterTheme };
  };
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(PROD_PATH);
  const wide = await steps(
    async () => undefined,
    async () => undefined,
  );
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(PROD_PATH);
  const narrow = await steps(
    async () => {
      await page.getByTestId('filters-button').click();
    },
    async () => {
      await page.getByTestId('filters-done').click();
    },
  );
  expect(narrow).toEqual(wide);
  expect(narrow.afterTheme).toMatch(/i=faostat\.qcl\.56\.5412/);
  expect(narrow.afterChange).toMatch(/[?&]f=/);
});

test('the button states the active count, and the sheet stays open while a series is chosen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('./#/agriculture?v=1&p=2024');
  const button = page.getByTestId('filters-button');
  await expect(button).toHaveText('Filters');
  await button.click();
  await page.getByTestId('theme-select').selectOption('agriculture.yield');
  // The view is rebuilt for the new series; the sheet stays open and focus stays on the control.
  await expect(page.getByTestId(SHEET)).toBeVisible();
  await expect(page.getByTestId('theme-select')).toBeFocused();
  await page.getByTestId('show-control').getByLabel('Change').check();
  await page.getByTestId('filters-done').click();
  await expect(button).toHaveText('Filters (2)');
  await page.goto('./#/agriculture?v=1&lang=fr&i=faostat.qcl.56.5412&mm=symbols');
  await expect(page.getByTestId('filters-button')).toHaveText('Filtres (2)');
  await page.getByTestId('filters-button').click();
  await expect(page.getByRole('dialog', { name: 'Filtres' })).toBeVisible();
  await expect(page.getByTestId('filters-done')).toHaveText('Terminé');
});

test('at 320 px and at 400 % zoom the sheet scrolls and Done stays reachable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5510&p=2024&f=2023');
  await page.getByTestId('filters-button').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= 320)).toBe(true);
  // 400 % zoom on a 1280 px window is a 320 × 200 CSS px viewport.
  await page.setViewportSize({ width: 320, height: 200 });
  const dims = await page.getByTestId(SHEET).evaluate((d) => ({ scroll: d.scrollHeight, client: d.clientHeight, width: d.getBoundingClientRect().width }));
  expect(dims.scroll).toBeGreaterThan(dims.client);
  expect(dims.width).toBeLessThanOrEqual(320);
  await page.getByTestId('filters-done').scrollIntoViewIfNeeded();
  await page.getByTestId('filters-done').click();
  await expect(page.getByTestId(SHEET)).toBeHidden();
});

for (const scheme of ['light', 'dark'] as const) {
  test(`axe on the open sheet, ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(URL_PATH);
    await page.getByTestId('filters-button').click();
    await expect(page.getByTestId(SHEET)).toBeVisible();
    await expectNoAxeViolations(page);
  });
}

test('forced colours draw a visible border on the sheet', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(URL_PATH);
  await page.getByTestId('filters-button').click();
  const border = await page.getByTestId(SHEET).evaluate((d) => {
    const s = getComputedStyle(d);
    return { width: s.borderTopWidth, style: s.borderTopStyle };
  });
  expect(border).toEqual({ width: '2px', style: 'solid' });
});
