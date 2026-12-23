// The app shell (UX-03): the one-row sticky header, the nine-item navigation and its "Menu" disclosure,
// focus order, focus never hidden under the sticky header (WCAG 2.4.11), the Settings menu, print, and
// forced colours. Fixture release; each test sets its own viewport.
import type { Page } from '@playwright/test';
import { expectNoAxeViolations } from './axe';
import { expect, test } from './data';
import { openSettings } from './shell';

const WIDE = { width: 1280, height: 720 };

test('the h1 starts within 150 px of the top at 1280 × 720, and the header is about 56 px', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await page.goto('./#/overview?v=1');
  await expect(page.getByTestId('share-link')).toBeVisible();
  const h1 = await page.locator('h1').boundingBox();
  expect(h1?.y ?? 999).toBeLessThanOrEqual(150);
  const header = await page.getByRole('banner').boundingBox();
  expect(header?.height ?? 0).toBeGreaterThanOrEqual(56);
  expect(header?.height ?? 999).toBeLessThanOrEqual(60);
});

test('focus order: skip link, brand, search, Share, Settings, the nine items, then the page', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await page.goto('./#/overview?v=1');
  await expect(page.getByTestId('share-link')).toBeVisible();
  const seen: string[] = [];
  for (let i = 0; i < 15; i += 1) {
    await page.keyboard.press('Tab');
    seen.push(
      await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        return el.dataset.testid ?? el.textContent?.trim() ?? el.tagName;
      }),
    );
  }
  expect(seen.slice(0, 5)).toEqual(['Skip to main content', 'AgriNexus', 'universal-search-input', 'share-link', 'settings-toggle']);
  expect(seen.slice(5, 14)).toEqual(['Overview', 'Agriculture', 'Food security', 'Trade', 'Climate & Resources', 'Compare', 'Country profile', 'Data catalogue', 'Build with FAOSTAT']);
  // The next stop is in the page (main), after the navigation.
  expect(await page.evaluate(() => !!document.activeElement?.closest('main, .shell__column'))).toBe(true);
});

for (const [name, viewport, sticky] of [
  ['1280 px', WIDE, true],
  ['1024 px', { width: 1024, height: 720 }, true],
  ['360 px', { width: 360, height: 740 }, false],
] as const) {
  test(`at ${name} the header ${sticky ? 'sticks' : 'scrolls away'}, and a focused element is never under it`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('./#/agriculture?v=1');
    await expect(page.getByTestId('share-link')).toBeVisible();
    await page.mouse.wheel(0, 900);
    await page.waitForTimeout(150);
    const top = await page.getByRole('banner').evaluate((el) => el.getBoundingClientRect().top);
    if (sticky) expect(top).toBe(0);
    else expect(top).toBeLessThan(0);
    // Tab and Shift+Tab through the page body: the focused element's top stays below the header.
    const header = page.getByRole('banner');
    for (const key of ['Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Tab', 'Tab', 'Tab', 'Tab']) {
      await page.keyboard.press(key);
      const stop = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        if (el === document.body) return { clear: true, name: 'body', top: 0, bottom: 0, scrollY: window.scrollY };
        const bar = document.querySelector('.shell__header') as HTMLElement;
        const stuck = getComputedStyle(bar).position === 'sticky';
        const top = el.getBoundingClientRect().top;
        const bottom = bar.getBoundingClientRect().bottom;
        const inside = !!el.closest('.shell__header') || el.classList.contains('shell__skip'); // the skip link is fixed above the header by design
        return { clear: !stuck || inside || top >= bottom - 0.5, name: `${el.tagName}.${el.className} ${(el.textContent ?? '').trim().slice(0, 30)}`, top, bottom, scrollY: window.scrollY };
      });
      expect(stop.clear, JSON.stringify(stop)).toBe(true);
    }
    // A control that sits just under the top edge, hidden by the sticky header, is scrolled clear when it takes focus.
    const target = page.locator('main button:visible, main a:visible, main input:visible, main select:visible').nth(12);
    await target.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 10));
    await target.focus();
    const gap = await target.evaluate((el) => el.getBoundingClientRect().top - (document.querySelector('.shell__header') as HTMLElement).getBoundingClientRect().bottom);
    if (sticky) expect(gap).toBeGreaterThanOrEqual(0);
    await expect(header).toBeVisible();
  });
}

for (const lang of ['en', 'fr'] as const) {
  // D-151: flat when the row fits the band, the Menu when it does not. At 1280 px the band is 1,248 px; the
  // fixture font fits both languages, and a wider one (the CI runner's) can need more for French once the
  // current item's icon is counted (UX-04, D-152). So the page's own measurement decides what to expect.
  test(`at 1280 px the nine ${lang} items share one row when they fit and sit in the Menu when they do not, and nothing scrolls sideways`, async ({ page }) => {
    await page.setViewportSize(WIDE);
    await page.goto(`./#/overview?v=1&lang=${lang}`);
    await expect(page.getByTestId('share-link')).toBeVisible();
    const nav = page.getByRole('navigation', { name: 'Modules' });
    const fit = await page.evaluate(() => ({
      needed: (document.querySelector('.shell__nav-probe ul') as HTMLElement).getBoundingClientRect().width,
      band: (document.querySelector('.shell__nav') as HTMLElement).clientWidth,
    }));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (fit.needed > fit.band) {
      await expect(page.getByTestId('nav-toggle')).toBeVisible();
      await expect(nav.getByRole('link')).toHaveCount(0);
      return;
    }
    await expect(page.getByTestId('nav-toggle')).toHaveCount(0);
    await expect(nav.getByRole('link')).toHaveCount(9);
    const boxes = await nav.getByRole('link').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()));
    expect(new Set(boxes.map((b) => Math.round(b.top))).size).toBe(1);
    const navBox = await nav.boundingBox();
    expect(boxes[8]?.right ?? 0).toBeLessThanOrEqual((navBox?.x ?? 0) + (navBox?.width ?? 0));
    const sizes = await nav.getByRole('link').evaluateAll((els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(14);
  });
}

test('when the items do not fit, they sit in a Menu disclosure in the same order, and the current page is marked', async ({ page }) => {
  // 1024 px in French: the nine labels need about 1,200 px.
  await page.setViewportSize({ width: 1024, height: 720 });
  await page.goto('./#/trade?v=1&lang=fr');
  const toggle = page.getByTestId('nav-toggle');
  await expect(toggle).toHaveText('Menu');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const nav = page.getByRole('navigation', { name: 'Modules' });
  await expect(nav.getByRole('link')).toHaveText([
    'Vue d’ensemble',
    'Agriculture',
    'Sécurité alimentaire',
    'Commerce',
    'Climat et ressources',
    'Comparer',
    'Profil de pays',
    'Catalogue des données',
    'Construire avec FAOSTAT',
  ]);
  const current = nav.locator('a[aria-current="page"]');
  await expect(current).toHaveText('Commerce');
  // Not colour alone: a 3 px bar and a heavier weight.
  expect(await current.evaluate((el) => getComputedStyle(el).borderBottomWidth)).toBe('3px');
  expect(Number(await current.evaluate((el) => getComputedStyle(el).fontWeight))).toBeGreaterThanOrEqual(700);
  await expectNoAxeViolations(page);
  await nav.getByRole('link', { name: 'Sécurité alimentaire' }).focus();
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
});

// The row is flat when its natural width fits the band and the Menu when it does not (D-151). These checks do
// not assume a font: they read the width the page itself measures (the probe, a hidden copy of the row), then
// size the window so that the band is 24 px wider or narrower than that.
const SHELL_PADDING = 32; // 16 px each side of the band
const MAX_BAND = 1280; // the band is at most 80rem wide

async function neededWidth(page: Page, lang: 'en' | 'fr') {
  await page.goto(`./#/overview?v=1&lang=${lang}`);
  await expect(page.getByTestId('share-link')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
  return page.evaluate(() => (document.querySelector('.shell__nav-probe ul') as HTMLElement).getBoundingClientRect().width);
}

for (const lang of ['en', 'fr'] as const) {
  test(`${lang}: flat when the band is 24 px wider than the row needs, the Menu when it is 24 px narrower`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    const needed = await neededWidth(page, lang);
    const nav = page.getByRole('navigation', { name: 'Modules' });
    if (lang === 'en') expect(needed + 24, 'English must be able to fit in the widest band').toBeLessThanOrEqual(MAX_BAND);
    if (needed + 24 <= MAX_BAND) {
      await page.setViewportSize({ width: Math.ceil(needed) + 24 + SHELL_PADDING, height: 720 });
      await expect(page.getByTestId('nav-toggle')).toHaveCount(0);
      await expect(nav.getByRole('link')).toHaveCount(9);
      const tops = await nav.getByRole('link').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
      expect(new Set(tops).size).toBe(1);
      await expectNoAxeViolations(page);
    }
    await page.setViewportSize({ width: Math.max(800, Math.floor(needed) - 24 + SHELL_PADDING), height: 720 });
    await expect(page.getByTestId('nav-toggle')).toBeVisible();
    await expect(nav.getByRole('link')).toHaveCount(0);
    await expectNoAxeViolations(page);
  });
}

test('a window between the two widths: English flat, French the Menu, and switching language switches the layout with no reload', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const en = await neededWidth(page, 'en');
  const fr = await neededWidth(page, 'fr');
  test.skip(fr - en < 48, `the French row (${Math.round(fr)} px) is less than 48 px wider than the English (${Math.round(en)} px)`);
  const band = Math.min(Math.round((en + fr) / 2), MAX_BAND);
  await page.setViewportSize({ width: band + SHELL_PADDING, height: 720 });
  await page.goto('./#/overview?v=1&lang=en');
  const nav = page.getByRole('navigation', { name: 'Modules' });
  await expect(page.getByTestId('share-link')).toBeVisible();
  await expect(page.getByTestId('nav-toggle')).toHaveCount(0);
  await expect(nav.getByRole('link')).toHaveCount(9);
  const flatHeight = (await nav.boundingBox())?.height;
  await expectNoAxeViolations(page);

  // Switch to French in Settings: no navigation or reload, the same band height, the Menu replaces the row.
  await page.evaluate(() => ((window as unknown as { marker: string }).marker = 'same page'));
  await openSettings(page);
  await page.getByTestId('lang-fr').click();
  await expect(page.getByTestId('nav-toggle')).toBeVisible();
  await expect(nav.getByRole('link')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { marker?: string }).marker)).toBe('same page');
  expect((await nav.boundingBox())?.height).toBe(flatHeight);
  await expectNoAxeViolations(page);

  // And back: the row returns.
  await page.getByTestId('lang-en').click();
  await expect(page.getByTestId('nav-toggle')).toHaveCount(0);
  await expect(nav.getByRole('link')).toHaveCount(9);
});

for (const lang of ['en', 'fr'] as const) {
  test(`at 360 px the ${lang} items are always in the Menu, and the page passes axe with it open and shut`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(`./#/overview?v=1&lang=${lang}`);
    const nav = page.getByRole('navigation', { name: 'Modules' });
    await expect(page.getByTestId('nav-toggle')).toBeVisible();
    await expect(nav.getByRole('link')).toHaveCount(0);
    await expectNoAxeViolations(page);
    await page.getByTestId('nav-toggle').click();
    await expect(nav.getByRole('link')).toHaveCount(9);
    await expectNoAxeViolations(page);
  });
}

test('Settings: the trigger names the language, and the panel opens, fits at 360 px, and closes on Escape', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('./#/overview?v=1');
  const trigger = page.getByTestId('settings-toggle');
  await expect(trigger).toHaveText('Settings · EN');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByTestId('lang-fr')).toHaveAttribute('lang', 'fr');
  const panel = await page.getByTestId('settings-panel').boundingBox();
  expect(panel?.x ?? -1).toBeGreaterThanOrEqual(0);
  expect((panel?.x ?? 0) + (panel?.width ?? 0)).toBeLessThanOrEqual(360);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expectNoAxeViolations(page);
  await page.getByTestId('theme-light').focus();
  await page.keyboard.press('Escape');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();
  await page.getByTestId('settings-toggle').click();
  await page.getByTestId('lang-fr').click();
  await expect(trigger).toHaveText('Paramètres · FR');
});

test('print keeps the brand and the disclaimer, drops the controls, and does not stick', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await page.goto('./#/overview?v=1');
  await expect(page.getByTestId('share-link')).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.shell__brand')).toBeVisible();
  await expect(page.locator('.shell__subtitle')).toBeVisible();
  await expect(page.locator('.shell__nav')).toBeHidden();
  await expect(page.getByTestId('settings-toggle')).toBeHidden();
  await expect(page.getByTestId('disclaimer-en')).toBeVisible();
  expect(await page.getByRole('banner').evaluate((el) => getComputedStyle(el).position)).toBe('static');
});

test('forced colours keep a visible header border and a marked current page', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('./#/overview?v=1');
  const border = await page.getByRole('banner').evaluate((el) => {
    const s = getComputedStyle(el);
    return { width: s.borderBottomWidth, style: s.borderBottomStyle, color: s.borderBottomColor };
  });
  expect(border.style).toBe('solid');
  expect(parseFloat(border.width)).toBeGreaterThanOrEqual(1);
  expect(border.color).not.toBe('rgba(0, 0, 0, 0)');
  const bar = await page.locator('.shell__nav a[aria-current="page"]').evaluate((el) => getComputedStyle(el).borderBottomWidth);
  expect(bar).toBe('3px');
});

test('with reduced motion the header and navigation use no transition', async ({ page }) => {
  await page.setViewportSize(WIDE);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/overview?v=1');
  for (const selector of ['.shell__header', '.shell__nav a']) {
    expect(
      await page
        .locator(selector)
        .first()
        .evaluate((el) => getComputedStyle(el).transitionDuration),
    ).toMatch(/^0s(, 0s)*$/);
  }
});
