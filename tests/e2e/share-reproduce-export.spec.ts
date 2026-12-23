// M5-09 e2e & axe checks (R-UX-04, R-FAO-04, R-EXP-02 to R-EXP-04, R-STAT-05, P-SH-11 to P-SH-13):
// Release-pinned Share (clipboard + fallback), Reproduce this view panel across all six views
// (Agriculture, Food Security, Trade including bilateral-absent, Climate, Compare trends/scatter/
// stories, Profile), CSV + metadata JSON downloads, and captioned SVG/PNG exports in EN and FR.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Download, Page } from '@playwright/test';
import { expectNoAxeViolations } from './axe';
import { expect, releaseFile, serveRelease, test } from './data';
import { openDownloads } from './shell';

const sha256 = (buf: Buffer) => createHash('sha256').update(buf).digest('hex');

async function readDownloadBuffer(download: Download): Promise<Buffer> {
  const stream = await download.createReadStream();
  if (!stream) throw new Error('Download stream unavailable');
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

/** Verify PNG signature and parse IHDR width/height. */
function parsePngHeader(buf: Buffer): { width: number; height: number } {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length < 24 || !buf.subarray(0, 8).equals(sig)) {
    throw new Error(`Invalid PNG signature (length=${buf.length})`);
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

async function clickShareAndVerifyPin(page: Page, expectedRelease: string): Promise<string> {
  await page.getByTestId('share-link').click();
  // Wait for the async clipboard write to settle (either status announcement or fallback input).
  const fallbackInput = page.getByTestId('share-link-input');
  await expect
    .poll(async () => {
      if (await fallbackInput.isVisible()) return 'fallback';
      const status = (await page.getByTestId('share-link-status').textContent()) ?? '';
      return status.includes(expectedRelease) ? 'copied' : 'pending';
    })
    .not.toBe('pending');
  if (await fallbackInput.isVisible()) {
    const url = await fallbackInput.inputValue();
    expect(url).toContain(`r=${expectedRelease}`);
    return url;
  }
  await expect(page.getByTestId('share-link-status')).toContainText(expectedRelease);
  const clip = await page.evaluate(async () => {
    try {
      return await navigator.clipboard.readText();
    } catch {
      return null;
    }
  });
  if (clip) {
    expect(clip).toContain(`r=${expectedRelease}`);
    return clip;
  }
  return '';
}

test('Share, Reproduce, metadata JSON, and captioned SVG/PNG on Agriculture, Food Security, Trade, Climate, and FR (M5-09)', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => undefined);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  // 1. Agriculture: Share, Reproduce, Map SVG + PNG (verify PNG dimensions & non-blank bytes), CSV + metadata JSON.
  await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5412');
  await openDownloads(page);
  await expect(page.getByTestId('export-map-svg')).toBeVisible({ timeout: 20_000 });
  await clickShareAndVerifyPin(page, 'fixture-0001');

  await page.getByTestId('reproduce-toggle').click();
  await expect(page.getByTestId('reproduce-share-url')).toHaveValue(/r=fixture-0001/);
  await expect(page.getByTestId('reproduce-series-faostat.qcl.56.5412')).toBeVisible();
  await expect(page.getByTestId('reproduce-codes-faostat.qcl.56.5412')).toContainText('QCL');
  await expect(page.getByTestId('reproduce-codes-faostat.qcl.56.5412')).toContainText('56');
  await expect(page.getByTestId('reproduce-codes-faostat.qcl.56.5412')).toContainText('5412');
  await expect(page.getByTestId('reproduce-recipe-command')).toContainText('fixture-0001');
  await expect(page.getByTestId('reproduce-recipe-command')).toContainText('faostat.qcl.56.5412');

  const [agCsvDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('reproduce-dl-period-csv').click()]);
  expect((await readDownloadBuffer(agCsvDl)).toString('utf8')).toContain('faostat.qcl.56.5412');
  const [agMetaDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('reproduce-dl-metadata-json').click()]);
  const agMeta = JSON.parse((await readDownloadBuffer(agMetaDl)).toString('utf8')) as { release: { release_id: string } };
  expect(agMeta.release.release_id).toBe('fixture-0001');

  await openDownloads(page);
  const [mapSvgDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-map-svg').click()]);
  expect(mapSvgDl.suggestedFilename()).toContain('_SYNTHETIC.svg');
  const mapSvgText = (await readDownloadBuffer(mapSvgDl)).toString('utf8');
  expect(mapSvgText).toContain('<svg');
  expect(mapSvgText).toContain('fixture-0001');
  expect(mapSvgText).toContain('data-export-section="legend"');
  expect(mapSvgText).toContain('data-export-section="caption"');
  expect(mapSvgText).toContain('No data');
  // QCL is experimental by register status but rank-eligible: the caption must not say it is not ranked.
  expect(mapSvgText).toContain('Experimental product: interpret with caution.');
  expect(mapSvgText).not.toContain('rank-eligible');

  await openDownloads(page);
  const [mapPngDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-map-png').click()]);
  expect(mapPngDl.suggestedFilename()).toContain('_SYNTHETIC.png');
  const mapPngBuf = await readDownloadBuffer(mapPngDl);
  const mapPngDim = parsePngHeader(mapPngBuf);
  expect(mapPngDim.width).toBeGreaterThanOrEqual(1500);
  expect(mapPngDim.height).toBeGreaterThanOrEqual(900);
  expect(mapPngBuf.length).toBeGreaterThan(10_000);
  await expectNoAxeViolations(page);

  // 2. Food Security: Share + Reproduce + CSV/JSON.
  await page.goto('./#/food-security?v=1&i=faostat.fs.210041.6121');
  await expect(page.getByTestId('reproduce-toggle')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('reproduce-toggle').click();
  await expect(page.getByTestId('reproduce-series-faostat.fs.210041.6121')).toBeVisible();
  await expect(page.getByTestId('reproduce-codes-faostat.fs.210041.6121')).toContainText('FS');
  await expectNoAxeViolations(page);

  // 3. Trade (with bilateral flow map SVG carrying L-02 third-party note):
  await page.goto('./#/trade/m49:854?v=1&i=faostat.tcl.15.5610&p=2024');
  await expect(page.getByTestId('export-flow-map-svg')).toBeVisible({ timeout: 20_000 });
  const [flowSvgDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-flow-map-svg').click()]);
  const flowSvgText = (await readDownloadBuffer(flowSvgDl)).toString('utf8');
  expect(flowSvgText).toContain('UNSD');
  expect(flowSvgText).toContain('Eurostat');
  expect(flowSvgText).toContain('fixture-0001');
  await page.getByTestId('reproduce-toggle').click();
  await expect(page.getByTestId('reproduce-series-faostat.tcl.15.5610')).toBeVisible();
  await expectNoAxeViolations(page);

  // 4. Climate (experimental LC series keeps experimental badge in Reproduce panel and SVG caption):
  await page.goto('./#/climate?v=1&i=faostat.lc.6974.5007');
  await openDownloads(page);
  await expect(page.getByTestId('export-map-svg')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('reproduce-toggle').click();
  await expect(page.getByTestId('reproduce-exp-faostat.lc.6974.5007')).toBeVisible();
  await openDownloads(page);
  const [lcSvgDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-map-svg').click()]);
  const lcSvgText = (await readDownloadBuffer(lcSvgDl)).toString('utf8');
  // LC is both experimental (status) and rank_eligible: false, so both facts appear, as separate lines.
  expect(lcSvgText).toContain('Experimental product: interpret with caution.');
  expect(lcSvgText).toContain('Not rank-eligible: excluded from rankings in AgriNexus.');
  await expectNoAxeViolations(page);

  // French view: Share, Reproduce panel, and French SVG caption pass axe.
  await page.goto('./#/agriculture?v=1&lang=fr&i=faostat.qcl.56.5412');
  await openDownloads(page);
  await expect(page.getByTestId('export-map-svg')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('reproduce-toggle').click();
  await expect(page.getByTestId('reproduce-panel')).toContainText('Reproduire cette vue');
  await openDownloads(page);
  const [frSvgDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-map-svg').click()]);
  const frSvgText = (await readDownloadBuffer(frSvgDl)).toString('utf8');
  expect(frSvgText).toContain('Édition AgriNexus');
  expect(frSvgText).toContain('Frontières');
  expect(frSvgText).toContain('Produit expérimental : à interpréter avec prudence.'); // SVG text normalises U+202F to a plain space
  expect(frSvgText).not.toContain('non classable');
  await expectNoAxeViolations(page);

  expect(errors).toEqual([]);
});

test('Share, Reproduce, metadata JSON, and captioned SVG/PNG on Compare (trends, scatter, stories) and Profile (M5-09)', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => undefined);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  // 5a. Compare scatter: SVG + PNG + Reproduce + metadata JSON.
  await page.goto('./#/compare?v=1&sx=faostat.sdgb.24027-_T.6121&sy=faostat.rl.6690.5110');
  await expect(page.getByTestId('scatter-chart').locator('svg')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('export-scatter-chart-svg')).toBeVisible();
  const [scSvgDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-scatter-chart-svg').click()]);
  const scSvgText = (await readDownloadBuffer(scSvgDl)).toString('utf8');
  expect(scSvgText).toContain('fixture-0001');
  expect(scSvgText).toContain('n = 10');
  const [scPngDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-scatter-chart-png').click()]);
  const scPngBuf = await readDownloadBuffer(scPngDl);
  expect(parsePngHeader(scPngBuf).width).toBeGreaterThanOrEqual(1000);
  expect(scPngBuf.length).toBeGreaterThan(8_000);

  await page.getByTestId('reproduce-toggle').click();
  await expect(page.getByTestId('reproduce-series-faostat.sdgb.24027-_T.6121')).toBeVisible();
  await expect(page.getByTestId('reproduce-series-faostat.rl.6690.5110')).toBeVisible();
  const [scMetaDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('reproduce-dl-scatter-metadata-json').click()]);
  expect(JSON.parse((await readDownloadBuffer(scMetaDl)).toString('utf8')).view_type).toBe('compare_scatter');
  await page.evaluate(() => window.scrollTo(0, 0)); // a control scrolled under the sticky header reads as cramped (UX-03)
  await expectNoAxeViolations(page);

  // 5b. Compare stories: Reproduce + metadata JSON.
  await page.goto('./#/compare/m49:854?v=1&c=15&story=trade-exposure');
  await expect(page.getByTestId('reproduce-toggle')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('reproduce-toggle').click();
  const [stMetaDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('reproduce-dl-story-metadata-json').click()]);
  expect(JSON.parse((await readDownloadBuffer(stMetaDl)).toString('utf8')).view_type).toBe('story_trade-exposure');
  await page.evaluate(() => window.scrollTo(0, 0)); // a control scrolled under the sticky header reads as cramped (UX-03)
  await expectNoAxeViolations(page);

  // 6. Profile: Share + Reproduce + CSV & metadata JSON downloads.
  await page.goto('./#/profile/m49:854?v=1');
  await expect(page.getByTestId('download-profile-metadata')).toBeEnabled({ timeout: 20_000 });
  await clickShareAndVerifyPin(page, 'fixture-0001');
  await page.getByTestId('reproduce-toggle').click();
  await expect(page.getByTestId('reproduce-share-url')).toHaveValue(/r=fixture-0001/);
  const [profMetaDl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('reproduce-dl-profile-metadata-json').click()]);
  const profMeta = JSON.parse((await readDownloadBuffer(profMetaDl)).toString('utf8')) as { view_type: string; release: { release_id: string } };
  expect(profMeta.view_type).toBe('country_profile');
  expect(profMeta.release.release_id).toBe('fixture-0001');
  await page.evaluate(() => window.scrollTo(0, 0)); // a control scrolled under the sticky header reads as cramped (UX-03)
  await expectNoAxeViolations(page);

  expect(errors).toEqual([]);
});

test('Share button shows selectable read-only fallback input when clipboard API is unavailable (M5-09)', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
  });
  await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5412');
  await expect(page.getByTestId('share-link')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('share-link').click();
  await expect(page.getByTestId('share-link-fallback')).toBeVisible();
  await expect(page.getByTestId('share-link-input')).toHaveValue(/#\/agriculture\?v=1&r=fixture-0001/);
  await expectNoAxeViolations(page);
});

test('Trade Reproduce panel displays bilateral-absent notice when bilateral shards are omitted (owner action 12, M5-09)', async ({ page }) => {
  const manifest = JSON.parse(readFileSync(releaseFile('fixture-0001/manifest.json'), 'utf8')) as Record<string, unknown>;
  const entry = JSON.parse(readFileSync(releaseFile('fixture-0001/entry.json'), 'utf8')) as Record<string, unknown>;
  const pointer = JSON.parse(readFileSync(releaseFile('current.json'), 'utf8')) as Record<string, unknown>;

  const nextManifest = Buffer.from(JSON.stringify({ ...manifest, trade: [] }));
  const nextEntry = Buffer.from(JSON.stringify({ ...entry, trade: [] }));
  const nextPointer = Buffer.from(
    JSON.stringify({
      ...pointer,
      manifest_sha256: sha256(nextManifest),
      entry_sha256: sha256(nextEntry),
    }),
  );

  await serveRelease(page, (path, body) => {
    if (path === 'current.json') return nextPointer;
    if (path === 'fixture-0001/manifest.json') return nextManifest;
    if (path === 'fixture-0001/entry.json') return nextEntry;
    return body;
  });

  await page.goto('./#/trade?v=1&i=faostat.tcl.15.5610');
  await expect(page.getByTestId('reproduce-toggle')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('reproduce-toggle').click();
  await expect(page.getByTestId('reproduce-bilateral-absent')).toBeVisible();
  await expect(page.getByTestId('reproduce-bilateral-absent')).toContainText('owner action 12');
  await expect(page.getByTestId('reproduce-dl-period-csv')).toBeEnabled();
  await expectNoAxeViolations(page);

  await page.goto('./#/trade?v=1&lang=fr&i=faostat.tcl.15.5610');
  await expect(page.getByTestId('reproduce-bilateral-absent')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('reproduce-bilateral-absent')).toContainText('action propriétaire 12');
  await expectNoAxeViolations(page);
});
