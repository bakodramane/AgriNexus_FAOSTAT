// Attribution and disclaimers per dataset (M6-03, R-BRAND-02, R-DATA-04): for one series of every domain
// in the release, in EN and FR, the catalogue detail shows its citation and licence, and the metadata
// download carries the citation, each source used with its licence, and the bilingual disclaimer. The
// exported map image carries the disclaimer and the boundary credit.
// Set AGRINEXUS_E2E_RELEASE to run the same checks against a locally built real release.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, REAL_RELEASE_DIR, releaseFile, serveRealRelease, test } from './data';
import { openDownloads } from './shell';

interface Series {
  series_id: string;
  domain: string | null;
  source_id: string | null;
  citation: string;
  licence_id: string;
  map_eligible: boolean;
}

interface Metadata {
  series: { series_id: string; citation: string; licence_id: string };
  sources: { licence: string; citation: string }[];
  boundaries: { attribution: { en: string; fr: string } } | null;
  disclaimer: { en: string; fr: string };
}

/** Every domain a release may carry. 'derived' stands for the series AgriNexus calculates itself. */
const DOMAINS = [
  ...['CAHD', 'CP', 'ET', 'FBS', 'FS', 'GT', 'LC', 'NUTRITION', 'OA', 'QCL', 'RFN', 'RL', 'RP', 'SDGB', 'TCL', 'WCAD'],
  'derived',
];
const MODULES = ['agriculture', 'food-security', 'climate', 'trade'];

const domainOf = (s: Series) => (s.source_id ? (s.domain ?? 'none') : 'derived');

function allSeries(): Series[] {
  const path = REAL_RELEASE_DIR ? join(REAL_RELEASE_DIR, 'catalogue/series.json') : releaseFile('fixture-0001/catalogue/series.json');
  const doc = JSON.parse(readFileSync(path, 'utf8')) as Series[] | { series: Series[] };
  return Array.isArray(doc) ? doc : doc.series;
}

test.beforeEach(async ({ page }) => {
  if (REAL_RELEASE_DIR) await serveRealRelease(page);
});

test('the domains checked here are every domain in the release', () => {
  expect([...new Set(allSeries().map(domainOf))].filter((d) => !DOMAINS.includes(d))).toEqual([]);
});

for (const domain of DOMAINS) {
  for (const lang of ['en', 'fr']) {
    test(`${domain} (${lang}): citation, licence, and disclaimer in the catalogue and the metadata download`, async ({ page }) => {
      const releaseSeries = allSeries();
      const inDomain = releaseSeries.filter((s) => domainOf(s) === domain);
      const series = inDomain.find((s) => s.map_eligible) ?? inDomain[0];
      test.skip(!series, `no ${domain} series in this release`);
      if (!series) return;

      await page.goto(`./#/catalogue/${series.series_id}?v=1&lang=${lang}`);
      const detail = page.getByTestId('catalogue-series-detail');
      await expect(detail).toContainText(series.citation);
      await expect(detail).toContainText(series.licence_id);
      await expect(page.getByTestId('disclaimer-en')).toBeVisible();
      await expect(page.getByTestId('disclaimer-fr')).toBeVisible();

      // A series no map shows (monthly consumer prices) is downloaded through the series derived from it,
      // whose citation quotes this one in full.
      const shown = series.map_eligible ? series : releaseSeries.find((s) => s.map_eligible && s.citation.includes(series.citation));
      expect(shown, 'a mapped series that carries this citation').toBeTruthy();
      if (!shown) return;
      if (shown !== series) await page.goto(`./#/catalogue/${shown.series_id}?v=1&lang=${lang}`);
      await expect(detail).toContainText(shown.citation);

      const links = await Promise.all(MODULES.map(async (m) => ((await detail.getByTestId(`detail-open-${m}`).count()) ? m : null)));
      const module = links.find((m) => m !== null);
      expect(module, 'a module view that downloads metadata').toBeTruthy();
      await detail.getByTestId(`detail-open-${module}`).click();
      await openDownloads(page);
      const button = page.getByTestId('download-metadata');
      await expect(button).toBeEnabled({ timeout: 20_000 });
      const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
      const meta = JSON.parse(readFileSync(await file.path(), 'utf8')) as Metadata;

      expect(meta.series.series_id).toBe(shown.series_id);
      expect(meta.series.citation).toBe(shown.citation);
      expect(meta.series.citation).toContain(series.citation);
      expect(meta.series.licence_id).toBe(shown.licence_id);
      expect(meta.sources.length).toBeGreaterThan(0);
      for (const source of meta.sources) {
        expect(source.citation).toBeTruthy();
        expect(source.licence).toBeTruthy();
      }
      expect(meta.disclaimer.en).toContain('not endorsed');
      expect(meta.disclaimer.fr).toContain('pas approuvé');
      if (meta.boundaries) {
        expect(meta.boundaries.attribution.en).toBeTruthy();
        expect(meta.boundaries.attribution.fr).toBeTruthy();
      }

      // The exported map image says so too, in the interface language, and credits the boundaries.
      await openDownloads(page);
      const [image] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-map-svg').click()]);
      const caption = readFileSync(await image.path(), 'utf8')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ');
      expect(caption).toContain(lang === 'en' ? 'not an official product' : 'pas un produit officiel');
      // The caption wraps over several lines, so compare the credit's words with spaces collapsed.
      expect(meta.boundaries, 'the map view records its boundaries').toBeTruthy();
      expect(caption.replace(/\s+/g, '')).toContain(meta.boundaries?.attribution[lang as 'en' | 'fr'].replace(/\s+/g, '') ?? '');
    });
  }
}
