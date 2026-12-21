// M5-11 FAOSTAT showcase and EN/FR acceptance gate suite (BUILD_BRIEF §12, R-UX-07,
// R-BRAND-01 to R-BRAND-07, R-FAO-01 to R-FAO-06, P-SH-10, D-123, D-130).
// Runs in both Playwright projects (`desktop` and `mobile-360`) on fixtures in CI and, when
// AGRINEXUS_E2E_RELEASE is set, on a locally built real release.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expectNoAxeViolations } from './axe';
import { expect, getRealReleaseId, REAL_RELEASE_DIR, releaseFile, serveRealRelease, serveRelease, test } from './data';

const sha256 = (buf: Buffer) => createHash('sha256').update(buf).digest('hex');

/** Allowed official hosts for FAOSTAT and supplementary source links in Catalogue & Build (zero live fetches in CI). */
const ALLOWED_FAO_HOSTS = new Set(['www.fao.org', 'bulks-faostat.fao.org']);
const ALLOWED_SUPPLEMENTARY_HOSTS = new Set(['sdmx.data.unicef.org', 'www.ipcinfo.org', 'www.who.int', 'www.naturalearthdata.com']);

/** Recorded official URL patterns checked once by hand on 2026-12-15. */
const ALLOWED_OFFICIAL_PATTERNS: readonly RegExp[] = [
  /^https:\/\/www\.fao\.org\/faostat\/(en|fr)\/$/,
  /^https:\/\/www\.fao\.org\/faostat\/en\/#data\/[A-Z0-9]+$/,
  /^https:\/\/www\.fao\.org\/faostat\/en\/#developer-portal\/sign-in$/,
  /^https:\/\/www\.fao\.org\/statistics\/highlights-archive\/highlights-detail\/faostat-launches-a-new-api-developer-portal-to-make-data-access-easier\/en$/,
  /^https:\/\/www\.fao\.org\/contact-us\/terms\/db-terms-of-use\/?$/,
  /^https:\/\/bulks-faostat\.fao\.org\/production\/[A-Za-z0-9_().,-]+\.(json|zip)$/,
  /^https:\/\/sdmx\.data\.unicef\.org\/ws\/public\/sdmxapi\/rest\/dataflow\/UNICEF\/NUTRITION\/1\.0$/,
  /^https:\/\/www\.ipcinfo\.org\/$/,
];

/**
 * Common English UI strings that must NEVER appear in the French interface (outside the intentionally
 * bilingual `disclaimer-en` footer paragraph, `<code>`/`<pre>` CLI snippets, and FAO's upstream
 * English-only `datasets_E.json` DatasetName entries in the Catalogue domain dropdown).
 * Proper names and codes (FAOSTAT, AgriNexus, UNICEF, WHO, Natural Earth, UNSD, Eurostat, MODIS,
 * AR5, AR6, CSV, JSON, SVG, PNG, Python, Node, TypeScript, Rscript, CI, fixtures) are intentionally
 * excluded from this check.
 */
const FORBIDDEN_ENGLISH_UI_PHRASES: readonly RegExp[] = [
  /\bNo data\b/,
  /\bLoading…/,
  /\bDownload CSV\b/,
  /\bExport map\b/,
  /\bFood security\b/,
  /\bTrade & Markets\b/,
  /\bClimate & Resources\b/,
  /\bCountry profile\b/,
  /\bData catalogue\b/,
  /\bBuild with FAOSTAT\b/,
  /\bPeriod type:/,
  /\bIn AgriNexus\b/,
  /\bAt source, not yet integrated\b/,
  /\bRestricted or pending verification\b/,
  /\bExperimental product\b/,
  /\bHypothetical\b/,
  /\bReproduce this view\b/,
  /\bShare link\b/,
  /\bTested in CI\b/,
  /\bNot an official product of the Food and Agriculture Organization\b/,
];

const ALL_MODULES = [
  { id: 'overview', hash: './#/overview?v=1' },
  { id: 'agriculture', hash: './#/agriculture?v=1' },
  { id: 'food-security', hash: './#/food-security?v=1' },
  { id: 'trade', hash: './#/trade?v=1' },
  { id: 'climate', hash: './#/climate?v=1' },
  { id: 'compare', hash: './#/compare?v=1' },
  { id: 'profile', hash: './#/profile/m49:854?v=1' },
  { id: 'catalogue', hash: './#/catalogue?v=1' },
  { id: 'build', hash: './#/build?v=1' },
] as const;

interface ShowcaseTarget {
  label: string;
  isReal: boolean;
  releaseId: string;
  storyGeo: string;
  setup: (page: Page) => Promise<void>;
}

const TARGETS: ShowcaseTarget[] = [
  {
    label: 'fixtures',
    isReal: false,
    releaseId: 'fixture-0001',
    storyGeo: 'm49:854',
    setup: async () => undefined,
  },
  ...(REAL_RELEASE_DIR && getRealReleaseId()
    ? [
        {
          label: 'real-release',
          isReal: true,
          releaseId: getRealReleaseId() as string,
          storyGeo: 'm49:818',
          setup: async (page: Page) => serveRealRelease(page),
        },
      ]
    : []),
];

for (const target of TARGETS) {
  const tag = target.isReal ? '-REAL' : '';

  test.describe(`FAOSTAT showcase (${target.label})`, () => {
    test.beforeEach(async ({ page }) => {
      await target.setup(page);
    });

    test(`[FS-01${tag}] official catalogue and hub links match allowed hosts and patterns without live fetches, and TM is restricted/pending`, async ({
      page,
    }) => {
      const externalRequests: string[] = [];
      page.on('request', (req) => {
        const u = new URL(req.url());
        if (u.hostname !== '127.0.0.1' && u.hostname !== 'localhost') {
          externalRequests.push(req.url());
        }
      });

      // 1. Catalogue Domains tab: inspect every external link and verify TM availability state (owner action 12).
      await page.goto('./#/catalogue?v=1&cv=domains');
      await expect(page.getByTestId('catalogue-module')).toBeVisible({ timeout: 25_000 });
      await expect(page.getByTestId('domain-availability-TM')).toHaveText('Restricted or pending verification');
      await expect(page.getByTestId('domain-reason-TM')).toContainText('owner action 12');

      const catalogueLinks = await page.locator('a[href^="https://"]').evaluateAll((els) =>
        [...new Set(els.map((el) => el.getAttribute('href') ?? '').filter(Boolean))],
      );
      expect(catalogueLinks.length).toBeGreaterThan(0);

      // 2. Build with FAOSTAT hub: inspect every external link (including verified developer portal sign-in link).
      await page.goto('./#/build?v=1');
      await expect(page.getByTestId('build-module')).toBeVisible({ timeout: 25_000 });
      await expect(page.getByTestId('build-api-signin-link')).toHaveAttribute(
        'href',
        'https://www.fao.org/faostat/en/#developer-portal/sign-in',
      );
      const buildLinks = await page.locator('a[href^="https://"]').evaluateAll((els) =>
        [...new Set(els.map((el) => el.getAttribute('href') ?? '').filter(Boolean))],
      );
      expect(buildLinks.length).toBeGreaterThan(0);

      // Every Build link must be on an allowed FAO host; every Catalogue link on an allowed FAO or supplementary host.
      for (const href of buildLinks) {
        const parsed = new URL(href);
        expect(ALLOWED_FAO_HOSTS.has(parsed.hostname), `disallowed Build host: ${href}`).toBe(true);
        expect(
          ALLOWED_OFFICIAL_PATTERNS.some((re) => re.test(href)),
          `Build URL does not match recorded official pattern: ${href}`,
        ).toBe(true);
      }
      for (const href of catalogueLinks) {
        const parsed = new URL(href);
        expect(
          ALLOWED_FAO_HOSTS.has(parsed.hostname) || ALLOWED_SUPPLEMENTARY_HOSTS.has(parsed.hostname),
          `disallowed Catalogue host: ${href}`,
        ).toBe(true);
        expect(
          ALLOWED_OFFICIAL_PATTERNS.some((re) => re.test(href)),
          `Catalogue URL does not match recorded official pattern: ${href}`,
        ).toBe(true);
      }

      // Zero live network fetches to external hosts occurred during browsing.
      expect(externalRequests).toEqual([]);

      // French TM availability state while owner action 12 is open.
      await page.goto('./#/catalogue?v=1&lang=fr&cv=domains');
      await expect(page.getByTestId('domain-availability-TM')).toHaveText('Restreint ou en attente de vérification', {
        timeout: 25_000,
      });
      await expectNoAxeViolations(page);

      // 3. On the real release, verify original domain, item/months, and element codes against raw FAOSTAT archives.
      // DuckDB verification query run against local raw FAOSTAT archives (2026-12-15):
      //   -- QCL: SELECT DISTINCT "Item Code", "Item", "Element Code", "Element", "Unit"
      //   --      FROM read_csv('Production_Crops_Livestock_E_All_Data_(Normalized).csv', all_varchar=true)
      //   --      WHERE "Item Code" = '56' AND "Element Code" = '5510';
      //   --      -> ('56', 'Maize (corn)', '5510', 'Production', 't')
      //   -- FS:  WHERE "Item Code" = '210041' AND "Element Code" = '6121'
      //   --      -> ('210041', 'Prevalence of undernourishment (percent) (3-year average)', '6121', 'Value', '%')
      //   -- TCL: WHERE "Item Code" = '15' AND "Element Code" = '5610'
      //   --      -> ('15', 'Wheat', '5610', 'Import quantity', 't')
      //   -- ET:  WHERE "Months Code" = '7020' AND "Element Code" = '7271'
      //   --      -> ('7020', 'Meteorological year', '7271', 'Temperature change', '°C')
      //   -- GT:  WHERE "Item Code" = '6518' AND "Element Code" = '723113'
      //   --      -> ('6518', 'Agrifood systems', '723113', 'Emissions (CO2eq) (AR5)', 'kt')
      if (target.isReal) {
        const archiveSamples = [
          { seriesId: 'faostat.qcl.56.5510', domain: 'QCL', item: '56', element: '5510' },
          { seriesId: 'faostat.fs.210041.6121', domain: 'FS', item: '210041', element: '6121' },
          { seriesId: 'faostat.tcl.15.5610', domain: 'TCL', item: '15', element: '5610' },
          { seriesId: 'faostat.et.7020.7271', domain: 'ET', item: '7020', element: '7271' },
          { seriesId: 'faostat.gt.6518.723113.source-3050', domain: 'GT', item: '6518', element: '723113' },
        ];
        for (const sample of archiveSamples) {
          await page.goto(`./#/catalogue/${sample.seriesId}?v=1`);
          const codes = page.getByTestId('detail-codes');
          await expect(codes).toBeVisible({ timeout: 25_000 });
          await expect(codes).toContainText(sample.domain);
          await expect(codes).toContainText(sample.item);
          await expect(codes).toContainText(sample.element);
        }
      }
    });

    test(`[FS-02${tag}] all six gallery examples open their target views cleanly with release pin r`, async ({ page }) => {
      const exampleTargets = [
        { id: 'production-and-yield', readyTestId: 'values-table' },
        { id: 'food-security-diet-affordability', readyTestId: 'values-table' },
        { id: 'bilateral-trade-supplier-concentration', readyTestId: 'trade' },
        { id: 'environmental-comparison', readyTestId: 'split-maps' },
        { id: 'cereal-production-trade-food-security', readyTestId: 'compare-stories' },
        { id: 'temperature-anomaly-crop-yield', readyTestId: 'compare-scatter' },
      ] as const;

      for (const ex of exampleTargets) {
        await page.goto('./#/catalogue/examples?v=1');
        await expect(page.getByTestId('gallery-module')).toHaveAttribute('aria-busy', 'false', { timeout: 25_000 });
        await page.getByTestId(`gallery-open-${ex.id}`).click();
        await expect.poll(() => page.evaluate(() => window.location.hash)).toContain(`r=${target.releaseId}`);
        await expect(page.getByTestId(ex.readyTestId)).toBeVisible({ timeout: 25_000 });
      }
      await expectNoAxeViolations(page);
    });

    test(`[FS-04${tag}] R-BRAND-06 provenance labels distinguish FAOSTAT, supplementary, derived, and story.* derived figures with formula`, async ({
      page,
    }) => {
      // 1. FAOSTAT primary series (Agriculture).
      await page.goto('./#/agriculture?v=1&i=faostat.qcl.56.5510');
      await expect(page.getByTestId('series-provenance')).toContainText('FAOSTAT', { timeout: 25_000 });
      await expectNoAxeViolations(page);

      // 2. Derived series with method (Agriculture share of world).
      await page.goto('./#/agriculture?v=1&i=derived.share_of_world.qcl.56.5510');
      await expect(page.getByTestId('series-provenance')).toContainText(/Derived/i, { timeout: 25_000 });
      await expectNoAxeViolations(page);

      // 3. Supplementary non-FAOSTAT source: UNICEF JME stunting series on real release, and Supplementary section on Catalogue.
      if (target.isReal) {
        // The FAOSTAT-only edition (D-142) carries no supplementary series; the catalogue lists the UNICEF feed as
        // a known source that this release does not include.
        await page.goto('./#/catalogue?v=1&cv=domains');
        await expect(page.getByTestId('catalogue-module')).toContainText('Supplementary non-FAOSTAT sources', {
          timeout: 25_000,
        });
        await expect(page.getByTestId('catalogue-module')).toContainText('Not included in this release');
        await expectNoAxeViolations(page);
      } else {
        await page.goto('./#/catalogue?v=1&cv=domains');
        await expect(page.getByTestId('catalogue-module')).toContainText('Supplementary non-FAOSTAT sources', {
          timeout: 25_000,
        });
        await expect(page.getByTestId('catalogue-module')).toContainText('Joint Malnutrition Estimates');
      }

      // 4. Trade derived balance series.
      await page.goto('./#/trade?v=1&i=derived.trade_balance.tcl.15.quantity');
      await expect(page.getByTestId('series-provenance')).toContainText(/Derived/i, { timeout: 25_000 });
      await expectNoAxeViolations(page);

      // 5. Compare Stories: Preset 1 derived FBS formula + Preset 5 story.* derived figure with formula & Hypothetical badge.
      await page.goto(`./#/compare/${target.storyGeo}?v=1&c=15&story=production-trade-food-security`);
      await expect(page.getByTestId('compare-stories')).toHaveAttribute('aria-busy', 'false', { timeout: 25_000 });
      await expect(page.getByTestId('story-statement-import-dependency')).toContainText('M / (P + M − X)');
      await expect(page.getByTestId('story-facts-table')).toContainText(/Derived/i);

      await page.getByTestId('story-tab-trade-exposure').click();
      await expect(page.getByTestId('compare-stories')).toHaveAttribute('aria-busy', 'false', { timeout: 25_000 });
      const expCard = page.getByTestId('story-statement-hypothetical-exposure');
      const hasBilateral = !target.isReal || Boolean((JSON.parse(readFileSync(`${REAL_RELEASE_DIR}/manifest.json`, 'utf8')) as { trade?: unknown[] }).trade?.length);
      if (hasBilateral) {
        await expect(expCard).toBeVisible();
        await expect(expCard.getByTestId('story-hypothetical-badge')).toHaveText('Hypothetical');
        await expect(expCard).toContainText(/Derived/i);
        await expect(page.getByTestId('story-facts-table')).toContainText('static_supplier_exposure');
      } else {
        await expect(page.getByTestId('story-statement-observed-suppliers')).toContainText('not available in this release');
        await expect(expCard).toHaveCount(0);
      }
      await expectNoAxeViolations(page);
    });

    test(`[FS-05${tag}] bilingual EN and FR non-endorsement disclaimer is visible on every module in both languages`, async ({
      page,
    }) => {
      for (const lang of ['en', 'fr'] as const) {
        for (const mod of ALL_MODULES) {
          const url = lang === 'fr' ? `${mod.hash}&lang=fr` : mod.hash;
          await page.goto(url);
          const enDisclaimer = page.getByTestId('disclaimer-en');
          const frDisclaimer = page.getByTestId('disclaimer-fr');
          await expect(enDisclaimer, `${mod.id} (${lang}) EN disclaimer`).toBeVisible({ timeout: 25_000 });
          await expect(enDisclaimer).toContainText(
            'not an official product of the Food and Agriculture Organization of the United Nations (FAO)',
          );
          await expect(frDisclaimer, `${mod.id} (${lang}) FR disclaimer`).toBeVisible();
          await expect(frDisclaimer).toContainText(
            'pas un produit officiel de l’Organisation des Nations Unies pour l’alimentation et l’agriculture (FAO)',
          );
        }
      }
    });
  });
}

test('[FS-02-NO-TM] bilateral gallery example shows explicit owner action 12 notice when bilateral shards are absent', async ({
  page,
}) => {
  const origEntry = JSON.parse(readFileSync(releaseFile('fixture-0001/entry.json'), 'utf8')) as Record<string, unknown>;
  const origManifest = JSON.parse(readFileSync(releaseFile('fixture-0001/manifest.json'), 'utf8')) as Record<string, unknown>;
  const origPointer = JSON.parse(readFileSync(releaseFile('current.json'), 'utf8')) as Record<string, unknown>;

  delete origEntry.trade;
  delete origManifest.trade;
  const entryBuf = Buffer.from(JSON.stringify(origEntry), 'utf8');
  const manifestBuf = Buffer.from(JSON.stringify(origManifest), 'utf8');
  const pointerBuf = Buffer.from(
    JSON.stringify({
      ...origPointer,
      entry_sha256: sha256(entryBuf),
      manifest_sha256: sha256(manifestBuf),
    }),
    'utf8',
  );

  await serveRelease(page, (rel, body) => {
    if (rel === 'current.json') return pointerBuf;
    if (rel === 'fixture-0001/entry.json') return entryBuf;
    if (rel === 'fixture-0001/manifest.json') return manifestBuf;
    if (rel.includes('/trade/') || rel.includes('/index/trade/')) return null;
    return body;
  });

  await page.goto('./#/catalogue/examples?v=1');
  await expect(page.getByTestId('gallery-module')).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
  const notice = page.getByTestId('gallery-bilateral-absent-bilateral-trade-supplier-concentration');
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('owner action 12');
  await expectNoAxeViolations(page);
});

const FRENCH_AUDIT_ROUTES = [
  { name: 'overview', hash: './#/overview?v=1&lang=fr', ready: 'as-of' },
  { name: 'agriculture', hash: './#/agriculture?v=1&lang=fr', ready: 'values-table' },
  { name: 'food-security', hash: './#/food-security?v=1&lang=fr', ready: 'values-table' },
  { name: 'trade', hash: './#/trade?v=1&lang=fr', ready: 'values-table' },
  { name: 'climate', hash: './#/climate?v=1&lang=fr', ready: 'values-table' },
  { name: 'compare', hash: './#/compare?v=1&lang=fr', ready: 'main' },
  { name: 'profile', hash: './#/profile/m49:854?v=1&lang=fr', ready: 'main' },
  { name: 'catalogue', hash: './#/catalogue?v=1&lang=fr', ready: 'catalogue-module' },
  { name: 'catalogue-examples', hash: './#/catalogue/examples?v=1&lang=fr', ready: 'gallery-module' },
  { name: 'build', hash: './#/build?v=1&lang=fr', ready: 'build-module' },
] as const;

test('[FS-06] every module in French passes axe with no untranslated English UI strings (P-SH-10, R-UX-07)', async ({
  page,
}) => {
  for (const route of FRENCH_AUDIT_ROUTES) {
    await page.goto(route.hash);
    if (route.ready === 'main') {
      await expect(page.locator('#main h1')).toBeVisible({ timeout: 20_000 });
    } else if (route.ready === 'gallery-module') {
      await expect(page.getByTestId('gallery-module')).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
    } else {
      await expect(page.getByTestId(route.ready)).toBeVisible({ timeout: 20_000 });
    }

    // Collect visible text excluding the intentionally bilingual EN disclaimer, code/CLI snippets,
    // and FAO's upstream English-only `datasets_E.json` DatasetName options in the domain dropdown.
    const frenchUiText = await page.evaluate(() => {
      const clone = document.body.cloneNode(true) as HTMLElement;
      clone.querySelectorAll('[data-testid="disclaimer-en"], code, pre, [data-testid="catalogue-filter-domain"] option').forEach((el) => el.remove());
      return clone.innerText ?? clone.textContent ?? '';
    });

    for (const pattern of FORBIDDEN_ENGLISH_UI_PHRASES) {
      expect(
        frenchUiText,
        `Untranslated English UI phrase ${pattern} found on French route ${route.name}`,
      ).not.toMatch(pattern);
    }

    await expectNoAxeViolations(page);
  }
});
