// The header's controls (UX-03): language, theme, and low-bandwidth mode sit in the Settings menu, and
// under 80 rem the module links sit in the "Menu" disclosure. These helpers open them when they are shut,
// so that a spec can reach a control by the same test id or role as before.
import type { Page } from '@playwright/test';

async function openDisclosure(page: Page, testId: string) {
  const trigger = page.getByTestId(testId);
  if ((await trigger.count()) === 0) return;
  if ((await trigger.getAttribute('aria-expanded')) === 'false') await trigger.click();
}

/** Opens the Settings menu (language, theme, low-bandwidth mode) if it is shut. */
export const openSettings = (page: Page) => openDisclosure(page, 'settings-toggle');

/** Opens the navigation "Menu" disclosure if the window is narrow enough to have one. */
export const openNav = (page: Page) => openDisclosure(page, 'nav-toggle');

/** Opens the Download menu of a map page (UX-05) if it is shut, so that its files can be reached by test id. */
export async function openDownloads(page: Page) {
  const trigger = page.getByTestId('download-menu-toggle');
  // The map, and with it the menu, may still be on its way.
  await trigger.waitFor({ state: 'visible', timeout: 25_000 });
  if ((await trigger.getAttribute('aria-expanded')) === 'false') await trigger.click();
}
