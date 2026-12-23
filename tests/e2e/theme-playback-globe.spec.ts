// M5-10 Playwright + axe suite (R-UX-05, R-UX-06, R-STAT-05; P-SH-15, P-SH-08, P-SH-07).
// Runs on desktop and 360 px viewports across EN and FR on fixtures, covering:
// - Light, dark, and forced-colours (Windows High Contrast) on Overview, Agriculture, Trade, Profile;
// - Theme switch persistence across reload, URL isolation, and light-theme image exports in dark mode;
// - Keyboard-only period playback (play, pause, end-of-series stop, table in step, reduced-motion guard);
// - MapLibre native globe toggle on/off, URL round-trip, unchanged legend, and flat flow-map rule.
import type { Download, Page } from '@playwright/test';
import { expectNoAxeViolations } from './axe';
import { expect, test } from './data';
import { openSettings, openDownloads } from './shell';

async function readDownloadText(download: Download): Promise<string> {
  const stream = await download.createReadStream();
  if (!stream) throw new Error('Download stream unavailable');
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

async function expectVisibleFocus(page: Page, testId: string) {
  // Move focus using keyboard Tab navigation until the target control is focused or focus it via keyboard.
  await openSettings(page);
  const target = page.getByTestId(testId);
  await target.focus();
  // Trigger :focus-visible in Chromium by pressing Shift+Tab then Tab onto the control.
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  const style = await page.evaluate(() => {
    const el = document.activeElement;
    if (!el) return null;
    const cs = getComputedStyle(el);
    return {
      outlineStyle: cs.outlineStyle,
      outlineWidth: parseFloat(cs.outlineWidth || '0'),
    };
  });
  expect(style).not.toBeNull();
  expect(style?.outlineStyle).not.toBe('none');
  expect(style?.outlineWidth ?? 0).toBeGreaterThanOrEqual(2);
}

test.describe('M5-10: Theme switch, dark mode, and forced colours (P-SH-15, R-UX-06)', () => {
  const routes = [
    { name: 'Overview', url: './#/overview?v=1', ready: 'headlines', hasLegend: false },
    { name: 'Agriculture', url: './#/agriculture?v=1&i=faostat.qcl.56.5510', ready: 'map-legend', hasLegend: true },
    { name: 'Trade', url: './#/trade/m49:854?v=1&i=faostat.tcl.15.5610', ready: 'map-legend', hasLegend: true },
    { name: 'Profile', url: './#/profile/m49:854?v=1', ready: 'profile-heading', hasLegend: false },
  ] as const;

  for (const mode of [
    { label: 'light', media: { colorScheme: 'light' as const, forcedColors: 'none' as const } },
    { label: 'dark', media: { colorScheme: 'dark' as const, forcedColors: 'none' as const } },
    { label: 'forced-colors', media: { colorScheme: 'dark' as const, forcedColors: 'active' as const } },
  ]) {
    test(`${mode.label} mode is axe-clean with visible focus and readable legends across Overview, Agriculture, Trade, and Profile`, async ({ page }) => {
      await page.emulateMedia(mode.media);
      for (const route of routes) {
        await page.goto(route.url);
        await expect(page.getByTestId(route.ready)).toBeVisible({ timeout: 20_000 });
        await expectNoAxeViolations(page);
        await expectVisibleFocus(page, 'theme-dark');

        if (route.hasLegend) {
          const legend = page.getByTestId('map-legend');
          await expect(legend).toBeVisible();
          const swatches = legend.locator('.geo-legend__swatch');
          expect(await swatches.count()).toBeGreaterThanOrEqual(2);
          if (mode.label === 'forced-colors') {
            // Forced colours adds monochrome-safe class patterns in addition to colour fills.
            const patterns = await legend.locator('pattern').count();
            expect(patterns).toBeGreaterThanOrEqual(1);
          }
        }
      }
    });
  }

  test('theme switch persists across reload in EN and FR, stays out of share URLs, and keeps map exports on the light theme', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5510');
    await expect(page.getByTestId('map-legend')).toBeVisible({ timeout: 20_000 });

    // Default is System (the theme switch sits in the Settings menu).
    await openSettings(page);
    await expect(page.getByTestId('theme-system')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('theme-light')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('theme-dark')).toHaveAttribute('aria-pressed', 'false');

    // Switch to Dark via keyboard and verify DOM + localStorage + URL isolation.
    await page.getByTestId('theme-dark').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('theme-dark')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
    await expect.poll(() => page.evaluate(() => window.localStorage.getItem('agrinexus.theme'))).toBe('dark');
    expect(page.url()).not.toContain('theme');

    // Share URL never carries theme preference.
    await page.getByTestId('reproduce-toggle').click();
    const shareValue = await page.getByTestId('reproduce-share-url').inputValue();
    expect(shareValue).not.toContain('theme');

    // Image export while in Dark mode stays on the print-friendly light theme (D-132).
    await openDownloads(page);
    const [svgDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-map-svg').click(),
    ]);
    const svgText = await readDownloadText(svgDownload);
    expect(svgText).toContain('fill="#fbfbf8"');
    expect(svgText).not.toContain('fill="#141816"');

    // Reload: dark theme persists before and after paint.
    await page.reload();
    await expect(page.getByTestId('map-legend')).toBeVisible({ timeout: 20_000 });
    await openSettings(page);
    await expect(page.getByTestId('theme-dark')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');

    // Switch to French and check translated labels and axe cleanliness in dark mode.
    await openSettings(page);
    await page.getByTestId('lang-fr').click();
    await expect(page.getByTestId('theme-system')).toHaveText('Système');
    await expect(page.getByTestId('theme-light')).toHaveText('Clair');
    await expect(page.getByTestId('theme-dark')).toHaveText('Sombre');
    await expectNoAxeViolations(page);

    // Return to System and verify clean reset.
    await page.getByTestId('theme-system').click();
    await expect(page.getByTestId('theme-system')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBeUndefined();
  });
});

test.describe('M5-10: Period playback (P-SH-08, R-UX-05)', () => {
  test('keyboard-only playback advances through native periods, pauses, stops at end, keeps table in step, and respects reduced motion', async ({ page }) => {
    // Trade FBS wheat production fixture has 3 native annual periods: 2022, 2023, 2024.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('./#/trade?v=1&i=faostat.fbs.2511.5511');
    await expect(page.getByTestId('period-play')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('period-value')).toHaveText('2024');

    // Step back twice using keyboard Enter on Previous period button.
    const prevBtn = page.getByTestId('period-prev');
    await prevBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('period-value')).toHaveText('2023');
    await expect(page.getByTestId('values-table').locator('caption')).toContainText('2023');
    await expect(page.getByTestId('period-announcement')).toContainText('2023');

    await page.keyboard.press('Enter');
    await expect(page.getByTestId('period-value')).toHaveText('2022');
    await expect(page.getByTestId('values-table').locator('caption')).toContainText('2022');

    // Start playback via keyboard Enter on Play button.
    const playBtn = page.getByTestId('period-play');
    await playBtn.focus();
    await page.keyboard.press('Enter');
    await expect(playBtn).toHaveAttribute('aria-pressed', 'true');

    // Wait for playback to advance to 2023, then pause via keyboard Space.
    await expect(page.getByTestId('period-value')).toHaveText('2023', { timeout: 6_000 });
    await expect(page.getByTestId('values-table').locator('caption')).toContainText('2023');
    await page.keyboard.press('Space');
    await expect(playBtn).toHaveAttribute('aria-pressed', 'false');

    // Resume via Enter and verify it advances to the last native period (2024) and stops cleanly.
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('period-value')).toHaveText('2024', { timeout: 6_000 });
    await expect(playBtn).toHaveAttribute('aria-pressed', 'false', { timeout: 6_000 });
    await expect(page.getByTestId('values-table').locator('caption')).toContainText('2024');
    await page.evaluate(() => window.scrollTo(0, 0)); // a control scrolled under the sticky header reads as cramped
    await expectNoAxeViolations(page);

    // French playback labels check.
    await openSettings(page);
    await page.getByTestId('lang-fr').click();
    await expect(page.getByTestId('period-play')).toHaveText('Lancer la lecture');
    await expect(page.getByTestId('period-prev')).toHaveText('Période précédente');
    await expect(page.getByTestId('period-next')).toHaveText('Période suivante');
    await page.evaluate(() => window.scrollTo(0, 0)); // a control scrolled under the sticky header reads as cramped
    await expectNoAxeViolations(page);

    // Under prefers-reduced-motion on a meteorological series (still in French): no Play button /
    // no auto-advance, while step buttons step cleanly through native meteorological periods.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./#/climate?v=1&lang=fr&i=faostat.et.7020.7271');
    await expect(page.getByTestId('playback-reduced-motion')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('period-play')).toHaveCount(0);
    await expect(page.getByTestId('period-value')).toHaveText('2023 (déc. à nov.)');
    await page.getByTestId('period-prev').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('period-value')).toHaveText('2022 (déc. à nov.)');
    await page.getByTestId('period-next').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('period-value')).toHaveText('2023 (déc. à nov.)');
    await page.evaluate(() => window.scrollTo(0, 0)); // a control scrolled under the sticky header reads as cramped
    await expectNoAxeViolations(page);
  });
});

test.describe('M5-10: Globe projection toggle (P-SH-07, R-STAT-05)', () => {
  test('toggles flat and globe on Agriculture with URL round-trip and unchanged legend, and disables globe on Trade flow maps', async ({ page }) => {
    await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5510');
    await expect(page.getByTestId('gl-map')).toHaveAttribute('data-ready', 'true', { timeout: 25_000 });
    const legendBefore = await page.getByTestId('map-legend').textContent();
    const disclaimerBefore = await page.getByTestId('boundary-disclaimer').textContent();

    await expect(page.getByTestId('map-proj-flat')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('map-proj-globe')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('gl-map')).toHaveAttribute('data-projection', 'flat');

    // Switch to Globe projection.
    await page.getByTestId('map-proj-globe').click();
    await expect(page.getByTestId('map-proj-globe')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('gl-map')).toHaveAttribute('data-projection', 'globe');
    await expect.poll(() => page.evaluate(() => window.location.hash)).toContain('proj=globe');

    // Legend classes, no-data/hatches, and boundary disclaimer remain unchanged.
    expect(await page.getByTestId('map-legend').textContent()).toBe(legendBefore);
    expect(await page.getByTestId('boundary-disclaimer').textContent()).toBe(disclaimerBefore);
    await expectNoAxeViolations(page);

    // Reload preserves globe projection from URL.
    await page.reload();
    await expect(page.getByTestId('gl-map')).toHaveAttribute('data-ready', 'true', { timeout: 25_000 });
    await expect(page.getByTestId('gl-map')).toHaveAttribute('data-projection', 'globe');
    await expect(page.getByTestId('map-proj-globe')).toHaveAttribute('aria-pressed', 'true');

    // Switch back to Flat.
    await page.getByTestId('map-proj-flat').click();
    await expect(page.getByTestId('gl-map')).toHaveAttribute('data-projection', 'flat');
    await expect.poll(() => page.evaluate(() => window.location.hash)).not.toContain('proj=globe');

    // On Trade bilateral flow map (Burkina Faso wheat imports), globe toggle is disabled with a note.
    await page.goto('./#/trade/m49:854?v=1&i=faostat.tcl.15.5610&proj=globe');
    const partnersSection = page.locator('.trade__partners');
    await expect(partnersSection.getByTestId('map-globe-flow-note')).toBeVisible({ timeout: 25_000 });
    await expect(partnersSection.getByTestId('map-proj-globe')).toBeDisabled();
    await expect(partnersSection.getByTestId('gl-map')).toHaveAttribute('data-projection', 'flat');
    await expectNoAxeViolations(page);

    // French labels on Trade flow map note.
    await openSettings(page);
    await page.getByTestId('lang-fr').click();
    await expect(partnersSection.getByTestId('map-globe-flow-note')).toContainText('antiméridien');
    await expectNoAxeViolations(page);
  });
});
