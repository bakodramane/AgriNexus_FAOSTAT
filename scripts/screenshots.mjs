/* global document, window, requestAnimationFrame */
// Captures the documentation screenshots (M6-07) from a Pages build of a real, publishable data release.
//
//   npm run screenshots -- --release <release dir> [--port 4317]
//
// Builds the app for the GitHub Pages base into a temporary folder, stages the release as its data, runs
// check:dist on the result, serves it with `vite preview`, and writes the images and their index to
// docs/screenshots/. It captures the page only, with no browser chrome. Every wait is on something the
// page shows: no fixed delays. A synthetic release is refused.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { hostname, tmpdir, userInfo } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const BASE = '/AgriNexus_FAOSTAT/';
const OUT = 'docs/screenshots';
const DESKTOP = { width: 1280, height: 800 };
const PHONE = { width: 360, height: 740 };

// `fill` types text into a field and `click` presses a control before the capture, as a reader would.
// `at` names the element the capture starts from (top of page without it); `above` keeps that many
// pixels of the page before it in view. `through` instead scrolls until that element's bottom edge is in
// view, so the map and its legend are captured together; the capture fails if the legend is cut off.
const SHOTS = [
  { name: 'home', route: '#/?v=1',
    alt: 'Home: the world map of cereal production for the latest well-covered year with its legend, and the panel beside it with the selected-area card and the World headline cards, each with its period, unit, status, and source' },
  { name: 'home-settings', route: '#/?v=1', click: '[data-testid="settings-toggle"]',
    alt: 'Home with the Settings menu open: language, theme, and low-bandwidth mode, under the module navigation' },
  { name: 'agriculture', route: '#/agriculture?v=1&i=faostat.qcl.15.5510', through: '[data-testid="map-legend"]',
    alt: 'Agriculture: world map of wheat production in 2024, shaded by value class, with its legend: one coloured swatch for each class' },
  { name: 'food-security', route: '#/food-security?v=1&i=faostat.fs.210041.6121', through: '[data-testid="map-legend"]',
    alt: 'Food security: world map of the prevalence of undernourishment, with hatching for values published below a threshold, and its legend with a coloured swatch for each class' },
  { name: 'agriculture-table', route: '#/agriculture?v=1&i=faostat.qcl.15.5510', fill: ['[data-testid="table-filter"]', 'Fra'], at: '[data-testid="table-tools"]', above: 120,
    alt: 'Agriculture: the table of wheat production by area with its "Filter by name" field holding "Fra", the count of rows shown, and the proportional bars' },
  { name: 'trade', route: '#/trade/m49:818?v=1&i=faostat.tcl.15.5610', at: 'role=heading[name="Trading partners of Egypt"]', above: 540,
    alt: 'Trade: the end of the table of national wheat import totals, the downloads, and the message that partner data are not in this release' },
  { name: 'climate', route: '#/climate?v=1&i=faostat.et.7020.7271', through: '[data-testid="map-legend"]',
    alt: 'Climate and Resources: world map of temperature change on land in the 2025 meteorological year, with its legend: one coloured swatch for each class' },
  { name: 'compare', route: '#/compare?v=1&cmp=m49:384,m49:288,m49:566&i=faostat.qcl.661.5510', at: '[data-testid="compare-chart"]', above: 90,
    alt: 'Compare: line chart of cocoa bean production in Côte d’Ivoire, Ghana, and Nigeria from 1961 to 2024' },
  { name: 'profile', route: '#/profile/m49:854?v=1',
    alt: 'Country profile of Burkina Faso: value cards, each with its period, unit, status, and source' },
  { name: 'catalogue', route: '#/catalogue?v=1',
    alt: 'Data catalogue: counts of integrated FAOSTAT domains, the search box, and the filters' },
  { name: 'build', route: '#/build?v=1',
    alt: 'Build with FAOSTAT: the independent-project notice and the verified bulk-download steps' },
  { name: 'food-security-fr', route: '#/food-security?v=1&lang=fr&i=faostat.fs.210041.6121', lang: 'fr', through: '[data-testid="map-legend"]',
    alt: 'French interface: Food security map of the prevalence of undernourishment, with its legend and a coloured swatch for each class' },
  { name: 'agriculture-dark', route: '#/agriculture?v=1&i=faostat.qcl.56.5510', theme: 'dark', through: '[data-testid="map-legend"]',
    alt: 'Dark theme: Agriculture map of maize production, with its legend and a coloured swatch for each class' },
  { name: 'phone-agriculture', route: '#/agriculture?v=1&i=faostat.qcl.15.5510', phone: true, through: '[data-testid="map-legend"]',
    alt: 'Phone, 360 px wide: the end of the wheat production map and its legend, with a coloured swatch for each class' },
  { name: 'phone-home', route: '#/?v=1', phone: true,
    alt: 'Phone, 360 px wide: the home page, with the header, the Menu button, and the start of the map' },
  { name: 'phone-filters', route: '#/agriculture?v=1&i=faostat.qcl.15.5510', phone: true, click: '[data-testid="filters-button"]',
    alt: 'Phone, 360 px wide: the Filters panel open over Agriculture, with the series, show, scale, and map-mode choices and a Done button' },
  { name: 'phone-food-security', route: '#/food-security?v=1&i=faostat.fs.210041.6121', phone: true,
    alt: 'Phone, 360 px wide: the header, navigation, and Food security introduction' },
  { name: 'phone-profile', route: '#/profile/m49:854?v=1', phone: true, at: '[data-testid="profile-area"]', above: 60,
    alt: 'Phone, 360 px wide: the Burkina Faso profile, one value card per row' },
  { name: 'phone-trade', route: '#/trade/m49:818?v=1&i=faostat.tcl.15.5610', phone: true, at: 'role=heading[name="Trading partners of Egypt"]', above: 80,
    alt: 'Phone, 360 px wide: the message that partner data are not in this release' },
];

const { values: args } = parseArgs({ options: { release: { type: 'string' }, port: { type: 'string', default: '4317' } } });

function fail(message) {
  console.error(`screenshots: ${message}`);
  process.exit(1);
}

const run = (script, argv, env = {}) => {
  const done = spawnSync(process.execPath, [script, ...argv], { stdio: 'inherit', env: { ...process.env, ...env } });
  if (done.status !== 0) fail(`${script} failed`);
};

const git = (...argv) => spawnSync('git', argv, { encoding: 'utf8' }).stdout.trim();

/** The built app with the release as its data, as the data-release workflow stages it. */
function stage(releaseDir, manifest, dist) {
  run('node_modules/vite/bin/vite.js', ['build', '--outDir', dist, '--emptyOutDir', '--logLevel', 'warn'], { AGRINEXUS_BASE: BASE });
  const id = manifest.release_id;
  rmSync(join(dist, 'data'), { recursive: true, force: true });
  mkdirSync(join(dist, 'data'), { recursive: true });
  cpSync(releaseDir, join(dist, 'data', id), { recursive: true });
  const sha = (file) => createHash('sha256').update(readFileSync(join(releaseDir, file))).digest('hex');
  const pointer = {
    schema_family_version: manifest.schema_family_version,
    release_id: id,
    synthetic: false,
    manifest: `${id}/manifest.json`,
    manifest_sha256: sha('manifest.json'),
    ...(existsSync(join(releaseDir, 'entry.json')) ? { entry: `${id}/entry.json`, entry_sha256: sha('entry.json') } : {}),
  };
  writeFileSync(join(dist, 'data', 'current.json'), JSON.stringify(pointer));
  run('scripts/check-dist.mjs', [dist]);
}

/** Two identical captures in a row: maps, charts, and fonts have finished painting. */
async function settledCapture(page) {
  let last = await page.screenshot({ animations: 'disabled', caret: 'hide' });
  for (let attempt = 0; attempt < 40; attempt += 1) {
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const next = await page.screenshot({ animations: 'disabled', caret: 'hide' });
    if (next.equals(last)) return next;
    last = next;
  }
  throw new Error('the page never stopped changing');
}

async function capture(browser, origin, shot) {
  const viewport = shot.phone ? PHONE : DESKTOP;
  const context = await browser.newContext({
    viewport,
    locale: shot.lang === 'fr' ? 'fr-FR' : 'en-GB',
    colorScheme: shot.theme ?? 'light',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${origin}${BASE}${shot.route}`, { waitUntil: 'networkidle' });
  const settled = () =>
    page.waitForFunction(
      () => {
        const main = document.querySelector('main');
        if (!main || /Loading|Chargement/.test(main.innerText)) return false;
        if (main.querySelector('[data-testid="loading-earlier"]')) return false;
        return [...main.querySelectorAll('[data-testid="gl-map"]')].every((map) => map.getAttribute('data-ready') === 'true');
      },
      null,
      { timeout: 90_000 },
    );
  await settled();
  if (shot.fill) {
    await page.locator(shot.fill[0]).first().fill(shot.fill[1]);
    await page.waitForLoadState('networkidle');
  }
  if (shot.click) {
    await page.locator(shot.click).first().click();
    await page.waitForLoadState('networkidle');
  }
  if (shot.at) {
    const target = page.locator(shot.at).first();
    await target.waitFor();
    await target.evaluate((element, above) => window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - above), shot.above ?? 0);
    await page.waitForLoadState('networkidle');
    await settled();
  }
  if (shot.through) {
    const legend = page.locator(shot.through).first();
    await legend.waitFor();
    await legend.evaluate((element) => window.scrollTo(0, element.getBoundingClientRect().bottom + window.scrollY - window.innerHeight + 16));
    await page.waitForLoadState('networkidle');
    await settled();
    // The legend must be whole in the picture, and every class swatch drawn in its own colour, not hatched.
    const visible = await legend.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return box.top >= 0 && box.bottom <= window.innerHeight;
    });
    if (!visible) throw new Error(`${shot.name}: the legend is cut off`);
    const fills = await legend.locator('li:not(:has(.geo-legend__sizes)) .geo-legend__swatch > rect').evaluateAll((rects) => rects.map((rect) => rect.getAttribute('fill')));
    if (!fills.some((fill) => /^#[0-9a-f]{6}$/i.test(fill ?? ''))) throw new Error(`${shot.name}: no class swatch is drawn in its colour`);
  }
  const text = await page.locator('body').innerText();
  const personal = [userInfo().username, hostname(), 'localhost', '127.0.0.1'].filter((word) => text.includes(word));
  if (personal.length > 0 || /[A-Z]:\\|\/Users\/|\/home\//.test(text)) throw new Error(`${shot.name}: the page shows a local name or path`);
  const image = await settledCapture(page);
  if (errors.length > 0) throw new Error(`${shot.name}: page errors: ${errors.join('; ')}`);
  await context.close();
  return image;
}

if (!args.release) fail('name the release folder with --release');
const releaseDir = resolve(args.release);
const manifest = JSON.parse(readFileSync(join(releaseDir, 'manifest.json'), 'utf8'));
if (manifest.synthetic !== false) fail('screenshots come from a real release, never a synthetic one');

const changed = git('status', '--porcelain', '--', 'src', 'index.html', 'vite.config.ts', 'config', 'package-lock.json');
const commit = `${git('rev-parse', 'HEAD')}${changed ? ' (with uncommitted app changes)' : ''}`;
const work = mkdtempSync(join(tmpdir(), 'agrinexus-screenshots-'));
const dist = join(work, 'dist');
let server;
let browser;
try {
  stage(releaseDir, manifest, dist);
  process.env.AGRINEXUS_BASE = BASE;
  server = await preview({ build: { outDir: dist }, preview: { port: Number(args.port), strictPort: true, host: '127.0.0.1' }, logLevel: 'warn' });
  const fallback = process.env.PW_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';
  browser = await chromium.launch(!process.env.PW_USE_BUNDLED && existsSync(fallback) ? { executablePath: fallback } : {});

  mkdirSync(OUT, { recursive: true });
  for (const name of readdirSync(OUT).filter((file) => file.endsWith('.png'))) rmSync(join(OUT, name));
  const rows = [];
  let total = 0;
  for (const shot of SHOTS) {
    const file = `${shot.name}--${manifest.release_id}.png`;
    writeFileSync(join(OUT, file), await capture(browser, `http://127.0.0.1:${args.port}`, shot));
    const bytes = statSync(join(OUT, file)).size;
    total += bytes;
    const { width, height } = shot.phone ? PHONE : DESKTOP;
    rows.push(`| [${shot.name}](${file}) | \`${shot.route}\` | ${width} × ${height} | ${shot.lang ?? 'en'} | ${shot.theme ?? 'light'} | ${shot.alt} |`);
    console.log(`${file}  ${(bytes / 1024).toFixed(0)} KiB`);
  }
  const date = new Date().toISOString().slice(0, 10);
  writeFileSync(
    join(OUT, 'README.md'),
    `# Screenshots

Written by \`npm run screenshots\` (\`scripts/screenshots.mjs\`). Do not edit by hand: change the script and run it again.

- Data release: \`${manifest.release_id}\` (a local candidate; it is not published)
- App commit: \`${commit}\`
- Captured: ${date}, in Chromium, from a Pages build (\`${BASE}\`) that passed \`check:dist\`, served locally; page only, no browser chrome
- Total size: ${(total / 1024 / 1024).toFixed(2)} MiB in ${SHOTS.length} PNG files

| Image | Route | Viewport | Language | Theme | What it shows |
|---|---|---|---|---|---|
${rows.join('\n')}
`,
  );
  console.log(`total ${(total / 1024 / 1024).toFixed(2)} MiB`);
} finally {
  await browser?.close();
  await server?.close();
  rmSync(work, { recursive: true, force: true });
}
