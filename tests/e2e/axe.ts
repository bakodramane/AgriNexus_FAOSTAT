import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** WCAG 2.2 AA check of the whole page with axe-core. */
export async function expectNoAxeViolations(page: Page) {
  // axe's target-size rule counts a control that is partly above or below the viewport as "partially obscured",
  // so the result depends on where the previous step left the scroll position (UX-10b: split maps, Profile regional
  // comparison). Measure from the top of the page, as a reader who has just arrived would see it.
  await page.evaluate(() => window.scrollTo(0, 0));
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}
