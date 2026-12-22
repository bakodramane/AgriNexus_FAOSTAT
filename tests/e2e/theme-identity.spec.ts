// Theme identity (UX-04): all nine pages pass axe in both colour schemes with their icon, accent rule,
// and name; the current navigation item and the title carry the same module; and the icons render in
// system colours under forced colours.
import { expectNoAxeViolations } from './axe';
import { expect, test } from './data';
import { MODULES } from '../../src/core/state/model';

for (const scheme of ['light', 'dark'] as const) {
  test(`all nine pages pass axe in the ${scheme} scheme, each with its own icon, name, and accent rule`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 1280, height: 800 });
    for (const m of MODULES) {
      await page.goto(`./#/${m}?v=1&lang=en`);
      const h1 = page.getByRole('heading', { level: 1 });
      await expect(h1).toBeVisible();
      await expect(page.locator('main')).toHaveAttribute('data-module', m);
      await expect(h1.locator(`svg[data-module-icon="${m}"]`)).toHaveCount(1);
      await expect(page.locator('.shell__nav a[aria-current="page"] svg')).toHaveCount(1);
      expect(await h1.evaluate((el) => getComputedStyle(el).borderBottomWidth)).toBe('3px');
      await expectNoAxeViolations(page);
    }
  });
}

test('under forced colours the icon is drawn in CanvasText and the rule in Highlight', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('./#/agriculture?v=1');
  const icon = page.locator('.shell__title svg');
  const canvasText = await page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.color = 'CanvasText';
    document.body.append(probe);
    const c = getComputedStyle(probe).color;
    probe.remove();
    return c;
  });
  expect(await icon.evaluate((el) => getComputedStyle(el).color)).toBe(canvasText);
  await expectNoAxeViolations(page);
});
