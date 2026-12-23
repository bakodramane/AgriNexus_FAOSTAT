// Content Security Policy (R-SEC-02, T-SEC-02) and no external runtime requests (R-SEC-04, T-SEC-03) on
// the production build, under both base paths, in both stored themes, on desktop and at 360 px. Set
// AGRINEXUS_E2E_RELEASE to run the same checks against a locally built real release.
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { BrowserContext, Page } from '@playwright/test';
import { inlineScripts, policy, scriptHash } from '../../scripts/vite/csp';
import { expect, getRealReleaseId, REAL_RELEASE_DIR, serveRealRelease, test } from './data';
import { PAGES, ROOT } from './servers';
import { openDownloads } from './shell';

const BASES = [ROOT, PAGES].map((s) => ({ ...s, origin: `http://localhost:${s.port}` }));
type Base = (typeof BASES)[number];

interface Log {
  violations: string[];
  requests: string[];
  errors: string[];
}

/** Collect every policy violation, request, WebSocket, and page error from before the first load. */
async function record(context: BrowserContext, page: Page): Promise<Log> {
  const log: Log = { violations: [], requests: [], errors: [] };
  await context.exposeBinding('__violation', (_source, text: string) => void log.violations.push(text));
  await context.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      const report = (window as unknown as { __violation: (text: string) => void }).__violation;
      report(`${e.effectiveDirective} ${e.blockedURI} ${e.sourceFile}:${e.lineNumber} ${e.sample}`);
    });
  });
  context.on('console', (m) => {
    if (/content security policy/i.test(m.text())) log.violations.push(`console: ${m.text()}`);
  });
  context.on('weberror', (e) => log.errors.push(e.error().message));
  context.on('request', (r) => log.requests.push(r.url()));
  page.on('websocket', (ws) => log.requests.push(ws.url()));
  return log;
}

/** Requests that would leave the page's own origin. data: and blob: URLs never leave the browser. */
const external = (log: Log, origin: string) => log.requests.filter((u) => !/^(data|blob):/.test(u) && new URL(u).origin !== origin);

async function expectClean(page: Page, log: Log, base: Base) {
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0)));
  expect(log.violations, 'Content Security Policy violations').toEqual([]);
  expect(external(log, base.origin), 'requests to another origin').toEqual([]);
  expect(log.errors, 'page errors').toEqual([]);
  // The release asked for is the one the page loaded.
  const release = REAL_RELEASE_DIR ? getRealReleaseId() : 'fixture-0001';
  expect(log.requests.some((u) => u.startsWith(`${base.origin}${base.path}data/${release}/`))).toBe(true);
}

async function visit(page: Page, base: Base, hash: string, ready: string) {
  await page.goto(`${base.origin}${base.path}#/${hash}`);
  await expect(page.getByTestId(ready).first()).toBeVisible({ timeout: 20_000 });
}

async function download(page: Page, testId: string) {
  // The map's files sit in the Download menu (UX-05).
  if (/^(download-(year|series|metadata)|export-map-)/.test(testId)) await openDownloads(page);
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId(testId).click()]);
  expect(statSync(await file.path()).size, `${testId} download`).toBeGreaterThan(100);
}

async function exportImages(page: Page, prefix: string) {
  await download(page, `${prefix}-svg`);
  await download(page, `${prefix}-png`);
}

const MAIZE = 'faostat.qcl.56.5510';

const TOURS: Record<string, (page: Page, base: Base) => Promise<void>> = {
  'interactive map, globe, and exports': async (page, base) => {
    await visit(page, base, `agriculture?v=1&i=${MAIZE}`, 'map-legend');
    await expect(page.getByTestId('gl-map')).toHaveAttribute('data-ready', 'true', { timeout: 25_000 });
    await page.getByTestId('map-proj-globe').click();
    await expect(page.getByTestId('gl-map')).toHaveAttribute('data-projection', 'globe');
    await page.getByTestId('map-proj-flat').click();
    await expect(page.getByTestId('gl-map')).toHaveAttribute('data-projection', 'flat');
    await page.getByTestId('gl-map').hover();
    await exportImages(page, 'export-map');
    await download(page, 'download-year');
    await download(page, 'download-metadata');
    await page.getByTestId('reproduce-toggle').click();
    await download(page, 'reproduce-dl-period-csv');
    await download(page, 'reproduce-dl-metadata-json');
    await visit(page, base, `agriculture/m49:854?v=1&i=${MAIZE}`, 'trend-chart');
    await page.getByTestId('trend-chart').hover();
    await exportImages(page, 'export-trend');
  },
  'compare charts, split maps, and stories': async (page, base) => {
    await visit(page, base, 'compare/m49:854?v=1&cmp=m49:854,m49:384&i=faostat.tcl.15.5610', 'compare-chart');
    await page.getByTestId('compare-chart').hover();
    await exportImages(page, 'export-compare-chart');
    await download(page, 'download-compare');
    await visit(page, base, 'compare?v=1&p=2023&sx=faostat.sdgb.24027-_T.6121&sy=faostat.rl.6690.5110', 'scatter-chart');
    // Open an item tooltip too: ECharts writes tooltips as HTML.
    const chart = page.getByTestId('scatter-chart');
    await chart.scrollIntoViewIfNeeded();
    await expect(async () => {
      const dot = await chart.evaluate((el) => {
        const found = [...el.querySelectorAll('path')].map((p) => p.getBoundingClientRect()).find((r) => r.width > 8 && r.width < 13 && r.height > 8 && r.height < 13);
        return found ? { x: found.x + found.width / 2, y: found.y + found.height / 2 } : null;
      });
      if (!dot) throw new Error('no scatter point found');
      await page.mouse.move(0, 0);
      await page.mouse.move(dot.x, dot.y);
      await expect(chart.locator('strong')).toBeVisible({ timeout: 1_000 });
    }).toPass();
    await exportImages(page, 'export-scatter-chart');
    await download(page, 'download-scatter');
    await visit(page, base, `compare?v=1&i=${MAIZE}&i2=${MAIZE}&p=2023`, 'split-maps');
    await exportImages(page, 'export-split-left');
    await visit(page, base, 'compare/m49:854?v=1&c=15&story=production-trade-food-security', 'compare-stories');
  },
  'trade, food security, climate, and playback': async (page, base) => {
    await visit(page, base, 'trade/m49:854?v=1&i=faostat.tcl.15.5610', 'map-legend');
    await visit(page, base, 'trade?v=1&i=faostat.fbs.2511.5511', 'period-play');
    await page.getByTestId('period-prev').click();
    await page.getByTestId('period-prev').click();
    const before = await page.getByTestId('period-value').innerText();
    await page.getByTestId('period-play').click();
    await expect(page.getByTestId('period-value')).not.toHaveText(before, { timeout: 6_000 });
    await visit(page, base, 'food-security/m49:854?v=1&i=faostat.fs.210041.6121', 'trend-chart');
    await visit(page, base, 'climate?v=1&i=faostat.et.7020.7271', 'map-legend');
    await visit(page, base, 'climate?v=1&lang=fr&i=faostat.et.7020.7271', 'map-legend');
  },
  'overview, profile, catalogue, gallery, and build': async (page, base) => {
    await visit(page, base, 'overview?v=1', 'headlines');
    await visit(page, base, 'profile/m49:854?v=1', 'profile-heading');
    await visit(page, base, 'catalogue?v=1', 'catalogue-module');
    await visit(page, base, 'catalogue/faostat.qcl.56.5412?v=1', 'catalogue-series-detail');
    await visit(page, base, 'build?v=1', 'build-module');
    await visit(page, base, 'catalogue/examples?v=1', 'gallery-module');
    await expect(page.getByTestId('gallery-module')).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
    const hrefs = await page.locator('a[data-testid^="gallery-open-"]').evaluateAll((links) => links.map((a) => a.getAttribute('href') ?? ''));
    expect(hrefs.length).toBeGreaterThanOrEqual(5);
    for (const href of hrefs) {
      await page.goto(`${base.origin}${base.path}${href}`);
      await expect(page.locator('main')).toBeVisible();
      await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 20_000 });
    }
  },
};

test.describe('security of the production build', () => {
  test.beforeEach(async ({ page }) => {
    // The fixture release is routed by default (tests/e2e/data.ts); a named real release replaces it.
    if (REAL_RELEASE_DIR) await serveRealRelease(page);
  });

  for (const base of BASES) {
    test.describe(base.name, () => {
      test('T-SEC-02: the built page carries the policy, with the hash of its exact inline script bytes', async ({ page }) => {
        const bytes = readFileSync(join(base.dist, 'index.html'));
        const start = bytes.indexOf('<script>') + '<script>'.length;
        const script = bytes.subarray(start, bytes.indexOf('</script>', start));
        const hash = `'sha256-${createHash('sha256').update(script).digest('base64')}'`;
        const html = bytes.toString('utf8');
        expect(html).not.toContain('\r');
        expect(inlineScripts(html)).toEqual([script.toString('utf8')]);
        expect(scriptHash(script.toString('utf8'))).toBe(hash);
        await page.goto(`${base.origin}${base.path}`);
        await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', policy([hash]));
      });

      test('T-SEC-02: a stored dark theme is applied by the inline script before the app loads', async ({ page, context }) => {
        const log = await record(context, page);
        await context.addInitScript(() => localStorage.setItem('agrinexus.theme', 'dark'));
        await page.route('**/assets/index-*.js', (route) => route.abort());
        await page.goto(`${base.origin}${base.path}`);
        expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
        await expect(page.locator('#root > *')).toHaveCount(0);
        expect(log.violations).toEqual([]);
      });

      test('T-SEC-02: the policy is enforced (an injected script, style, and outside fetch are refused)', async ({ page, context }) => {
        const log = await record(context, page);
        await visit(page, base, 'overview?v=1', 'headlines');
        const injected = await page.evaluate(async () => {
          const script = document.createElement('script');
          script.textContent = 'window.__injected = true';
          document.head.append(script);
          document.body.insertAdjacentHTML('beforeend', '<p style="color: red">probe</p>');
          await fetch('https://example.invalid/probe').catch(() => null);
          return (window as unknown as { __injected?: boolean }).__injected ?? false;
        });
        expect(injected).toBe(false);
        for (const directive of ['script-src-elem', 'style-src-attr', 'connect-src']) {
          await expect.poll(() => log.violations.some((v) => v.startsWith(directive)), { message: directive }).toBe(true);
        }
        expect(external(log, base.origin)).toEqual([]);
      });

      test('T-SEC-02: an SVG drawn to PNG keeps its inline styles under the policy', async ({ page }) => {
        await page.goto(`${base.origin}${base.path}`);
        const pixel = await page.evaluate(async () => {
          const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" style="fill:#ff0000"/></svg>';
          const img = new Image();
          img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
          await img.decode();
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 10;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0);
          return [...(ctx?.getImageData(5, 5, 1, 1).data ?? [])];
        });
        expect(pixel).toEqual([255, 0, 0, 255]);
      });

      test('T-SEC-03: the request log sees requests made inside a worker', async ({ page, context }) => {
        const log = await record(context, page);
        await context.route('**/__probe-worker.js', (route) =>
          route.fulfill({ contentType: 'text/javascript', body: "fetch('./__probe-from-worker').finally(() => postMessage('done'))" }),
        );
        await page.goto(`${base.origin}${base.path}`);
        await page.evaluate(
          () =>
            new Promise((resolve) => {
              new Worker('./__probe-worker.js').onmessage = resolve;
            }),
        );
        expect(log.requests).toContain(`${base.origin}${base.path}__probe-from-worker`);
      });

      for (const theme of ['light', 'dark'] as const) {
        for (const [name, tour] of Object.entries(TOURS)) {
          test(`T-SEC-02 and T-SEC-03: ${name}, ${theme} theme: no violation and no external request`, async ({ page, context }) => {
            const log = await record(context, page);
            await context.addInitScript((value) => localStorage.setItem('agrinexus.theme', value), theme);
            await tour(page, base);
            expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(theme);
            await expectClean(page, log, base);
          });
        }
      }
    });
  }
});
