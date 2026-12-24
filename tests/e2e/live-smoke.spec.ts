// Live smoke test (M6-09; BUILD_BRIEF §12 Deployment gate; docs/DEPLOYMENT.md). Runs against a deployed or
// previewed site, never against the fixture build: skipped unless AGRINEXUS_LIVE_URL names the site root,
// for example https://<owner>.github.io/AgriNexus_FAOSTAT/ or http://localhost:4175/AgriNexus_FAOSTAT/.
// Run it with `npm run e2e:live`. AGRINEXUS_EXPECT_RELEASE is the release id the site must pin. With it set, the
// spec is strict: the site must carry a real, non-synthetic release (the deploy workflow does this). With it unset,
// as in CI against a preview of the fixture build (D-156, ADR 0009), the two assertions that need a real release
// are skipped with a visible reason and every other check runs.
//
// It starts no server, stubs no route, and reads no file of this repository: it sees what a visitor sees.
// Every request of every test is recorded and none may leave the site's own origin (R-SEC-04).
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openSettings } from './shell';

const LIVE = process.env.AGRINEXUS_LIVE_URL ?? '';
const EXPECTED = process.env.AGRINEXUS_EXPECT_RELEASE ?? '';
const ROOT = LIVE ? new URL(LIVE.endsWith('/') ? LIVE : `${LIVE}/`) : null;
const MODULES = ['overview', 'agriculture', 'food-security', 'trade', 'climate', 'compare', 'profile', 'catalogue', 'build'];
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.describe('live smoke', () => {
  test.skip(!LIVE, 'AGRINEXUS_LIVE_URL is not set: this runs against a deployed or previewed site only');

  interface Log {
    violations: string[];
    requests: string[];
    errors: string[];
  }
  let log: Log;

  test.beforeEach(async ({ context, page }) => {
    log = await record(context, page);
  });

  // The same checks after every test: nothing left the origin, no policy violation, no error.
  test.afterEach(async ({ page }) => {
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0)));
    const external = log.requests.filter((u) => !/^(data|blob):/.test(u) && new URL(u).origin !== ROOT?.origin);
    expect(external, 'requests to another origin').toEqual([]);
    // Nothing is asked of the host root: a project site serves only its own path (the browser's /favicon.ico request, D-155).
    const outside = log.requests.filter((u) => !/^(data|blob):/.test(u) && new URL(u).origin === ROOT?.origin && !new URL(u).pathname.startsWith(ROOT?.pathname ?? '/'));
    expect(outside, 'requests outside the site path').toEqual([]);
    expect(log.violations, 'Content Security Policy violations').toEqual([]);
    expect(log.errors, 'console errors and page errors').toEqual([]);
  });

  const url = (hash = '') => `${ROOT?.href}${hash ? `#/${hash}` : ''}`;

  test('the site is served under the project path', () => {
    expect(ROOT?.pathname).toBe('/AgriNexus_FAOSTAT/');
  });

  test('the tab icon is one local SVG under the site path, and the browser asks for no other (D-155)', async ({ page }) => {
    await page.goto(url('overview?v=1'));
    await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible({ timeout: 30_000 });
    const icons = page.locator('link[rel~="icon"]');
    await expect(icons).toHaveCount(1);
    const href = await icons.getAttribute('href');
    const resolved = new URL(href ?? '', ROOT?.href);
    expect(resolved.origin).toBe(ROOT?.origin);
    expect(resolved.pathname).toBe(`${ROOT?.pathname}favicon.svg`);
    const icon = await page.request.get(resolved.href);
    expect(icon.ok()).toBe(true);
    expect(icon.headers()['content-type']).toContain('image/svg+xml');
    expect(await icon.text()).toContain('<rect');
    // The file must parse and draw, not only be served: load it into an image and read the pixels. A malformed SVG gives a broken image (naturalWidth 0).
    const drawn = await page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 32;
      canvas.height = 32;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no 2d canvas');
      ctx.drawImage(img, 0, 0, 32, 32);
      const pixel = (x: number, y: number) => Array.from(ctx.getImageData(x, y, 1, 1).data);
      return { width: img.naturalWidth, corner: pixel(0, 0), tile: pixel(16, 27), stroke: pixel(10, 20) };
    }, resolved.href);
    expect(drawn.width).toBeGreaterThan(0);
    expect(drawn.corner[3], 'the corner is outside the rounded square: transparent').toBe(0);
    expect(drawn.tile, 'the tile below the A is the brand green #1a5c38, opaque').toEqual([0x1a, 0x5c, 0x38, 255]);
    expect(drawn.stroke[3], 'the A stroke is drawn and opaque').toBe(255);
    expect(drawn.stroke.slice(0, 3), 'the A stroke is white').toEqual([255, 255, 255]);
    // The host root is not ours to serve (a project site); the page never asks it for an icon.
    expect(log.requests.filter((u) => new URL(u).pathname === '/favicon.ico')).toEqual([]);
  });

  test('the landing page loads, with the bilingual disclaimer and the pinned release', async ({ page }) => {
    await page.goto(url());
    await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('disclaimer-en')).toContainText('Dramane Bako');
    await expect(page.getByTestId('disclaimer-fr')).toContainText('Dramane Bako');
    await expect(page.getByTestId('release-panel')).toBeVisible({ timeout: 30_000 });
    const id = (await page.getByTestId('release-panel').locator('dd code').first().textContent())?.trim() ?? '';
    expect(id).not.toBe('');
    if (EXPECTED) {
      await expect(page.getByTestId('synthetic-warning')).toHaveCount(0);
      expect(id).toMatch(/^\d{4}-\d{2}-[a-z0-9-]+$/);
      expect(id).toBe(EXPECTED);
    } else {
      test
        .info()
        .annotations.push({ type: 'skipped', description: 'AGRINEXUS_EXPECT_RELEASE is unset: the real-release checks (no synthetic warning, a dated release id, the expected id) are skipped' });
    }
    // The data came from this site's own current.json, and that file names the release shown.
    const pointer = await page.request.get(`${ROOT?.href}data/current.json`);
    expect(pointer.ok()).toBe(true);
    const current = (await pointer.json()) as { release_id: string; synthetic: boolean };
    expect(current.release_id).toBe(id);
    if (EXPECTED) expect(current.synthetic).toBe(false);
    expect(log.requests.some((u) => u.startsWith(`${ROOT?.origin}${ROOT?.pathname}data/${id}/`))).toBe(true);
  });

  for (const module of MODULES) {
    test(`a deep link to ${module} loads, and survives a refresh`, async ({ page }) => {
      await page.goto(url(`${module}?v=1`));
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId('link-notice')).toHaveCount(0);
      await page.reload();
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 30_000 });
      await expect(page).toHaveURL(new RegExp(`${ROOT?.pathname}#/${module}\\?v=1`));
      await expect(page.getByTestId('link-notice')).toHaveCount(0);
    });
  }

  test('English to French and back, with the language in the link', async ({ page }) => {
    await page.goto(url('overview?v=1'));
    await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible({ timeout: 30_000 });
    // The language buttons are in the Settings menu (UX-03).
    await openSettings(page);
    await page.getByRole('button', { name: 'Français' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page).toHaveURL(/lang=fr/);
    await expect(page.getByTestId('disclaimer-fr')).toContainText('Dramane Bako');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await openSettings(page);
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('data load from the pinned release: a map or table with values, and the source attribution', async ({ page }) => {
    await page.goto(url('agriculture?v=1'));
    await expect(page.getByTestId('values-table').first()).toBeVisible({ timeout: 45_000 });
    // The real release has hundreds of areas; the small synthetic fixture has a few (D-156), so with no expected release one row beside the header is enough.
    expect(await page.getByTestId('values-table').first().getByRole('row').count()).toBeGreaterThan(EXPECTED ? 5 : 1);
    await expect(page.getByText(/FAOSTAT/).first()).toBeVisible();
    await expect(page.getByText(/independent/i).first()).toBeVisible();
  });

  test('Trade states the withheld bilateral data and the third-party terms', async ({ page }) => {
    await page.goto(url('trade?v=1'));
    await expect(page.getByTestId('trade')).toBeVisible({ timeout: 45_000 });
    await page.getByTestId('reproduce-toggle').click();
    if (EXPECTED) {
      await expect(page.getByText(/third-party terms/).first()).toBeVisible({ timeout: 15_000 });
    } else {
      // The fixture release carries bilateral trade, so the withheld notice does not apply; the panel itself must open and fill.
      test.info().annotations.push({ type: 'skipped', description: 'AGRINEXUS_EXPECT_RELEASE is unset: the withheld-trade and third-party-terms wording belongs to a real release' });
      await expect(page.getByTestId('reproduce-panel')).toHaveAttribute('open', '', { timeout: 15_000 });
      await expect(page.getByTestId('reproduce-panel').getByRole('status')).toHaveCount(0, { timeout: 15_000 });
    }
  });

  for (const hash of ['overview?v=1', 'agriculture?v=1']) {
    test(`no axe violations (WCAG 2.2 AA) on ${hash.split('?')[0]}`, async ({ page }) => {
      await page.goto(url(hash));
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 30_000 });
      if (hash.startsWith('agriculture')) await expect(page.getByTestId('values-table').first()).toBeVisible({ timeout: 45_000 });
      const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    });
  }
});

/** Record every policy violation, request, WebSocket, console error, and page error from before the first load. */
async function record(context: BrowserContext, page: Page) {
  const log = { violations: [] as string[], requests: [] as string[], errors: [] as string[] };
  await context.exposeBinding('__violation', (_source, text: string) => void log.violations.push(text));
  await context.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      const report = (window as unknown as { __violation: (text: string) => void }).__violation;
      report(`${e.effectiveDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber}`);
    });
  });
  context.on('console', (m) => {
    if (m.type() === 'error') log.errors.push(`console: ${m.text()}`);
  });
  context.on('weberror', (e) => log.errors.push(e.error().message));
  context.on('request', (r) => log.requests.push(r.url()));
  page.on('websocket', (ws) => log.requests.push(ws.url()));
  return log;
}
