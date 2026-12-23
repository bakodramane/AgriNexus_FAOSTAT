// Repeatable performance profiles (R-PERF, BUILD_BRIEF 9.1). Serves dist/ and one release the way
// GitHub Pages does (gzip, `Cache-Control: max-age=600`, ETags), opens the agriculture map in
// Chromium with network and CPU throttling, and records cold and warm time to a usable map,
// transferred bytes by class, CPU time, JS heap, and the filter response on cached slices.
//
//   npm run build && npm run perf -- --release 2026-12-qcl-cereals-1 [--releases releases]
//       [--profile mid-tier|desktop|all] [--runs 5] [--out perf.json] [--route '/#/agriculture?v=1']
//       [--manifest-only] [--dense-only] [--memory-only]
//
// --dense-only measures the densest bilateral page and repeats its stress pass --runs times, and nothing
// else. --memory-only times nothing: it opens each page in a browser of its own and reads the peak
// working set of the browser's processes (Windows and Linux).
//
// A release without bilateral TM (D-123) is measured as the app shows it: the Trade routes are ready
// when the national map and the owner action 12 notice are both drawn, and every measure that needs TM
// is listed in the report's notApplicable, never timed.
//
// --route is the page measured (default: the agriculture map). Its series needs two periods or more,
// so that the filter step can move the period slider.
//
// The pointer names the release entry when the release has one (contracts 1.9.0, ADR 0006), as the
// release builder writes it. --manifest-only leaves the entry out, so the app loads the complete manifest
// and reads shards for the profile, as for a release built before 1.9.0: the "before" of a comparison.
//
// The release is read from disk and never copied into dist/. Exit status 1 when a budget fails.
/* global document, requestAnimationFrame, HTMLInputElement, HTMLSelectElement -- used only inside page.evaluate, which runs in the browser */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { cpus, platform, release as osRelease, totalmem } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import { BUDGETS, bytesByClass, percentile, PROFILES, shellAssetsOf, verdicts } from './perf/stats.mjs';

// The waits below are evaluated inside the page, which the app's Content Security Policy refuses
// (no 'unsafe-eval'). Only this profiler's contexts set the policy aside; the published page is
// unchanged, and tests/e2e/security.spec.ts checks it with the policy in force.
const BYPASS_CSP = true;

const { values: args } = parseArgs({
  options: {
    release: { type: 'string' },
    releases: { type: 'string', default: 'releases' },
    profile: { type: 'string', default: 'all' },
    runs: { type: 'string', default: '5' },
    out: { type: 'string' },
    route: { type: 'string', default: '/#/agriculture?v=1' },
    'manifest-only': { type: 'boolean', default: false },
    'dense-only': { type: 'boolean', default: false },
    'memory-only': { type: 'boolean', default: false },
  },
});

const DIST = resolve('dist');
const RELEASES = resolve(args.releases);
const runs = Number.parseInt(args.runs, 10);
if (!existsSync(join(DIST, 'index.html'))) fail('dist/index.html not found: run `npm run build` first (with the default base "/").');
if (!args.release) fail('name the release to load with --release <id> (a directory under --releases).');
const manifestPath = join(RELEASES, args.release, 'manifest.json');
if (!existsSync(manifestPath)) fail(`${manifestPath} not found.`);
if (!Number.isInteger(runs) || runs < 1) fail('--runs must be a positive whole number.');
const profileNames = args.profile === 'all' ? Object.keys(PROFILES) : [args.profile];
for (const p of profileNames) if (!PROFILES[p]) fail(`unknown profile ${p}; use ${Object.keys(PROFILES).join(', ')}, or all.`);

function fail(message) {
  console.error(`perf: ${message}`);
  process.exit(2);
}

// --- Static server, as GitHub Pages serves the site -------------------------------------------

const manifestBytes = readFileSync(manifestPath);
const manifest = JSON.parse(manifestBytes.toString('utf8'));
const entryPath = join(RELEASES, args.release, 'entry.json');
const withEntry = existsSync(entryPath) && !args['manifest-only'];
const pointer = Buffer.from(
  JSON.stringify({
    schema_family_version: manifest.schema_family_version,
    release_id: manifest.release_id,
    synthetic: manifest.synthetic,
    manifest: `${manifest.release_id}/manifest.json`,
    manifest_sha256: createHash('sha256').update(manifestBytes).digest('hex'),
    ...(withEntry
      ? { entry: `${manifest.release_id}/entry.json`, entry_sha256: createHash('sha256').update(readFileSync(entryPath)).digest('hex') }
      : {}),
  }),
);

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.map': 'application/json' };
const gzipCache = new Map();

function resolveFile(pathname) {
  if (pathname.startsWith('/data/')) {
    const rel = decodeURIComponent(pathname.slice('/data/'.length));
    if (rel === 'current.json') return { body: pointer, key: 'pointer' };
    const file = resolve(RELEASES, rel);
    return file.startsWith(RELEASES + sep) && existsSync(file) && statSync(file).isFile() ? { file } : null;
  }
  const file = resolve(DIST, `.${decodeURIComponent(pathname === '/' ? '/index.html' : pathname)}`);
  return file.startsWith(DIST + sep) && existsSync(file) && statSync(file).isFile() ? { file } : null;
}

const server = createServer((req, res) => {
  const { pathname } = new URL(req.url ?? '/', 'http://localhost');
  const found = resolveFile(pathname);
  if (!found) {
    res.writeHead(404).end('not found');
    return;
  }
  const key = found.key ?? found.file;
  const raw = found.body ?? readFileSync(found.file);
  const etag = `"${createHash('sha1').update(raw).digest('hex')}"`;
  const headers = { 'Content-Type': TYPES[extname(found.file ?? '.json')] ?? 'application/octet-stream', 'Cache-Control': 'max-age=600', ETag: etag, Vary: 'Accept-Encoding' };
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, headers).end();
    return;
  }
  if (/\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
    let gz = gzipCache.get(key);
    if (!gz || gz.etag !== etag) {
      gz = { etag, body: gzipSync(raw, { level: 6 }) };
      gzipCache.set(key, gz);
    }
    res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', 'Content-Length': gz.body.length }).end(gz.body);
    return;
  }
  res.writeHead(200, { ...headers, 'Content-Length': raw.length }).end(raw);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const origin = `http://127.0.0.1:${server.address().port}`;
const shellAssets = shellAssetsOf(readFileSync(join(DIST, 'index.html'), 'utf8'));

// --- Browser -------------------------------------------------------------------------------------

const fallback = process.env.PW_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';
const executablePath = process.env.PW_USE_BUNDLED ? undefined : existsSync(fallback) ? fallback : undefined;
const browser = await chromium.launch(executablePath ? { executablePath } : {});

/** Detect the WebGL renderer string (hardware GPU vs SwiftShader software rendering). */
async function detectWebglRenderer() {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  const renderer = await p.evaluate(() => {
    const c = document.createElement('canvas');
    const g = c.getContext('webgl2') || c.getContext('webgl');
    if (!g) return null;
    const ext = g.getExtension('WEBGL_debug_renderer_info');
    return ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER);
  });
  await ctx.close();
  return typeof renderer === 'string' ? renderer : null;
}
const webglRenderer = await detectWebglRenderer();

const ROUTE = args.route;
if (!ROUTE.startsWith('/#/')) fail('--route must be an app route starting with /#/.');
const IS_PROFILE_ROUTE = ROUTE.startsWith('/#/profile');
const IS_SCATTER_ROUTE = ROUTE.startsWith('/#/compare') && /[?&]sx=/.test(ROUTE) && /[?&]sy=/.test(ROUTE);
const IS_STORY_ROUTE = ROUTE.startsWith('/#/compare') && /[?&]story=/.test(ROUTE);
const IS_GALLERY_ROUTE = ROUTE.startsWith('/#/catalogue/examples') || (ROUTE.startsWith('/#/catalogue') && /[?&]cv=examples/.test(ROUTE));
const IS_CATALOGUE_ROUTE = ROUTE.startsWith('/#/catalogue') && !IS_GALLERY_ROUTE;
const IS_BUILD_ROUTE = ROUTE.startsWith('/#/build');
const IS_CUSTOM_ROUTE = IS_PROFILE_ROUTE || IS_SCATTER_ROUTE || IS_STORY_ROUTE || IS_GALLERY_ROUTE || IS_CATALOGUE_ROUTE || IS_BUILD_ROUTE;

/** Resolves with performance.now() once the map and its table are drawn. */
const USABLE = `(() => {
  const table = document.querySelector('[data-testid="values-table"]');
  const gl = document.querySelector('[data-testid="gl-map"][data-ready="true"]');
  const svg = document.querySelector('[data-testid="svg-map"] path[data-feature]');
  if (!table || !(gl || svg)) return false;
  return { at: performance.now(), renderer: gl ? 'interactive' : 'simple' };
})()`;

/** Resolves with performance.now() once the profile and its climate section are both ready. */
const PROFILE_READY = `(() => {
  const profile = document.querySelector('[data-testid="profile"][aria-busy="false"]');
  if (!profile) return false;
  const climate = document.querySelector('[data-testid="profile-section-climate"]');
  if (climate && climate.getAttribute('aria-busy') !== 'false') return false;
  return performance.now();
})()`;

/** Resolves with performance.now() once the Compare scatter chart and table are rendered. */
const SCATTER_READY = `(() => {
  const root = document.querySelector('[data-testid="compare-scatter"]');
  const svg = document.querySelector('[data-testid="scatter-chart"] svg');
  const table = document.querySelector('[data-testid="scatter-table"] tbody tr');
  if (!root || !svg || !table) return false;
  return performance.now();
})()`;

/** Resolves with performance.now() once the Compare story preset has finished loading and rendered its statements. */
const STORY_READY = `(() => {
  const root = document.querySelector('[data-testid="compare-stories"][aria-busy="false"]');
  const items = document.querySelectorAll('[data-testid="story-statements"] > li');
  if (!root || items.length === 0) return false;
  return performance.now();
})()`;

/** Resolves with performance.now() once the Data Catalogue (series or domains tab) and universal search index are ready. */
const CATALOGUE_READY = `(() => {
  const root = document.querySelector('[data-testid="catalogue-module"]');
  const search = document.querySelector('[data-testid="universal-search-input"]');
  const items = document.querySelectorAll('[data-testid="catalogue-series-groups"] li, [data-testid="catalogue-domain-list"] li');
  if (!root || !search || search.hasAttribute('disabled') || items.length === 0) return false;
  return performance.now();
})()`;

/** Resolves with performance.now() once the Data Catalogue Domains tab and universal search index are ready. */
const CATALOGUE_DOMAINS_READY = `(() => {
  const root = document.querySelector('[data-testid="catalogue-module"]');
  const search = document.querySelector('[data-testid="universal-search-input"]');
  const domains = document.querySelectorAll('[data-testid="catalogue-domain-list"] > li, [data-testid^="catalogue-domain-"]');
  if (!root || !search || search.hasAttribute('disabled') || domains.length === 0) return false;
  return performance.now();
})()`;

/** Resolves with performance.now() once the Example Gallery has loaded live figures for all six examples. */
const GALLERY_READY = `(() => {
  const root = document.querySelector('[data-testid="gallery-module"][aria-busy="false"]');
  if (!root) return false;
  const cards = root.querySelectorAll('[data-testid^="gallery-example-"]');
  return cards.length === 6 ? performance.now() : false;
})()`;

/** Resolves with performance.now() once the Build with FAOSTAT hub and all three recipe cards are rendered. */
const BUILD_READY = `(() => {
  const root = document.querySelector('[data-testid="build-module"]');
  if (!root) return false;
  const cards = root.querySelectorAll('[data-testid^="build-recipe-"]');
  return cards.length >= 3 ? performance.now() : false;
})()`;

async function throttle(cdp, profile) {
  await cdp.send('Network.enable');
  await cdp.send('Performance.enable');
  if (profile.downloadKbps > 0) {
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: profile.latencyMs,
      downloadThroughput: (profile.downloadKbps * 1024) / 8,
      uploadThroughput: (profile.uploadKbps * 1024) / 8,
    });
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.cpuSlowdown });
}

function recordRequests(cdp) {
  const urls = new Map();
  const requests = [];
  cdp.on('Network.responseReceived', (e) => urls.set(e.requestId, { url: e.response.url, status: e.response.status, fromCache: e.response.fromDiskCache || e.response.fromMemoryCache }));
  cdp.on('Network.loadingFinished', (e) => {
    const r = urls.get(e.requestId);
    if (r && r.url.startsWith(origin)) requests.push({ path: new URL(r.url).pathname, status: r.status, bytes: e.encodedDataLength, fromCache: r.fromCache });
  });
  return requests;
}

async function metrics(cdp) {
  const { metrics: list } = await cdp.send('Performance.getMetrics');
  const get = (name) => list.find((m) => m.name === name)?.value ?? null;
  return { taskMs: Math.round((get('TaskDuration') ?? 0) * 1000), scriptMs: Math.round((get('ScriptDuration') ?? 0) * 1000), heapUsedBytes: get('JSHeapUsedSize') };
}

async function waitUsable(page) {
  const handle = await page.waitForFunction(USABLE, null, { polling: 'raf', timeout: 120_000 });
  return handle.jsonValue();
}

/**
 * Where WebGL works, the simple map stands in while the interactive one loads; this is the time at
 * which the interactive map has drawn its fills (null without WebGL).
 */
async function waitInteractive(page) {
  if ((await page.locator('[data-testid="map-interactive"]').count()) === 0) return null;
  const handle = await page.waitForFunction(
    `document.querySelector('[data-testid="gl-map"][data-ready="true"]') ? performance.now() : false`,
    null,
    { polling: 'raf', timeout: 120_000 },
  );
  return Math.round(await handle.jsonValue());
}

/**
 * Moves the period slider several times among the latest periods, all in the cached newest shard;
 * each response is timed from the input event to the next painted frame after the map heading shows
 * the new period. A missing slider is an error: a silent empty measurement would read as a pass.
 */
async function filterResponses(page) {
  const found = await page.evaluate(async () => {
    const slider = document.querySelector('[data-testid="period-slider"]');
    if (!slider) return null;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    const last = Number(slider.max);
    if (!(last >= 1)) return 'one-period';
    const choices = Array.from({ length: Math.min(6, last + 1) }, (_, i) => last - i);
    const frame = () => new Promise((ok) => requestAnimationFrame(() => ok()));
    const heading = () => document.querySelector('#ind-map')?.textContent ?? '';
    const out = [];
    for (const index of [...choices.slice(1), ...choices.slice(0, 1)]) {
      const before = slider.getAttribute('aria-valuetext');
      const start = performance.now();
      setValue.call(slider, String(index));
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      for (;;) {
        const label = slider.getAttribute('aria-valuetext') ?? '';
        if (label !== before && heading().includes(label)) break;
        if (performance.now() - start > 10_000) return 'no-response';
        await frame();
      }
      await frame();
      out.push(Math.round(performance.now() - start));
    }
    return out;
  });
  if (found === null) throw new Error('perf: the period slider was not found; update the filter step to the current view.');
  if (found === 'one-period') throw new Error(`perf: the series on ${ROUTE} has one period, so the filter step has nothing to move; pass --route with a series that has two or more.`);
  if (found === 'no-response') throw new Error('perf: the map did not show the new period within 10 s of moving the slider.');
  return found;
}

/**
 * Steps period playback controls (previous/next buttons) across cached periods (M5-10, P-SH-08),
 * timing each click to the next painted frame after both the map heading and table caption update.
 */
async function playbackStepResponses(page) {
  const found = await page.evaluate(async () => {
    const prev = document.querySelector('[data-testid="period-prev"]');
    const next = document.querySelector('[data-testid="period-next"]');
    const output = document.querySelector('[data-testid="period-value"]');
    if (!prev || !next || !output) return null;
    const frame = () => new Promise((ok) => requestAnimationFrame(() => ok()));
    const heading = () => document.querySelector('#ind-map')?.textContent ?? '';
    const caption = () => document.querySelector('[data-testid="values-table"] caption')?.textContent ?? '';
    const out = [];
    for (const btn of [prev, prev, prev, next, next, next]) {
      if (btn.disabled) continue;
      const before = (output.textContent ?? '').trim();
      const start = performance.now();
      btn.click();
      for (;;) {
        const label = (output.textContent ?? '').trim();
        if (label && label !== before && heading().includes(label) && caption().includes(label)) break;
        if (performance.now() - start > 10_000) return 'no-response';
        await frame();
      }
      await frame();
      out.push(Math.round(performance.now() - start));
    }
    return out;
  });
  if (found === 'no-response') throw new Error('perf: playback step did not update map and table within 10 s.');
  return found ?? [];
}

/**
 * Steps the scatter period selector across up to 6 cached periods, measuring each change from the
 * change event to the next painted frame after the matched-period text updates.
 */
async function scatterFilterResponses(page) {
  const found = await page.evaluate(async () => {
    const sel = document.querySelector('[data-testid="scatter-period"]');
    if (!sel || !(sel instanceof HTMLSelectElement)) return null;
    const values = Array.from(sel.options, (o) => o.value).slice(0, 6);
    if (values.length < 2) return 'one-period';
    const setValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
    const frame = () => new Promise((ok) => requestAnimationFrame(() => ok()));
    const periodEl = () => document.querySelector('[data-testid="scatter-matched-period"]')?.textContent ?? '';
    const out = [];
    for (const value of [...values.slice(1), values[0]]) {
      const before = periodEl();
      const start = performance.now();
      setValue.call(sel, value);
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      for (;;) {
        const after = periodEl();
        if (after && after !== before) break;
        if (performance.now() - start > 10_000) return 'no-response';
        await frame();
      }
      await frame();
      out.push(Math.round(performance.now() - start));
    }
    return out;
  });
  if (found === null) throw new Error('perf: the scatter period selector was not found.');
  if (found === 'one-period') return [];
  if (found === 'no-response') throw new Error('perf: the scatter plot did not update within 10 s of changing the period.');
  return found;
}

async function storyInteractionResponses(page) {
  return page.evaluate(async () => {
    const frame = () => new Promise((ok) => requestAnimationFrame(() => ok()));
    const redSel = document.querySelector('[data-testid="story-reduction"]');
    const out = [];
    if (redSel) {
      const setValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
      for (const val of ['50', '10', '100', '25']) {
        const before = document.querySelector('[data-testid="story-statement-hypothetical-exposure"]')?.textContent ?? '';
        const start = performance.now();
        setValue.call(redSel, val);
        redSel.dispatchEvent(new Event('change', { bubbles: true }));
        for (;;) {
          const after = document.querySelector('[data-testid="story-statement-hypothetical-exposure"]')?.textContent ?? '';
          if (after && after !== before) break;
          if (performance.now() - start > 10_000) break;
          await frame();
        }
        await frame();
        out.push(Math.round(performance.now() - start));
      }
    }
    return out;
  });
}

async function buildInteractionResponses(page) {
  const filter = await page.evaluate(async () => {
    const frame = () => new Promise((ok) => requestAnimationFrame(() => ok()));
    const ids = ['recipe-python-ci', 'recipe-r-ci', 'recipe-typescript-ci', 'template-series-register', 'template-reconciliation-log', 'recipe-python-manual'];
    const out = [];
    for (const id of ids) {
      const btn = document.querySelector(`[data-testid="build-copy-${id}"]`);
      if (!btn) return null;
      const start = performance.now();
      btn.click();
      for (;;) {
        if (btn.textContent?.trim() === 'Copied') break;
        if (performance.now() - start > 10_000) return 'no-response';
        await frame();
      }
      await frame();
      out.push(Math.round(performance.now() - start));
    }
    return out;
  });
  if (filter === null) throw new Error('perf: build copy buttons not found.');
  if (filter === 'no-response') throw new Error('perf: build copy button did not update within 10 s.');
  return filter;
}

async function galleryInteractionResponses(page) {
  const filter = await page.evaluate(async () => {
    const frame = () => new Promise((ok) => requestAnimationFrame(() => ok()));
    const steps = [
      { id: 'gallery-filter-thematic', expectCount: 4 },
      { id: 'gallery-filter-cross-theme', expectCount: 2 },
      { id: 'gallery-filter-all', expectCount: 6 },
      { id: 'gallery-filter-thematic', expectCount: 4 },
      { id: 'gallery-filter-cross-theme', expectCount: 2 },
      { id: 'gallery-filter-all', expectCount: 6 },
    ];
    const out = [];
    for (const s of steps) {
      const btn = document.querySelector(`[data-testid="${s.id}"]`);
      if (!btn) return null;
      const start = performance.now();
      btn.click();
      for (;;) {
        const cards = document.querySelectorAll('[data-testid^="gallery-example-"]');
        if (cards.length === s.expectCount) break;
        if (performance.now() - start > 10_000) return 'no-response';
        await frame();
      }
      await frame();
      out.push(Math.round(performance.now() - start));
    }
    return out;
  });
  if (filter === null) throw new Error('perf: gallery filter buttons not found.');
  if (filter === 'no-response') throw new Error('perf: gallery filter did not update within 10 s.');
  return filter;
}

async function catalogueSearchResponses(page) {
  const filter = await page.evaluate(async () => {
    const input = document.querySelector('[data-testid="universal-search-input"]');
    if (!input || !(input instanceof HTMLInputElement)) return null;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    const frame = () => new Promise((ok) => requestAnimationFrame(() => ok()));
    const queries = ["cote d'ivoire", 'ble', 'wheat', 'tm', '854', 'maize'];
    const out = [];
    input.focus();
    for (const q of queries) {
      const before = document.querySelector('[data-testid="universal-search-results"]')?.textContent ?? '';
      const start = performance.now();
      setValue.call(input, q);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      for (;;) {
        const list = document.querySelector('[data-testid="universal-search-results"]');
        const text = list?.textContent ?? '';
        if (list && text && text !== before) break;
        if (performance.now() - start > 10_000) return 'no-response';
        await frame();
      }
      await frame();
      out.push(Math.round(performance.now() - start));
    }
    return out;
  });
  if (filter === null) throw new Error('perf: universal search input not found on catalogue route.');
  if (filter === 'no-response') throw new Error('perf: universal search did not update within 10 s.');
  return filter;
}

async function profileRun(name, profile, index) {
  const context = await browser.newContext({ viewport: profile.viewport, locale: 'en-GB', bypassCSP: BYPASS_CSP });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await throttle(cdp, profile);
  const coldRequests = recordRequests(cdp);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(`${origin}${ROUTE}`);
  if (IS_PROFILE_ROUTE) {
    const coldAt = await (await page.waitForFunction(PROFILE_READY, null, { polling: 'raf', timeout: 120_000 })).jsonValue();
    const coldMetrics = await metrics(cdp);
    const coldBytes = bytesByClass(coldRequests, shellAssets);
    const coldList = coldRequests.map((r) => ({ ...r }));
    const coldShardRequests = coldList.filter((r) => /\/data\/[^/]+\/shards\//.test(r.path)).length;
    const coldGtShardRequests = coldList.filter((r) => /\/data\/[^/]+\/shards\/faostat\.gt\./.test(r.path)).length;

    coldRequests.length = 0;
    await page.reload();
    const warmAt = await (await page.waitForFunction(PROFILE_READY, null, { polling: 'raf', timeout: 120_000 })).jsonValue();
    const warmBytes = bytesByClass(coldRequests, shellAssets);
    const warmMetrics = await metrics(cdp);
    await context.close();
    if (errors.length) console.warn(`perf: page errors in ${name} run ${index + 1}: ${errors.join('; ')}`);
    return {
      coldMs: Math.round(coldAt),
      warmMs: Math.round(warmAt),
      coldInteractiveMs: null,
      warmInteractiveMs: null,
      firstRenderer: 'profile',
      coldBytes,
      warmBytes,
      coldRequests: coldList,
      coldShardRequests,
      coldGtShardRequests,
      filterMs: [],
      filterSimpleMs: [],
      coldMetrics,
      warmMetrics,
      errors,
    };
  }
  if (IS_SCATTER_ROUTE) {
    const coldAt = await (await page.waitForFunction(SCATTER_READY, null, { polling: 'raf', timeout: 120_000 })).jsonValue();
    const coldMetrics = await metrics(cdp);
    const coldBytes = bytesByClass(coldRequests, shellAssets);
    const coldList = coldRequests.map((r) => ({ ...r }));

    coldRequests.length = 0;
    await page.reload();
    const warmAt = await (await page.waitForFunction(SCATTER_READY, null, { polling: 'raf', timeout: 120_000 })).jsonValue();
    const warmBytes = bytesByClass(coldRequests, shellAssets);
    const filter = await scatterFilterResponses(page);
    if (filter.length === 0) throw new Error(`perf: the scatter pair on ${ROUTE} has one matched period; pick a pair with two or more.`);
    const warmMetrics = await metrics(cdp);
    await context.close();
    if (errors.length) console.warn(`perf: page errors in ${name} run ${index + 1}: ${errors.join('; ')}`);
    return {
      coldMs: Math.round(coldAt),
      warmMs: Math.round(warmAt),
      coldInteractiveMs: null,
      warmInteractiveMs: null,
      firstRenderer: 'scatter',
      coldBytes,
      warmBytes,
      coldRequests: coldList,
      filterMs: filter,
      filterSimpleMs: filter,
      coldMetrics,
      warmMetrics,
      errors,
    };
  }
  if (IS_STORY_ROUTE) {
    const coldAt = await (await page.waitForFunction(STORY_READY, null, { polling: 'raf', timeout: 120_000 })).jsonValue();
    const coldMetrics = await metrics(cdp);
    const coldBytes = bytesByClass(coldRequests, shellAssets);
    const coldList = coldRequests.map((r) => ({ ...r }));
    const coldShardRequests = coldList.filter((r) => /\/data\/[^/]+\/shards\//.test(r.path)).length;

    coldRequests.length = 0;
    await page.reload();
    const warmAt = await (await page.waitForFunction(STORY_READY, null, { polling: 'raf', timeout: 120_000 })).jsonValue();
    const warmBytes = bytesByClass(coldRequests, shellAssets);
    // Measure cached filter response on story reduction selector (Preset 5) or preset tabs (cached index/latest).
    const filter = await storyInteractionResponses(page);
    const warmMetrics = await metrics(cdp);
    await context.close();
    if (errors.length) console.warn(`perf: page errors in ${name} run ${index + 1}: ${errors.join('; ')}`);
    return {
      coldMs: Math.round(coldAt),
      warmMs: Math.round(warmAt),
      coldInteractiveMs: null,
      warmInteractiveMs: null,
      firstRenderer: 'story',
      coldBytes,
      warmBytes,
      coldRequests: coldList,
      coldShardRequests,
      filterMs: filter,
      filterSimpleMs: filter,
      coldMetrics,
      warmMetrics,
      errors,
    };
  }
  if (IS_BUILD_ROUTE) {
    const coldAt = await (await page.waitForFunction(BUILD_READY, null, { polling: 'raf', timeout: 120_000 })).jsonValue();
    const coldMetrics = await metrics(cdp);
    const coldBytes = bytesByClass(coldRequests, shellAssets);
    const coldList = coldRequests.map((r) => ({ ...r }));

    coldRequests.length = 0;
    await page.reload();
    const warmAt = await (await page.waitForFunction(BUILD_READY, null, { polling: 'raf', timeout: 120_000 })).jsonValue();
    const warmBytes = bytesByClass(coldRequests, shellAssets);

    const filter = await buildInteractionResponses(page);
    const warmMetrics = await metrics(cdp);
    await context.close();
    if (errors.length) console.warn(`perf: page errors in ${name} run ${index + 1}: ${errors.join('; ')}`);
    return {
      coldMs: Math.round(coldAt),
      warmMs: Math.round(warmAt),
      coldInteractiveMs: null,
      warmInteractiveMs: null,
      firstRenderer: 'build',
      coldBytes,
      warmBytes,
      coldRequests: coldList,
      filterMs: filter,
      filterSimpleMs: filter,
      coldMetrics,
      warmMetrics,
      errors,
    };
  }
  if (IS_GALLERY_ROUTE) {
    const coldAt = await (await page.waitForFunction(GALLERY_READY, null, { polling: 'raf', timeout: 120_000 })).jsonValue();
    const coldMetrics = await metrics(cdp);
    const coldBytes = bytesByClass(coldRequests, shellAssets);
    const coldList = coldRequests.map((r) => ({ ...r }));

    coldRequests.length = 0;
    await page.reload();
    const warmAt = await (await page.waitForFunction(GALLERY_READY, null, { polling: 'raf', timeout: 120_000 })).jsonValue();
    const warmBytes = bytesByClass(coldRequests, shellAssets);

    const filter = await galleryInteractionResponses(page);
    const warmMetrics = await metrics(cdp);
    await context.close();
    if (errors.length) console.warn(`perf: page errors in ${name} run ${index + 1}: ${errors.join('; ')}`);
    return {
      coldMs: Math.round(coldAt),
      warmMs: Math.round(warmAt),
      coldInteractiveMs: null,
      warmInteractiveMs: null,
      firstRenderer: 'gallery',
      coldBytes,
      warmBytes,
      coldRequests: coldList,
      filterMs: filter,
      filterSimpleMs: filter,
      coldMetrics,
      warmMetrics,
      errors,
    };
  }
  if (IS_CATALOGUE_ROUTE) {
    const coldAt = await (await page.waitForFunction(CATALOGUE_READY, null, { polling: 'raf', timeout: 120_000 })).jsonValue();
    const searchIndexBuildMs = await page.evaluate(() => {
      const v = document.querySelector('[data-testid="universal-search"]')?.getAttribute('data-build-ms');
      return v !== null && v !== undefined ? Number(v) : null;
    });
    const coldMetrics = await metrics(cdp);
    const coldBytes = bytesByClass(coldRequests, shellAssets);
    const coldList = coldRequests.map((r) => ({ ...r }));

    coldRequests.length = 0;
    await page.reload();
    const warmAt = await (await page.waitForFunction(CATALOGUE_READY, null, { polling: 'raf', timeout: 120_000 })).jsonValue();
    const warmBytes = bytesByClass(coldRequests, shellAssets);

    // Measure universal search combobox response across 6 accent/code/text queries (< 300 ms p95 budget).
    const filter = await catalogueSearchResponses(page);
    const warmMetrics = await metrics(cdp);
    await context.close();
    if (errors.length) console.warn(`perf: page errors in ${name} run ${index + 1}: ${errors.join('; ')}`);
    return {
      coldMs: Math.round(coldAt),
      warmMs: Math.round(warmAt),
      coldInteractiveMs: null,
      warmInteractiveMs: null,
      firstRenderer: 'catalogue',
      searchIndexBuildMs,
      coldBytes,
      warmBytes,
      coldRequests: coldList,
      filterMs: filter,
      filterSimpleMs: filter,
      coldMetrics,
      warmMetrics,
      errors,
    };
  }
  const cold = await waitUsable(page);
  const coldInteractive = await waitInteractive(page);
  const coldMetrics = await metrics(cdp);
  const coldBytes = bytesByClass(coldRequests, shellAssets);
  const coldList = coldRequests.map((r) => ({ ...r }));

  // Warm: the same browser cache, a fresh page load.
  coldRequests.length = 0;
  await page.reload();
  const warm = await waitUsable(page);
  const warmInteractive = await waitInteractive(page);
  const warmBytes = bytesByClass(coldRequests, shellAssets);
  const filter = await filterResponses(page);
  // The same on the simple (SVG) map, which every reader can switch to and which needs no WebGL.
  const simpleButton = page.locator('[data-testid="map-simple"]');
  const hasChoice = (await simpleButton.count()) > 0;
  if (hasChoice) {
    await simpleButton.click();
    await page.waitForSelector('[data-testid="svg-map"] path[data-feature]');
  }
  const filterSimple = hasChoice ? await filterResponses(page) : filter;
  const playbackStep = await playbackStepResponses(page);
  const warmMetrics = await metrics(cdp);
  await context.close();
  if (errors.length) console.warn(`perf: page errors in ${name} run ${index + 1}: ${errors.join('; ')}`);
  return { coldMs: Math.round(cold.at), warmMs: Math.round(warm.at), coldInteractiveMs: coldInteractive, warmInteractiveMs: warmInteractive, firstRenderer: cold.renderer, coldBytes, warmBytes, coldRequests: coldList, filterMs: filter, filterSimpleMs: filterSimple, playbackStepMs: playbackStep, coldMetrics, warmMetrics, errors };
}

/**
 * Other first loads, cold: the overview's headline cards, a country profile, and the agriculture map
 * and the profile in low-bandwidth mode. Each is ready when its marker matches; the data bytes are recorded too.
 */
const geographies = JSON.parse(readFileSync(join(RELEASES, args.release, 'catalogue', 'geographies.json'), 'utf8'));
const geoList = Array.isArray(geographies) ? geographies : (geographies.geographies ?? []);
const seriesCat = JSON.parse(readFileSync(join(RELEASES, args.release, 'catalogue', 'series.json'), 'utf8'));
const seriesIds = new Set((Array.isArray(seriesCat) ? seriesCat : (seriesCat.series ?? [])).map((s) => s.series_id));
const profileGeo = geoList.some((g) => g.geo_id === 'm49:854') ? 'm49:854' : (geoList.find((g) => g.geo_type === 'country')?.geo_id ?? null);
// The flow map needs bilateral wheat rows (a release from 1.10.0 with trade) and a reporter that has them.
const wheatTrade = (manifest.trade ?? []).find((t) => t.item_code === '15') ?? null;
const wheatReporters = (() => {
  if (!wheatTrade) return [];
  const idxPath = join(RELEASES, args.release, wheatTrade.index);
  if (!existsSync(idxPath)) return [];
  const idx = JSON.parse(readFileSync(idxPath, 'utf8'));
  return [...new Set((idx.files ?? []).map((f) => f.reporter_geo_id))];
})();
const tradeGeo = wheatReporters.includes('m49:818')
  ? 'm49:818'
  : wheatReporters.includes('m49:854')
    ? 'm49:854'
    : (wheatReporters[0] ?? null);

/**
 * Find the densest bilateral trade flow in the release (M3-11, R-PERF): the reporter and commodity
 * whose latest-decade trade shard has the most rows, and within that shard the latest year and
 * flow/measure with the most distinct partners.
 */
function findDensestTrade() {
  let bestShard = null;
  for (const t of manifest.trade ?? []) {
    const idxPath = join(RELEASES, args.release, t.index);
    if (!existsSync(idxPath)) continue;
    const idx = JSON.parse(readFileSync(idxPath, 'utf8'));
    const files = idx.files ?? [];
    if (!files.length) continue;
    const latestStart = files.reduce((max, f) => (f.period_start > max ? f.period_start : max), '');
    for (const f of files) {
      if (f.period_start !== latestStart) continue;
      if (!bestShard || f.rows > bestShard.rows) bestShard = { item_code: t.item_code, ...f };
    }
  }
  if (!bestShard) return null;
  const shardPath = join(RELEASES, args.release, bestShard.path);
  if (!existsSync(shardPath)) return null;
  const shardDoc = JSON.parse(readFileSync(shardPath, 'utf8'));
  const rows = shardDoc.rows ?? [];
  const counts = new Map();
  let maxYear = '';
  for (const r of rows) {
    const yr = String(r[2] ?? '');
    if (yr > maxYear) maxYear = yr;
  }
  for (const r of rows) {
    const yr = String(r[2] ?? '');
    if (yr !== maxYear) continue;
    const el = String(r[3] ?? '');
    const sid = `faostat.tcl.${bestShard.item_code}.${el}`;
    if (!seriesIds.has(sid)) continue;
    counts.set(el, (counts.get(el) ?? 0) + 1);
  }
  let bestEl = null;
  let bestCount = -1;
  for (const [el, c] of counts) {
    if (c > bestCount) {
      bestCount = c;
      bestEl = el;
    }
  }
  if (!bestEl) return null;
  return {
    item_code: bestShard.item_code,
    reporter_geo_id: bestShard.reporter_geo_id,
    element: bestEl,
    year: maxYear,
    partnerCount: bestCount,
    shardRows: bestShard.rows,
    shardBytes: bestShard.bytes,
    route: `/#/trade/${bestShard.reporter_geo_id}?v=1&i=faostat.tcl.${bestShard.item_code}.${bestEl}&p=${maxYear}`,
  };
}

const denseTrade = findDensestTrade();
const hasBilateral = (manifest.trade ?? []).length > 0;
if (args['dense-only'] && !denseTrade) fail('--dense-only needs a release with bilateral trade.');
const hasGeo = (id) => geoList.some((g) => g.geo_id === id);
// Without TM the same Trade routes show national totals and the owner action 12 notice. The page is ready
// only when both are drawn, so an empty or half-drawn page is never timed.
const NATIONAL_TRADE_READY = `(() => {
  if (!document.querySelector('[data-testid="partners-bilateral-absent"]')) return false;
  const usable = ${USABLE};
  return usable ? usable.at : false;
})()`;
const NATIONAL_TRADE = hasBilateral
  ? []
  : [
      ...(hasGeo('m49:818') && seriesIds.has('faostat.tcl.15.5610') ? [{ key: 'trade-flows', route: '/#/trade/m49:818?v=1&i=faostat.tcl.15.5610', readyFn: NATIONAL_TRADE_READY }] : []),
      ...(hasGeo('m49:056') && seriesIds.has('faostat.tcl.656.5910') ? [{ key: 'trade-dense', route: '/#/trade/m49:056?v=1&i=faostat.tcl.656.5910&p=2024', readyFn: NATIONAL_TRADE_READY }] : []),
    ];
const NOT_APPLICABLE = hasBilateral
  ? []
  : [
      { measure: 'trade-flows: bilateral flow map drawn', reason: 'the release holds no bilateral TM (D-123); the route is timed as national totals with the owner action 12 notice' },
      { measure: 'trade-dense: bilateral flow map drawn', reason: 'the release holds no bilateral TM (D-123); the route is timed as national totals with the owner action 12 notice' },
      { measure: 'dense-flow stress pass (top-N, show all partners, rapid filters, heap)', reason: 'needs partner rows, and the release holds no bilateral TM (D-123)' },
      { measure: 'compare-stories: supplier reduction response', reason: 'the reduction selector needs bilateral TM (D-123); the page is timed without it' },
    ];
// The story page is measured for Egypt where the release has it, with or without TM, so that releases compare.
const storyGeo = hasGeo('m49:818') ? 'm49:818' : (tradeGeo ?? profileGeo);
const worldTradeSeries = seriesIds.has('faostat.tcl.1882.5622')
  ? 'faostat.tcl.1882.5622'
  : seriesIds.has('faostat.tcl.1944.5610')
    ? 'faostat.tcl.1944.5610'
    : null;
const hasTemperature = seriesIds.has('faostat.et.7020.7271');
const hasEmissions = seriesIds.has('faostat.gt.6518.723113.source-3050');
const hasScatterPair = seriesIds.has('faostat.sdgb.24027-_T.6121') && seriesIds.has('faostat.rl.6690.5110');
// Ready predicates for two synchronised comparison maps: usable (SVG or WebGL) and both WebGL canvases ready.
const SPLIT_MAPS_READY = `(() => {
  const root = document.querySelector('[data-testid="split-maps"]');
  if (!root) return false;
  const gl = root.querySelectorAll('[data-testid="gl-map"][data-ready="true"]').length;
  const svg = Array.from(root.querySelectorAll('[data-testid="svg-map"]')).filter((el) => el.querySelector('path[data-feature]')).length;
  return gl === 2 || svg === 2 ? performance.now() : false;
})()`;
const SPLIT_MAPS_GL_READY = `(() => {
  const root = document.querySelector('[data-testid="split-maps"]');
  if (!root) return false;
  return root.querySelectorAll('[data-testid="gl-map"][data-ready="true"]').length === 2 ? performance.now() : false;
})()`;

/**
 * The map-first home (UX-06): the headline cards are done and the cereal production map has drawn, or the
 * home has said it has no such series (the synthetic fixture release has none).
 */
const HOME_READY = `(() => {
  if (!document.querySelector('[data-testid="headlines"][aria-busy="false"]')) return false;
  const gl = document.querySelector('[data-testid="home-map-section"] [data-testid="gl-map"][data-ready="true"]');
  const svg = document.querySelector('[data-testid="home-map-section"] [data-testid="svg-map"] path[data-feature]');
  const empty = document.querySelector('[data-testid="home-map-empty"]');
  return gl || svg || empty ? performance.now() : false;
})()`;

const PAGES = [
  { key: 'overview', route: '/#/overview?v=1', readyFn: HOME_READY },
  { key: 'overview-lite', route: '/#/overview?v=1&lite=1', readyFn: HOME_READY },
  ...(profileGeo
    ? [
        { key: 'profile', route: `/#/profile/${profileGeo}?v=1`, readyFn: PROFILE_READY },
        { key: 'profile-lite', route: `/#/profile/${profileGeo}?v=1&lite=1`, readyFn: PROFILE_READY },
      ]
    : []),
  { key: 'lite', route: '/#/agriculture?v=1&lite=1', ready: null },
  // M4-08: Climate & Resources module and synchronised comparison split maps.
  ...(hasTemperature
    ? [
        { key: 'climate-temperature', route: '/#/climate?v=1&i=faostat.et.7020.7271', ready: null },
        { key: 'compare-split-maps', route: '/#/compare?v=1&i=faostat.et.7020.7271&i2=faostat.et.7020.7271', readyFn: SPLIT_MAPS_READY },
        ...(webglRenderer
          ? [{ key: 'compare-split-maps-interactive', route: '/#/compare?v=1&i=faostat.et.7020.7271&i2=faostat.et.7020.7271', readyFn: SPLIT_MAPS_GL_READY }]
          : []),
        { key: 'compare-split-maps-lite', route: '/#/compare?v=1&i=faostat.et.7020.7271&i2=faostat.et.7020.7271&lite=1', readyFn: SPLIT_MAPS_READY },
      ]
    : []),
  ...(hasEmissions
    ? [{ key: 'climate-emissions', route: '/#/climate?v=1&i=faostat.gt.6518.723113.source-3050', ready: null }]
    : []),
  ...(hasScatterPair
    ? [
        {
          key: 'compare-scatter',
          route: '/#/compare?v=1&sx=faostat.sdgb.24027-_T.6121&sy=faostat.rl.6690.5110',
          readyFn: SCATTER_READY,
          interaction: scatterFilterResponses,
        },
      ]
    : []),
  // M5-12: Story presets, Data Catalogue (domains tab + universal search), Example Gallery, and Build hub.
  ...(storyGeo
    ? [
        {
          key: 'compare-stories',
          route: `/#/compare/${storyGeo}?v=1&c=15&story=trade-exposure`,
          readyFn: STORY_READY,
          ...(hasBilateral ? { interaction: storyInteractionResponses } : {}),
        },
      ]
    : []),
  {
    key: 'catalogue',
    route: '/#/catalogue?v=1&cv=domains',
    readyFn: CATALOGUE_DOMAINS_READY,
    interaction: catalogueSearchResponses,
  },
  {
    key: 'gallery',
    route: '/#/catalogue/examples?v=1',
    readyFn: GALLERY_READY,
    interaction: galleryInteractionResponses,
  },
  {
    key: 'build',
    route: '/#/build?v=1',
    readyFn: BUILD_READY,
    interaction: buildInteractionResponses,
  },
  ...NATIONAL_TRADE,
  // M3-07: the Trade page of a reporter, ready when the interactive flow map has drawn its lines.
  ...(tradeGeo
    ? [
        {
          key: 'trade-flows',
          route: `/#/trade/${tradeGeo}?v=1&i=faostat.tcl.15.5610`,
          ready: '[data-testid="trade-partners"] [data-testid="gl-map"][data-flows-drawn]',
        },
      ]
    : []),
  // M3-11: the densest trade reporter in the release (when distinct from trade-flows) and a World-level item.
  ...(denseTrade && !(denseTrade.reporter_geo_id === tradeGeo && denseTrade.item_code === '15' && denseTrade.element === '5610')
    ? [
        {
          key: 'trade-dense',
          route: denseTrade.route,
          ready: '[data-testid="trade-partners"] [data-testid="gl-map"][data-flows-drawn]',
        },
      ]
    : []),
  ...(worldTradeSeries
    ? [
        {
          key: 'trade-world',
          route: `/#/trade/fao:5000?v=1&i=${worldTradeSeries}`,
          ready: null,
        },
      ]
    : []),
];

async function collectGc(cdp) {
  try {
    await cdp.send('HeapProfiler.enable');
    await cdp.send('HeapProfiler.collectGarbage');
  } catch {
    // Best-effort only: some Chromium builds omit HeapProfiler.
  }
}

/**
 * Dense-flow stress pass (M3-11; R-PERF, BUILD_BRIEF 9.1): opens the densest trade reporter,
 * switches top-N caps (5/10/20), expands the full partner table, performs rapid period and
 * flow/measure filter changes, and records JS heap before, after, and after garbage collection.
 */
async function tradeStressRun(profile, target) {
  const context = await browser.newContext({ viewport: profile.viewport, locale: 'en-GB', bypassCSP: BYPASS_CSP });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await throttle(cdp, profile);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto(`${origin}${target.route}`);
  await page.waitForFunction(
    `Boolean(document.querySelector('[data-testid="trade-partners"] [data-testid="gl-map"][data-flows-drawn]') || document.querySelector('[data-testid="trade-partners"] [data-testid="flow-layer"]'))`,
    null,
    { polling: 'raf', timeout: 120_000 },
  );
  await collectGc(cdp);
  const heapBeforeBytes = (await metrics(cdp)).heapUsedBytes;

  // 1. Switch top-N flow caps rapidly: 5 -> 20 -> 10 -> 20 -> 5 -> 10.
  const topSwitchMs = [];
  for (const n of [5, 20, 10, 20, 5, 10]) {
    const ms = await page.evaluate(async (cap) => {
      const radio = document.querySelector(`[data-testid="trade-top-${cap}"]`);
      if (!radio) return null;
      const frame = () => new Promise((ok) => requestAnimationFrame(() => ok()));
      const start = performance.now();
      radio.click();
      for (;;) {
        if (radio.checked) break;
        if (performance.now() - start > 10_000) return -1;
        await frame();
      }
      await frame();
      await frame();
      return Math.round(performance.now() - start);
    }, n);
    if (ms !== null && ms >= 0) topSwitchMs.push(ms);
  }

  // 2. Expand "Show all partners" (all partner rows in the DOM) and collapse back.
  let showAllMs = null;
  let partnerRows = await page.locator('[data-testid="partner-table"] tbody tr[data-partner]').count();
  const showAllBtn = page.locator('[data-testid="partners-show-all"]');
  if ((await showAllBtn.count()) > 0) {
    showAllMs = await page.evaluate(async () => {
      const btn = document.querySelector('[data-testid="partners-show-all"]');
      if (!btn) return null;
      const frame = () => new Promise((ok) => requestAnimationFrame(() => ok()));
      const start = performance.now();
      btn.click();
      for (;;) {
        const table = document.querySelector('[data-testid="partner-table"]');
        if (table?.getAttribute('data-mode') === 'all') break;
        if (performance.now() - start > 10_000) return -1;
        await frame();
      }
      await frame();
      return Math.round(performance.now() - start);
    });
    partnerRows = await page.locator('[data-testid="partner-table"] tbody tr[data-partner]').count();
    await showAllBtn.click();
    await page.waitForSelector('[data-testid="partner-table"][data-mode="top"]');
  }

  // 3. Rapid filter changes: step through available partner years and toggle flow/measure.
  const rapidFilterMs = [];
  const yearChoices = await page.evaluate(() => {
    const sel = document.querySelector('[data-testid="partners-year"]');
    if (!sel) return [];
    return Array.from(sel.options, (o) => o.value).slice(-6);
  });
  for (const yr of [...yearChoices].reverse()) {
    const ms = await page.evaluate(async (year) => {
      const sel = document.querySelector('[data-testid="partners-year"]');
      if (!sel || sel.value === year) return null;
      const frame = () => new Promise((ok) => requestAnimationFrame(() => ok()));
      const start = performance.now();
      sel.value = year;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      for (;;) {
        const dir = document.querySelector('[data-testid="partners-direction"]')?.textContent ?? '';
        if (dir.includes(year)) break;
        if (performance.now() - start > 10_000) return -1;
        await frame();
      }
      await frame();
      return Math.round(performance.now() - start);
    }, yr);
    if (ms !== null && ms >= 0) rapidFilterMs.push(ms);
  }
  for (const testId of ['trade-measure-value', 'trade-measure-quantity', 'trade-measure-value', 'trade-measure-quantity']) {
    const ms = await page.evaluate(async (id) => {
      const radio = document.querySelector(`[data-testid="${id}"]`);
      if (!radio || radio.disabled || radio.checked) return null;
      const expectNominal = id === 'trade-measure-value';
      const frame = () => new Promise((ok) => requestAnimationFrame(() => ok()));
      const start = performance.now();
      radio.click();
      for (;;) {
        const current = document.querySelector(`[data-testid="${id}"]`);
        const hasNominal = Boolean(document.querySelector('[data-testid="trade-nominal"]'));
        if (current?.checked && hasNominal === expectNominal && document.querySelector('[data-testid="partner-table"]')) break;
        if (performance.now() - start > 15_000) return -1;
        await frame();
      }
      await frame();
      return Math.round(performance.now() - start);
    }, testId);
    if (ms !== null && ms >= 0) rapidFilterMs.push(ms);
  }

  const heapAfterBytes = (await metrics(cdp)).heapUsedBytes;
  await collectGc(cdp);
  const heapAfterGcBytes = (await metrics(cdp)).heapUsedBytes;
  await context.close();
  if (errors.length) console.warn(`perf: trade stress page errors: ${errors.join('; ')}`);
  return {
    route: target.route,
    item_code: target.item_code,
    reporter_geo_id: target.reporter_geo_id,
    year: target.year,
    partnerCount: target.partnerCount,
    shardRows: target.shardRows,
    shardBytes: target.shardBytes,
    partnerRowsRendered: partnerRows,
    topSwitchMs: summarise(topSwitchMs),
    showAllMs,
    rapidFilterMs: summarise(rapidFilterMs),
    topSwitchSamplesMs: topSwitchMs,
    rapidFilterSamplesMs: rapidFilterMs,
    heapBeforeBytes,
    heapAfterBytes,
    heapAfterGcBytes,
    pageErrors: errors,
  };
}

async function pageRun(profile, page) {
  const context = await browser.newContext({ viewport: profile.viewport, locale: 'en-GB', bypassCSP: BYPASS_CSP });
  const tab = await context.newPage();
  const cdp = await context.newCDPSession(tab);
  await throttle(cdp, profile);
  const requests = recordRequests(cdp);
  const waitReady = async () =>
    page.readyFn
      ? await (await tab.waitForFunction(page.readyFn, null, { polling: 'raf', timeout: 120_000 })).jsonValue()
      : page.ready
        ? await (await tab.waitForFunction(`document.querySelector('${page.ready}') ? performance.now() : false`, null, { polling: 'raf', timeout: 120_000 })).jsonValue()
        : (await waitUsable(tab)).at;
  await tab.goto(`${origin}${page.route}`);
  const coldAt = await waitReady();
  const bytes = bytesByClass(requests, shellAssets);
  const requestCount = requests.length;
  const shardRequests = requests.filter((r) => /\/data\/[^/]+\/shards\//.test(r.path)).length;
  const gtShardRequests = requests.filter((r) => /\/data\/[^/]+\/shards\/faostat\.gt\./.test(r.path)).length;

  requests.length = 0;
  await tab.reload();
  const warmAt = await waitReady();
  const interactionMs = page.interaction ? await page.interaction(tab) : [];
  await context.close();
  return { ms: Math.round(coldAt), warmMs: Math.round(warmAt), interactionMs, bytes, requestCount, shardRequests, gtShardRequests };
}

/** The stress pass repeated, its samples pooled across runs (--dense-only). */
async function repeatedStress(profile, target) {
  const list = [];
  for (let i = 0; i < runs; i += 1) list.push(await tradeStressRun(profile, target));
  const each = (key) => summarise(list.map((r) => r[key]));
  return {
    ...list[0],
    runs: list.length,
    topSwitchMs: summarise(list.flatMap((r) => r.topSwitchSamplesMs)),
    rapidFilterMs: summarise(list.flatMap((r) => r.rapidFilterSamplesMs)),
    showAllMs: each('showAllMs'),
    heapBeforeBytes: each('heapBeforeBytes'),
    heapAfterBytes: each('heapAfterBytes'),
    heapAfterGcBytes: each('heapAfterGcBytes'),
    topSwitchSamplesMs: list.flatMap((r) => r.topSwitchSamplesMs),
    rapidFilterSamplesMs: list.flatMap((r) => r.rapidFilterSamplesMs),
    pageErrors: list.flatMap((r) => r.pageErrors),
  };
}

/** Peak working set, in bytes, of each process id; the operating system keeps the peak, so nothing is sampled. */
function peakWorkingSets(pids) {
  if (platform() === 'win32') {
    const script = `Get-Process -Id ${pids.join(',')} -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Id) $($_.PeakWorkingSet64)" }`;
    const out = execFileSync('powershell.exe', ['-NoProfile', '-Command', script], { encoding: 'utf8' });
    return new Map(out.trim().split(/\r?\n/).filter(Boolean).map((line) => line.split(' ').map(Number)));
  }
  return new Map(pids.map((pid) => [pid, 1024 * Number(/VmHWM:\s+(\d+) kB/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1])]));
}

/**
 * Peak memory of one cold load and the page's interactions, in a browser launched for it alone: the
 * largest renderer process, the GPU process (where software WebGL draws), and all processes added up.
 */
async function memoryRun(profile, page) {
  const own = await chromium.launch(executablePath ? { executablePath } : {});
  try {
    const context = await own.newContext({ viewport: profile.viewport, locale: 'en-GB', bypassCSP: BYPASS_CSP });
    const tab = await context.newPage();
    const cdp = await context.newCDPSession(tab);
    await throttle(cdp, profile);
    await tab.goto(`${origin}${page.route}`);
    if (page.readyFn) await tab.waitForFunction(page.readyFn, null, { polling: 'raf', timeout: 120_000 });
    else if (page.ready) await tab.waitForFunction(`Boolean(document.querySelector('${page.ready}'))`, null, { polling: 'raf', timeout: 120_000 });
    else await waitUsable(tab);
    // Let what loads after the ready marker (the interactive map among it) arrive and draw.
    await tab.waitForLoadState('networkidle');
    await tab.waitForTimeout(3000);
    if (page.interaction) await page.interaction(tab);
    const browserCdp = await own.newBrowserCDPSession();
    const { processInfo } = await browserCdp.send('SystemInfo.getProcessInfo');
    const peaks = peakWorkingSets(processInfo.map((p) => p.id));
    const of = (type) => processInfo.filter((p) => p.type === type).map((p) => peaks.get(p.id) ?? 0);
    const all = processInfo.map((p) => peaks.get(p.id) ?? 0);
    return { renderer: Math.max(0, ...of('renderer')), gpu: Math.max(0, ...of('GPU')), all: all.reduce((a, b) => a + b, 0) };
  } finally {
    await own.close();
  }
}

function summarise(raw) {
  const list = raw.filter((v) => v !== null);
  if (list.length === 0) return null;
  return { p50: percentile(list, 50), p95: percentile(list, 95), min: Math.min(...list), max: Math.max(...list), n: list.length };
}

function pageSummary(page, list) {
  return {
    route: page.route,
    coldMs: summarise(list.map((r) => r.ms)),
    warmMs: summarise(list.map((r) => r.warmMs)),
    ...(list.some((r) => r.interactionMs.length > 0) ? { interactionMs: summarise(list.flatMap((r) => r.interactionMs)) } : {}),
    coldBytes: list[0].bytes,
    requestCount: list[0].requestCount,
    shardRequests: list[0].shardRequests,
    gtShardRequests: list[0].gtShardRequests,
  };
}

const results = {};
try {
  for (const name of profileNames) {
    const profile = PROFILES[name];
    if (args['memory-only']) {
      const pages = {};
      for (const page of [{ key: 'agriculture', route: ROUTE }, ...PAGES]) {
        const list = [];
        for (let i = 0; i < runs; i += 1) list.push(await memoryRun(profile, page));
        pages[page.key] = {
          route: page.route,
          rendererPeakBytes: summarise(list.map((r) => r.renderer)),
          gpuPeakBytes: summarise(list.map((r) => r.gpu)),
          allProcessesPeakBytes: summarise(list.map((r) => r.all)),
        };
      }
      results[name] = { profile, pages };
      continue;
    }
    if (args['dense-only']) {
      const page = PAGES.find((p) => p.route === denseTrade.route) ?? PAGES.find((p) => p.key === 'trade-dense');
      const list = [];
      for (let i = 0; i < runs; i += 1) list.push(await pageRun(profile, page));
      results[name] = { profile, pages: { [page.key]: pageSummary(page, list) }, tradeStress: await repeatedStress(profile, denseTrade) };
      continue;
    }
    const each = [];
    for (let i = 0; i < runs; i += 1) each.push(await profileRun(name, profile, i));
    const first = each[0];
    results[name] = {
      profile,
      firstRenderer: [...new Set(each.map((r) => r.firstRenderer))].join(', '),
      coldInteractiveMs: summarise(each.map((r) => r.coldInteractiveMs)),
      warmInteractiveMs: summarise(each.map((r) => r.warmInteractiveMs)),
      coldMs: summarise(each.map((r) => r.coldMs)),
      warmMs: summarise(each.map((r) => r.warmMs)),
      filterMs: summarise(each.flatMap((r) => r.filterMs)),
      filterSimpleMs: summarise(each.flatMap((r) => r.filterSimpleMs)),
      playbackStepMs: summarise(each.flatMap((r) => r.playbackStepMs ?? [])),
      coldBytes: first.coldBytes,
      warmBytes: first.warmBytes,
      coldTaskMs: summarise(each.map((r) => r.coldMetrics.taskMs)),
      coldScriptMs: summarise(each.map((r) => r.coldMetrics.scriptMs)),
      heapAfterUsableBytes: summarise(each.map((r) => r.coldMetrics.heapUsedBytes)),
      heapAfterFiltersBytes: summarise(each.map((r) => r.warmMetrics.heapUsedBytes)),
      pageErrors: each.flatMap((r) => r.errors),
      runs: each,
    };
    const pages = {};
    if (!IS_CUSTOM_ROUTE) {
      for (const page of PAGES) {
        const list = [];
        for (let i = 0; i < runs; i += 1) list.push(await pageRun(profile, page));
        pages[page.key] = pageSummary(page, list);
      }
    }
    results[name].pages = pages;
    if (denseTrade && !IS_CUSTOM_ROUTE) results[name].tradeStress = await tradeStressRun(profile, denseTrade);
  }
} finally {
  await browser.close();
  server.close();
}

const kib = (b) => `${(b / 1024).toFixed(1)} KiB`;
const mid = results['mid-tier'] ?? results[profileNames[0]];
const timed = !args['dense-only'] && !args['memory-only'];
const checks = !timed ? [] : verdicts({
  shellBytes: mid.coldBytes.shell,
  firstMapBytes: IS_CUSTOM_ROUTE ? null : mid.coldBytes.data + mid.coldBytes.geometry,
  usableP95Ms: IS_CUSTOM_ROUTE ? null : (results['mid-tier']?.coldMs?.p95 ?? null),
  filterP95Ms:
    !IS_PROFILE_ROUTE && results['mid-tier']?.filterMs && results['mid-tier']?.filterSimpleMs
      ? Math.max(results['mid-tier'].filterMs.p95, results['mid-tier'].filterSimpleMs.p95)
      : null,
});

const report = {
  measured_at: new Date().toISOString(),
  release_id: manifest.release_id,
  synthetic: manifest.synthetic,
  route: ROUTE,
  entry: withEntry,
  host: { platform: platform(), os: osRelease(), cpu: cpus()[0]?.model ?? 'unknown', cores: cpus().length, memoryGiB: Math.round(totalmem() / 2 ** 30), webglRenderer },
  browser: browser.version?.() ?? null,
  budgets: BUDGETS,
  verdicts: checks,
  mode: args['memory-only'] ? 'memory-only' : args['dense-only'] ? 'dense-only' : 'full',
  runs,
  notApplicable: NOT_APPLICABLE,
  profiles: results,
};
if (args.out) writeFileSync(args.out, `${JSON.stringify(report, null, 2)}\n`);

console.log(`Release ${manifest.release_id}${manifest.synthetic ? ' (SYNTHETIC)' : ''}, loaded from its ${withEntry ? 'entry' : 'complete manifest'}, ${runs} run(s) per profile, host ${report.host.cpu} x${report.host.cores}`);
for (const n of NOT_APPLICABLE) console.log(`  not applicable: ${n.measure} (${n.reason})`);
if (!timed) {
  console.log(JSON.stringify(results, null, 1));
  process.exit(0);
}
for (const [name, r] of Object.entries(results)) {
  console.log(`\n${name}: ${r.profile.label}; first map drawn: ${r.firstRenderer}`);
  console.table({
    'cold, time to usable map (ms)': r.coldMs,
    'warm, time to usable map (ms)': r.warmMs,
    'cold, interactive map drawn (ms)': r.coldInteractiveMs ?? 'no WebGL',
    'warm, interactive map drawn (ms)': r.warmInteractiveMs ?? 'no WebGL',
    'filter response, cached, interactive map (ms)': r.filterMs,
    'filter response, cached, simple map (ms)': r.filterSimpleMs,
    ...(r.playbackStepMs ? { 'playback step response, cached (ms)': r.playbackStepMs } : {}),
    'cold CPU, all tasks (ms)': r.coldTaskMs,
    'cold CPU, script (ms)': r.coldScriptMs,
  });
  console.log(`  transferred cold: shell ${kib(r.coldBytes.shell)}, lazy code ${kib(r.coldBytes.code)}, data ${kib(r.coldBytes.data)}, geometry ${kib(r.coldBytes.geometry)}`);
  console.log(`  transferred warm: shell ${kib(r.warmBytes.shell)}, lazy code ${kib(r.warmBytes.code)}, data ${kib(r.warmBytes.data)}, geometry ${kib(r.warmBytes.geometry)}`);
  if (IS_PROFILE_ROUTE) {
    const firstRun = r.runs[0];
    console.log(
      `  profile requests (cold): ${firstRun.coldRequests.length} total, ${firstRun.coldShardRequests} shard, ${firstRun.coldGtShardRequests} GT shard`,
    );
  }
  console.log(`  JS heap after usable map p50 ${kib(r.heapAfterUsableBytes.p50)}, after filter changes p50 ${kib(r.heapAfterFiltersBytes.p50)}`);
  for (const [key, p] of Object.entries(r.pages)) {
    const inter = p.interactionMs ? `; filter/interaction p50 ${p.interactionMs.p50} ms, p95 ${p.interactionMs.p95} ms` : '';
    console.log(`  ${key} (${p.route}): cold p50 ${p.coldMs.p50} ms, p95 ${p.coldMs.p95} ms; warm p95 ${p.warmMs?.p95 ?? 'n/a'} ms${inter}; data ${kib(p.coldBytes.data)}, geometry ${kib(p.coldBytes.geometry)}, lazy code ${kib(p.coldBytes.code)}`);
  }
  if (r.tradeStress) {
    const s = r.tradeStress;
    console.log(
      `  trade stress (${s.route}, ${s.partnerRowsRendered} partners): top-N p50 ${s.topSwitchMs?.p50 ?? 'n/a'} ms / p95 ${s.topSwitchMs?.p95 ?? 'n/a'} ms; show-all ${s.showAllMs ?? 'n/a'} ms; rapid filters p50 ${s.rapidFilterMs?.p50 ?? 'n/a'} ms / p95 ${s.rapidFilterMs?.p95 ?? 'n/a'} ms; heap ${kib(s.heapBeforeBytes)} -> ${kib(s.heapAfterBytes)} (GC ${kib(s.heapAfterGcBytes)})`,
    );
  }
}
console.log('\nBudgets (BUILD_BRIEF 9.1):');
for (const v of checks) {
  const shown = v.value === null ? 'not measured' : v.unit === 'bytes' ? kib(v.value) : `${v.value} ms`;
  const limit = v.unit === 'bytes' ? kib(v.limit) : `${v.limit} ms`;
  console.log(`  ${v.pass === null ? 'n/a ' : v.pass ? 'pass' : 'FAIL'}  ${v.budget}: ${shown} (limit ${limit})`);
}
process.exit(checks.some((v) => v.pass === false) ? 1 : 0);
