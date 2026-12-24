// M5-11 Integrated-workflow acceptance gate suite (BUILD_BRIEF §12, R-UX-03, R-UX-04, R-EXP-02,
// R-EXP-04, R-STAT-01 to R-STAT-05, P-SH-11, P-SH-12, P-SH-13).
// Runs in both Playwright projects (`desktop` and `mobile-360`) on fixtures in CI and, when
// AGRINEXUS_E2E_RELEASE is set, on a locally built real release.
import type { Download, Page } from '@playwright/test';
import { expectNoAxeViolations } from './axe';
import { expect, filterTable, getRealReleaseId, REAL_RELEASE_DIR, serveRealRelease, serveRelease, test } from './data';
import { openNav, openDownloads } from './shell';

async function readDownloadBuffer(download: Download): Promise<Buffer> {
  const stream = await download.createReadStream();
  if (!stream) throw new Error('Download stream unavailable');
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

function parsePngDimensions(buf: Buffer): { width: number; height: number } {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length < 24 || !buf.subarray(0, 8).equals(sig)) {
    throw new Error(`Invalid PNG signature (length=${buf.length})`);
  }
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/** Minimal RFC 4180 CSV parser (strips UTF-8 BOM, handles quoted fields with commas/quotes). */
function parseCsvRows(csv: string): { headers: string[]; rows: string[][] } {
  const text = csv.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell);
      if (row.some((c) => c !== '')) records.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c !== '')) records.push(row);
  }
  const [headers = [], ...rows] = records;
  return { headers, rows };
}

async function captureShareUrl(page: Page, expectedRelease: string): Promise<string> {
  await page.getByTestId('share-link').click();
  const fallback = page.getByTestId('share-link-input');
  await expect
    .poll(async () => {
      if (await fallback.isVisible()) return 'fallback';
      const status = (await page.getByTestId('share-link-status').textContent()) ?? '';
      return status.includes(expectedRelease) ? 'copied' : 'pending';
    })
    .not.toBe('pending');
  if (await fallback.isVisible()) {
    return fallback.inputValue();
  }
  const clip = await page.evaluate(async () => {
    try {
      return await navigator.clipboard.readText();
    } catch {
      return null;
    }
  });
  if (clip && clip.includes(`r=${expectedRelease}`)) return clip;
  await page.getByTestId('reproduce-toggle').click();
  return page.getByTestId('reproduce-share-url').inputValue();
}

interface SuiteTarget {
  label: string;
  isReal: boolean;
  releaseId: string;
  countryGeo: string;
  countryName: string;
  wheatPeriod: string;
  setup: (page: Page) => Promise<void>;
  setupFreshPage: (page: Page) => Promise<void>;
}

const TARGETS: SuiteTarget[] = [
  {
    label: 'fixtures',
    isReal: false,
    releaseId: 'fixture-0001',
    countryGeo: 'm49:854',
    countryName: 'Burkina Faso',
    wheatPeriod: '2024',
    setup: async () => undefined,
    setupFreshPage: async (page: Page) => serveRelease(page),
  },
  ...(REAL_RELEASE_DIR && getRealReleaseId()
    ? [
        {
          label: 'real-release',
          isReal: true,
          releaseId: getRealReleaseId() as string,
          countryGeo: 'm49:818',
          countryName: 'Egypt',
          wheatPeriod: '2024',
          setup: async (page: Page) => serveRealRelease(page),
          setupFreshPage: async (page: Page) => serveRealRelease(page),
        },
      ]
    : []),
];

for (const target of TARGETS) {
  const tag = target.isReal ? '-REAL' : '';

  test.describe(`Integrated workflows (${target.label})`, () => {
    test.beforeEach(async ({ page }) => {
      await target.setup(page);
    });

    test(`[IW-01a${tag}] one URL reaches all four themes plus Compare, Profile, Catalogue, and Build with one release load (axe on Overview and all four themes)`, async ({
      page,
    }) => {
      const currentReqs: string[] = [];
      const entryReqs: string[] = [];
      page.on('request', (req) => {
        const pathname = new URL(req.url()).pathname;
        if (/\/data\/current\.json$/.test(pathname)) currentReqs.push(pathname);
        if (/\/data\/[^/]+\/entry\.json$/.test(pathname)) entryReqs.push(pathname);
      });

      await page.goto('./#/overview?v=1');
      await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible({ timeout: 25_000 });
      await expectNoAxeViolations(page);

      const themeStops: Array<{ navLabel: string; readyTestId: string }> = [
        { navLabel: 'Agriculture', readyTestId: 'values-table' },
        { navLabel: 'Food security', readyTestId: 'values-table' },
        { navLabel: 'Trade', readyTestId: 'values-table' },
        { navLabel: 'Climate & Resources', readyTestId: 'values-table' },
      ];
      const workspaceStops: Array<{ navLabel: string; readyTestId?: string }> = [
        { navLabel: 'Compare' },
        { navLabel: 'Country profile' },
        { navLabel: 'Data catalogue', readyTestId: 'catalogue-module' },
        { navLabel: 'Build with FAOSTAT', readyTestId: 'build-module' },
      ];

      const nav = page.getByRole('navigation', { name: 'Modules' });
      for (const stop of themeStops) {
        await openNav(page);
        await nav.getByRole('link', { name: stop.navLabel, exact: true }).click();
        await expect(page.getByRole('heading', { level: 1, name: stop.navLabel })).toBeVisible({ timeout: 25_000 });
        await expect(page.getByTestId(stop.readyTestId)).toBeVisible({ timeout: 25_000 });
        await expectNoAxeViolations(page);
      }
      // Continue through the remaining four workspaces in the same session to verify single-release load across all 9 modules.
      for (const stop of workspaceStops) {
        await openNav(page);
        await nav.getByRole('link', { name: stop.navLabel, exact: true }).click();
        await expect(page.getByRole('heading', { level: 1, name: stop.navLabel })).toBeVisible({ timeout: 25_000 });
        if (stop.readyTestId) {
          await expect(page.getByTestId(stop.readyTestId)).toBeVisible({ timeout: 25_000 });
        }
      }

      // Single-release architecture: current.json and entry.json are each requested exactly once per session.
      expect(currentReqs).toHaveLength(1);
      expect(entryReqs).toHaveLength(1);
    });

    test(`[IW-01b${tag}] Compare, Profile, Catalogue, and Build pass axe from shell navigation with one release load`, async ({
      page,
    }) => {
      const currentReqs: string[] = [];
      const entryReqs: string[] = [];
      page.on('request', (req) => {
        const pathname = new URL(req.url()).pathname;
        if (/\/data\/current\.json$/.test(pathname)) currentReqs.push(pathname);
        if (/\/data\/[^/]+\/entry\.json$/.test(pathname)) entryReqs.push(pathname);
      });

      await page.goto('./#/overview?v=1');
      await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible({ timeout: 25_000 });

      const workspaceStops: Array<{ navLabel: string; readyTestId?: string }> = [
        { navLabel: 'Compare' },
        { navLabel: 'Country profile' },
        { navLabel: 'Data catalogue', readyTestId: 'catalogue-module' },
        { navLabel: 'Build with FAOSTAT', readyTestId: 'build-module' },
      ];

      const nav = page.getByRole('navigation', { name: 'Modules' });
      for (const stop of workspaceStops) {
        await openNav(page);
        await nav.getByRole('link', { name: stop.navLabel, exact: true }).click();
        await expect(page.getByRole('heading', { level: 1, name: stop.navLabel })).toBeVisible({ timeout: 25_000 });
        if (stop.readyTestId) {
          await expect(page.getByTestId(stop.readyTestId)).toBeVisible({ timeout: 25_000 });
        }
        await expectNoAxeViolations(page);
      }

      expect(currentReqs).toHaveLength(1);
      expect(entryReqs).toHaveLength(1);
    });

    test(`[IW-02${tag}] context carries across Agriculture, Trade, Profile, and Compare with explicit reset notices`, async ({
      page,
    }) => {
      // Start on Agriculture with country + Wheat production + explicit period.
      await page.goto(`./#/agriculture/${target.countryGeo}?v=1&i=faostat.qcl.15.5510&p=${target.wheatPeriod}`);
      await expect(page.getByTestId('values-table')).toContainText(target.countryName, { timeout: 25_000 });

      // Carry the same crop and country to Trade via the explicit crop thread (no silent change).
      const thread = page.getByTestId('thread');
      await expect(thread).toBeVisible();
      await thread.getByRole('button', { name: 'Trade of Wheat' }).click();
      await expect(page).toHaveURL(
        new RegExp(`#/trade/${target.countryGeo}\\?.*p=${target.wheatPeriod}.*i=faostat\\.tcl\\.15\\.5610`),
      );
      await expect(page.getByTestId('switch-notice')).toHaveCount(0);
      await expect(page.getByTestId('values-table')).toContainText(target.countryName, { timeout: 25_000 });
      await expectNoAxeViolations(page);

      // Switch to Food security via shell nav: Trade indicator does not belong there, so reset notice explains visibly (R-UX-03).
      const nav = page.getByRole('navigation', { name: 'Modules' });
      await openNav(page);
      await nav.getByRole('link', { name: 'Food security', exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`#/food-security/${target.countryGeo}`));
      const resetNotice = page.getByTestId('switch-notice');
      await expect(resetNotice).toBeVisible();
      await expect(resetNotice).toContainText('Food security');
      await expect(page.getByTestId('values-table')).toBeVisible({ timeout: 25_000 });
      await expectNoAxeViolations(page);

      // Carry country to Country profile (zero re-selection required).
      await openNav(page);
      await nav.getByRole('link', { name: 'Country profile', exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`#/profile/${target.countryGeo}`));
      await expect(page.getByRole('heading', { level: 2, name: target.countryName })).toBeVisible({ timeout: 25_000 });
      await expectNoAxeViolations(page);

      // Carry country to Compare (country remains in URL context).
      await openNav(page);
      await nav.getByRole('link', { name: 'Compare', exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`#/compare/${target.countryGeo}`));
      await expect(page.getByRole('heading', { level: 1, name: 'Compare' })).toBeVisible({ timeout: 25_000 });
      await expectNoAxeViolations(page);
    });

    test(`[IW-03${tag}] food security to trade to production path for one country by keyboard alone`, async ({ page }) => {
      // 1. Start on Food security (PoU) for one country, pinned to the loaded release.
      await page.goto(
        `./#/food-security/${target.countryGeo}?v=1&r=${target.releaseId}&i=faostat.fs.210041.6121`,
      );
      await expect(page.getByTestId('values-table')).toBeVisible({ timeout: 25_000 });
      await filterTable(page, target.countryName);
      await expect(page.getByTestId('values-table')).toContainText(target.countryName);
      await expectNoAxeViolations(page);

      // 2. Navigate to Trade by keyboard alone (focus + Enter on shell navigation link).
      await openNav(page);
      const tradeNav = page.getByRole('navigation', { name: 'Modules' }).getByRole('link', { name: 'Trade', exact: true });
      await tradeNav.focus();
      await expect(tradeNav).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(new RegExp(`#/trade/${target.countryGeo}\\?.*r=${target.releaseId}`));
      await expect(page.getByTestId('values-table')).toBeVisible({ timeout: 25_000 });
      await expect(page.getByTestId('values-table')).toContainText(target.countryName);
      await expectNoAxeViolations(page);

      // 3. Follow the Wheat crop thread to Agriculture production by keyboard alone (focus + Enter).
      const prodBtn = page.getByTestId('thread').getByRole('button', { name: 'Production of Wheat' });
      await expect(prodBtn).toBeVisible({ timeout: 25_000 });
      await prodBtn.focus();
      await expect(prodBtn).toBeFocused();
      await page.keyboard.press('Enter');

      // Same country, same cereal (Wheat = 15), same release pin throughout.
      await expect(page).toHaveURL(
        new RegExp(`#/agriculture/${target.countryGeo}\\?.*r=${target.releaseId}.*i=faostat\\.qcl\\.15\\.5510`),
      );
      await expect(page.getByRole('heading', { level: 1, name: 'Agriculture' })).toBeVisible();
      await expect(page.getByTestId('values-table')).toContainText(target.countryName, { timeout: 25_000 });
      await expectNoAxeViolations(page);
    });

    test(`[IW-04${tag}] Compare rejects incompatible periods and climate pairs with visible reasons and draws nothing`, async ({
      page,
    }) => {
      // 1. Annual vs 3-year rolling average: rejected, draws nothing.
      await page.goto('./#/compare?v=1&sx=faostat.qcl.56.5510&sy=faostat.fs.210041.6121');
      await expect(page.getByTestId('scatter-period-rejected')).toHaveAttribute('data-reason', 'annual_vs_rolling', {
        timeout: 25_000,
      });
      await expect(page.getByTestId('scatter-chart')).toHaveCount(0);
      await expectNoAxeViolations(page);

      // 2. Calendar vs meteorological without D-117 opt-in (sa=yt): rejected, draws nothing.
      await page.goto('./#/compare?v=1&sx=faostat.qcl.56.5412&sy=faostat.et.7020.7271');
      await expect(page.getByTestId('scatter-period-rejected')).toHaveAttribute('data-reason', 'calendar_vs_meteorological', {
        timeout: 25_000,
      });
      await expect(page.getByTestId('scatter-chart')).toHaveCount(0);
      await expectNoAxeViolations(page);

      // 3. Climate pair blocked by emissions scope mismatch (on both fixtures and real -16): draws nothing.
      await page.goto(
        './#/compare?v=1&sx=faostat.gt.6996.723113.source-3050&sy=faostat.gt.6518.723113.source-3050',
      );
      await expect(page.getByTestId('scatter-blocked')).toHaveAttribute('data-reason', 'emissions_scope_mismatch', {
        timeout: 25_000,
      });
      await expect(page.getByTestId('scatter-chart')).toHaveCount(0);
      await expect(page.getByTestId('scatter-table')).toHaveCount(0);
      await expectNoAxeViolations(page);

      // 4. On fixtures (which carry alternate GWP AR6 `723114` and 1991-2020 baseline `7272` test series), verify GWP & baseline blocks.
      if (!target.isReal) {
        await page.goto(
          './#/compare/m49:854?v=1&i=faostat.gt.6996.723113.source-3050&p=2024&lite=1&i2=faostat.gt.6996.723114.source-3050',
        );
        await expect(page.getByTestId('split-blocked')).toContainText('different global warming potential bases');
        await expect(page.getByTestId('svg-map')).toHaveCount(0);

        await page.goto(
          './#/compare/m49:854?v=1&i=faostat.et.7020.7271&p=met-2023&lite=1&i2=faostat.et.7020.7272',
        );
        await expect(page.getByTestId('split-blocked')).toContainText('The temperature baselines differ.');
        await expect(page.getByTestId('svg-map')).toHaveCount(0);
        await expectNoAxeViolations(page);
      }
    });

    test(`[IW-05${tag}] share URL survives a fresh page, back/forward restores 3 navigations, and foreign release pin warns`, async ({
      page,
      context,
    }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => undefined);

      // 1. Copy the Share link (with r=) and open it in a brand-new page.
      await page.goto(`./#/agriculture/${target.countryGeo}?v=1&i=faostat.qcl.56.5510&p=${target.wheatPeriod}`);
      await expect(page.getByTestId('values-table')).toContainText(target.countryName, { timeout: 25_000 });
      const sharedUrl = await captureShareUrl(page, target.releaseId);
      expect(sharedUrl).toContain(`r=${target.releaseId}`);
      expect(sharedUrl).toContain('i=faostat.qcl.56.5510');

      const hashIndex = sharedUrl.indexOf('#/');
      expect(hashIndex).toBeGreaterThanOrEqual(0);
      const relativeShared = `./${sharedUrl.slice(hashIndex)}`;

      const freshPage = await context.newPage();
      await target.setupFreshPage(freshPage);
      await freshPage.goto(relativeShared);
      await expect(freshPage.getByRole('heading', { level: 1, name: 'Agriculture' })).toBeVisible({ timeout: 25_000 });
      await expect(freshPage.getByTestId('values-table')).toContainText(target.countryName, { timeout: 25_000 });
      await expect(freshPage).toHaveURL(new RegExp(`r=${target.releaseId}`));
      await expectNoAxeViolations(freshPage);
      await freshPage.close();

      // 2. Three navigations + Back and Forward restore each state cleanly.
      const nav = page.getByRole('navigation', { name: 'Modules' });
      await openNav(page);
      await nav.getByRole('link', { name: 'Trade', exact: true }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Trade' })).toBeVisible({ timeout: 25_000 });

      await openNav(page);
      await nav.getByRole('link', { name: 'Climate & Resources', exact: true }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Climate & Resources' })).toBeVisible({ timeout: 25_000 });

      await openNav(page);
      await nav.getByRole('link', { name: 'Data catalogue', exact: true }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Data catalogue' })).toBeVisible({ timeout: 25_000 });

      await page.goBack();
      await expect(page.getByRole('heading', { level: 1, name: 'Climate & Resources' })).toBeVisible();
      await page.goBack();
      await expect(page.getByRole('heading', { level: 1, name: 'Trade' })).toBeVisible();
      await page.goBack();
      await expect(page.getByRole('heading', { level: 1, name: 'Agriculture' })).toBeVisible();

      await page.goForward();
      await expect(page.getByRole('heading', { level: 1, name: 'Trade' })).toBeVisible();
      await page.goForward();
      await expect(page.getByRole('heading', { level: 1, name: 'Climate & Resources' })).toBeVisible();
      await page.goForward();
      await expect(page.getByRole('heading', { level: 1, name: 'Data catalogue' })).toBeVisible();

      // 3. Link pinned to another release displays the explicit pin warning.
      await page.goto('./#/agriculture?v=1&r=2020-01-other-release&i=faostat.qcl.56.5510');
      const pinNotice = page.getByTestId('pin-notice');
      await expect(pinNotice).toBeVisible({ timeout: 25_000 });
      await expect(pinNotice).toContainText('2020-01-other-release');
      await expect(pinNotice).toContainText(target.releaseId);
      await expectNoAxeViolations(page);
    });

    test(`[IW-06${tag}] exports match the displayed selection across all four themes (CSV, metadata JSON, SVG, PNG)`, async ({
      page,
    }) => {
      const themeViews: Array<{
        name: string;
        hash: string;
        seriesId: string;
        periodIdFromDisplayed: (displayed: string) => string;
        expectedSeriesPattern: RegExp;
      }> = [
        {
          name: 'Agriculture',
          hash: `./#/agriculture/${target.countryGeo}?v=1&i=faostat.qcl.56.5510&p=2024`,
          seriesId: 'faostat.qcl.56.5510',
          periodIdFromDisplayed: (displayed) => displayed.trim(),
          expectedSeriesPattern: /Maize production/i,
        },
        {
          name: 'Food security',
          hash: `./#/food-security/${target.countryGeo}?v=1&i=faostat.fs.210041.6121`,
          seriesId: 'faostat.fs.210041.6121',
          periodIdFromDisplayed: (displayed) => displayed.trim().replace('–', '-'),
          expectedSeriesPattern: /Prevalence of undernourishment/i,
        },
        {
          name: 'Trade',
          hash: `./#/trade/${target.countryGeo}?v=1&i=faostat.tcl.15.5610&p=2024`,
          seriesId: 'faostat.tcl.15.5610',
          periodIdFromDisplayed: (displayed) => displayed.trim(),
          expectedSeriesPattern: /wheat/i,
        },
        {
          name: 'Climate',
          hash: `./#/climate/${target.countryGeo}?v=1&i=faostat.et.7020.7271`,
          seriesId: 'faostat.et.7020.7271',
          periodIdFromDisplayed: (displayed) => {
            const match = displayed.match(/(\d{4})/);
            if (!match) throw new Error(`Expected 4-digit year in Climate displayed period "${displayed}"`);
            return `met-${match[1]}`;
          },
          expectedSeriesPattern: /Temperature change/i,
        },
      ];

      for (const view of themeViews) {
        await page.goto(view.hash);
        await openDownloads(page);
        await expect(page.getByTestId('export-map-svg')).toBeVisible({ timeout: 25_000 });
        await filterTable(page, target.countryName);
        await expect(page.getByTestId('values-table')).toContainText(target.countryName, { timeout: 25_000 });

        const displayedPeriod = ((await page.getByTestId('period-value').textContent()) ?? '').trim();
        expect(displayedPeriod, `${view.name} displayed period must be non-empty`).not.toBe('');
        const expectedPeriodId = view.periodIdFromDisplayed(displayedPeriod);

        const headingText = (await page.locator('#main h2').first().textContent()) ?? '';
        expect(headingText, `${view.name} heading should name displayed period "${displayedPeriod}"`).toContain(
          displayedPeriod,
        );

        // Open Reproduce panel to download period CSV + metadata JSON.
        await page.getByTestId('reproduce-toggle').click();
        const [csvDl] = await Promise.all([
          page.waitForEvent('download'),
          page.getByTestId('reproduce-dl-period-csv').click(),
        ]);
        const csvText = (await readDownloadBuffer(csvDl)).toString('utf8');
        const { headers, rows } = parseCsvRows(csvText);
        expect(rows.length, `${view.name} CSV must contain exported rows`).toBeGreaterThan(0);

        const col = (name: string) => {
          const idx = headers.indexOf(name);
          expect(idx, `${view.name} CSV must include column ${name}`).toBeGreaterThanOrEqual(0);
          return idx;
        };
        const seriesCol = col('series_id');
        const geoCol = col('geo_id');
        const periodCol = col('period_id');
        const provenanceCol = col('provenance_class');
        const sourceReleaseCol = col('source_release_id');
        col('transformation_id');
        col('source_row_ref');
        col('source_note');

        // Every exported row matches the displayed series and exact displayed period, with provenance populated.
        for (const r of rows) {
          expect(r[seriesCol], `${view.name} CSV row series_id`).toBe(view.seriesId);
          expect(r[periodCol], `${view.name} CSV row period_id`).toBe(expectedPeriodId);
          expect(r[provenanceCol], `${view.name} CSV row provenance_class`).not.toBe('');
          expect(r[sourceReleaseCol], `${view.name} CSV row source_release_id`).not.toBe('');
        }
        // The selected area on screen is present in the exported geo_id column.
        expect(
          rows.some((r) => r[geoCol] === target.countryGeo),
          `${view.name} CSV geo_id column must contain ${target.countryGeo}`,
        ).toBe(true);

        const [metaDl] = await Promise.all([
          page.waitForEvent('download'),
          page.getByTestId('reproduce-dl-metadata-json').click(),
        ]);
        const meta = JSON.parse((await readDownloadBuffer(metaDl)).toString('utf8')) as {
          release: { release_id: string };
          series: { series_id: string } | Array<{ series_id: string }>;
        };
        expect(meta.release.release_id).toBe(target.releaseId);
        const seriesMatch = Array.isArray(meta.series)
          ? meta.series.some((s) => s.series_id === view.seriesId)
          : meta.series.series_id === view.seriesId;
        expect(seriesMatch, `${view.name} metadata JSON must name ${view.seriesId}`).toBe(true);

        // Download captioned SVG & PNG and verify SVG caption matches exact series, displayed period, and release.
        await openDownloads(page);
        const [svgDl] = await Promise.all([
          page.waitForEvent('download'),
          page.getByTestId('export-map-svg').click(),
        ]);
        const svgText = (await readDownloadBuffer(svgDl)).toString('utf8');
        expect(svgText).toContain('data-export-section="caption"');
        expect(svgText).toContain(target.releaseId);
        expect(svgText).toMatch(view.expectedSeriesPattern);
        expect(svgText).toContain(displayedPeriod);

        // PNG rasterises the same composeCaptionedSvg document; ImageExportButtons exposes no separate PNG caption DOM hook.
        await openDownloads(page);
        const [pngDl] = await Promise.all([
          page.waitForEvent('download'),
          page.getByTestId('export-map-png').click(),
        ]);
        const pngBuf = await readDownloadBuffer(pngDl);
        const dim = parsePngDimensions(pngBuf);
        expect(dim.width).toBeGreaterThanOrEqual(1500);
        expect(dim.height).toBeGreaterThanOrEqual(900);
        expect(pngBuf.length).toBeGreaterThan(10_000);
      }
    });
  });
}
