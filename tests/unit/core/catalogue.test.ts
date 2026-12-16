// Unit tests for the pure Data Catalogue filtering, domain inventory summaries, and EN/FR
// accent-insensitive universal search engine (M5-06; R-FAO-01, R-FAO-05, R-EXP-01, P-SH-09, P-CA-01).
import { describe, expect, it } from 'vitest';
import {
  buildSearchIndex,
  type CatalogueContext,
  type DerivedIndicator,
  type DomainInventory,
  domainSummaryCounts,
  filterCatalogueDomains,
  filterCatalogueSeries,
  type Geography,
  groupCatalogueSeries,
  normaliseSearchText,
  type ReleaseManifest,
  searchCatalogue,
  type Series,
  seriesShownInViews,
  seriesViewLinks,
  type SourceRelease,
} from '@/core';

const makeGeo = (geo_id: string, iso3: string | null, m49: string | null, en: string, fr: string, geo_type: Geography['geo_type'] = 'country'): Geography => ({
  geo_id,
  source_codes: [{ namespace: 'faostat_area', code: m49 ?? '1' }],
  iso3,
  m49,
  label: { en, fr },
  geo_type,
  valid_from: null,
  valid_to: null,
  parent_geo_ids: [],
  successor_geo_ids: [],
  boundary: null,
  mapping_status: geo_type === 'country' ? 'mapped' : 'not_mappable_aggregate',
});

const bfa = makeGeo('m49:854', 'BFA', '854', 'Burkina Faso', 'Burkina Faso');
const civ = makeGeo('m49:384', 'CIV', '384', "Côte d'Ivoire", 'Côte d’Ivoire');
const world = makeGeo('fao:5000', null, null, 'World', 'Monde', 'aggregate');

const srcQcl: SourceRelease = {
  source_release_id: 'faostat:QCL:2025-12-31',
  source_id: 'faostat',
  domain: 'QCL',
  publisher: 'FAO',
  edition: '2025-12-31',
  retrieval_utc: '2026-12-10T00:00:00Z',
  source_url: 'https://bulks-faostat.fao.org/',
  checksum: { algorithm: 'sha256', value: 'a'.repeat(64) },
  bytes: 1024,
  etag: null,
  licence_id: 'L-01',
  licence: 'CC BY 4.0',
  permission_status: 'cleared',
  citation: 'FAO. 2025. FAOSTAT.',
  methodology_url: 'https://www.fao.org/faostat/en/#data/QCL',
  release_id: 'fixture-0001',
};

const srcLc: SourceRelease = { ...srcQcl, source_release_id: 'faostat:LC:2026-07-17', domain: 'LC', licence_id: 'L-06' };
const srcFs: SourceRelease = { ...srcQcl, source_release_id: 'faostat:FS:2026-11-23', domain: 'FS' };
const srcJme: SourceRelease = {
  ...srcQcl,
  source_release_id: 'unicef_jme:NUTRITION:2026-01-01',
  source_id: 'unicef_jme',
  domain: 'NUTRITION',
  publisher: 'UNICEF/WHO/World Bank',
  licence_id: 'L-07',
};

const makeSeries = (overrides: Partial<Series> & { series_id: string }): Series => ({
  provenance_class: 'faostat',
  source_id: 'faostat',
  domain: 'QCL',
  themes: [{ id: 'agriculture.production', label: { en: 'Production', fr: 'Production' }, order: 1 }],
  item: { code: '15', label: { en: 'Wheat', fr: 'Blé' }, taxonomy: 'faostat_item' },
  element: { code: '5510', label: { en: 'Production', fr: 'Production' } },
  label: { en: 'Wheat production', fr: 'Production de blé' },
  definition: { en: 'Annual wheat harvest.', fr: 'Récolte annuelle de blé.' },
  unit: { code: 't', label: { en: 'tonnes', fr: 'tonnes' }, multiplier: 1 },
  denominator: null,
  dimensions: [],
  allowed_geo_types: ['country', 'aggregate'],
  period_frequency: 'annual',
  aggregation_rule: 'sum',
  map_eligible: true,
  rank_eligible: true,
  comparable_series_ids: [],
  uncertainty_type: null,
  display_precision: 0,
  citation: 'FAO. 2025. FAOSTAT.',
  licence_id: 'L-01',
  permission_status: 'cleared',
  derived_method_id: null,
  status: 'stable',
  ...overrides,
});

const wheatProd = makeSeries({ series_id: 'faostat.qcl.15.5510' });
const maizeProd = makeSeries({
  series_id: 'faostat.qcl.56.5510',
  item: { code: '56', label: { en: 'Maize (corn)', fr: 'Maïs' }, taxonomy: 'faostat_item' },
  label: { en: 'Maize production', fr: 'Production de maïs' },
});
const lcModis = makeSeries({
  series_id: 'faostat.lc.6974.5007',
  domain: 'LC',
  themes: [{ id: 'climate.land_and_irrigation', label: { en: 'Land and irrigation', fr: 'Terres et irrigation' }, order: 10 }],
  item: { code: '6974', label: { en: 'Tree-covered areas', fr: 'Surfaces couvertes d’arbres' }, taxonomy: 'faostat_item' },
  element: { code: '5007', label: { en: 'Area from MODIS', fr: 'Superficie MODIS' } },
  label: { en: 'Tree-covered area, MODIS (experimental)', fr: 'Surface couverte d’arbres, MODIS (expérimental)' },
  licence_id: 'L-06',
  rank_eligible: false,
  status: 'experimental',
  allowed_geo_types: ['country'],
});
const fies = makeSeries({
  series_id: 'faostat.fs.210401.6121',
  domain: 'FS',
  themes: [{ id: 'food_security.food_insecurity', label: { en: 'Food insecurity', fr: 'Insécurité alimentaire' }, order: 6 }],
  item: { code: '210401', label: { en: 'Severe food insecurity', fr: 'Insécurité alimentaire grave' }, taxonomy: 'faostat_item' },
  element: { code: '6121', label: { en: 'Value', fr: 'Valeur' } },
  label: { en: 'Prevalence of severe food insecurity', fr: 'Prévalence de l’insécurité alimentaire grave' },
  period_frequency: 'multi_year',
  uncertainty_type: 'confidence_interval',
});
const derivedShare = makeSeries({
  series_id: 'derived.share_of_world.qcl.56.5510',
  provenance_class: 'derived',
  derived_method_id: 'share_of_world',
  domain: 'QCL',
  item: { code: '56', label: { en: 'Maize (corn)', fr: 'Maïs' }, taxonomy: 'faostat_item' },
  label: { en: 'Share of world maize production', fr: 'Part de la production mondiale de maïs' },
});
const stunting = makeSeries({
  series_id: 'unicef_jme.nutrition.NT_ANT_HAZ_NE2_MOD.PCNT',
  provenance_class: 'supplementary',
  source_id: 'unicef_jme',
  domain: 'NUTRITION',
  themes: [{ id: 'food_security.malnutrition', label: { en: 'Child malnutrition', fr: 'Malnutrition infantile' }, order: 7 }],
  item: { code: 'NT_ANT_HAZ_NE2_MOD', label: { en: 'Stunting', fr: 'Retard de croissance' }, taxonomy: 'unicef' },
  label: { en: 'Stunting in children under 5', fr: 'Retard de croissance chez les enfants de moins de 5 ans' },
  licence_id: 'L-07',
});
const tradeOnly = makeSeries({
  series_id: 'faostat.tcl.257.5622',
  domain: 'TCL',
  themes: [{ id: 'trade.totals', label: { en: 'Trade totals', fr: 'Totaux commerciaux' }, order: 8 }],
  item: { code: '257', label: { en: 'Palm oil', fr: 'Huile de palme' }, taxonomy: 'faostat_item' },
  element: { code: '5622', label: { en: 'Import value', fr: 'Valeur des importations' } },
  label: { en: 'Palm oil import value', fr: 'Valeur des importations d’huile de palme' },
});

const rm = (priority: DomainInventory['domains'][number]['roadmap']['priority']) => ({
  priority,
  proposed: true as const,
  reasons: {
    demand: { en: 'd', fr: 'd' },
    coverage: { en: 'c', fr: 'c' },
    quality: { en: 'q', fr: 'q' },
    relevance: { en: 'r', fr: 'r' },
    licence: { en: 'l', fr: 'l' },
    size: { en: 's', fr: 's' },
  },
});

const domains: DomainInventory = {
  schema_family_version: '1.16.0',
  release_id: 'fixture-0001',
  synthetic: true,
  catalogue_date: '2026-12-10',
  catalogue_url: 'https://bulks-faostat.fao.org/production/datasets_E.json',
  catalogue_sha256: 'a'.repeat(64),
  roadmap_status: 'proposed',
  non_faostat_note: { en: 'Fisheries are not FAOSTAT.', fr: 'Les pêches ne sont pas FAOSTAT.' },
  counts: { total_live: 5, in_agrinexus: 3, at_source_not_integrated: 1, restricted_or_pending: 1 },
  domains: [
    {
      code: 'QCL',
      name: 'Production: Crops and livestock products',
      group: 'Production',
      topic: 'Crops',
      fao_date: '2025-12-31',
      official_url: 'https://www.fao.org/faostat/en/#data/QCL',
      bulk_url: 'https://bulks-faostat.fao.org/production/QCL.zip',
      file_size: '88 MB',
      file_rows: 1000,
      availability: 'in_agrinexus',
      reason: null,
      owner_actions: [],
      decisions: [],
      series_count: 3,
      themes: ['agriculture.production'],
      licence_ids: ['L-01'],
      experimental: false,
      roadmap: rm('integrated'),
    },
    {
      code: 'FS',
      name: 'Food Security: Suite of Food Security Indicators',
      group: 'Food Security',
      topic: 'PoU',
      fao_date: '2026-11-23',
      official_url: 'https://www.fao.org/faostat/en/#data/FS',
      bulk_url: 'https://bulks-faostat.fao.org/production/FS.zip',
      file_size: '5 MB',
      file_rows: 500,
      availability: 'in_agrinexus',
      reason: { en: 'FIES CI level open (action 9).', fr: 'Niveau IC FIES ouvert (action 9).' },
      owner_actions: [9],
      decisions: ['D-42'],
      series_count: 1,
      themes: ['food_security.food_insecurity'],
      licence_ids: ['L-01'],
      experimental: false,
      roadmap: rm('integrated'),
    },
    {
      code: 'LC',
      name: 'Land: Land Cover',
      group: 'Land',
      topic: 'MODIS',
      fao_date: '2026-07-17',
      official_url: 'https://www.fao.org/faostat/en/#data/LC',
      bulk_url: 'https://bulks-faostat.fao.org/production/LC.zip',
      file_size: '2 MB',
      file_rows: 200,
      availability: 'in_agrinexus',
      reason: { en: 'Experimental MODIS (action 1, D-118).', fr: 'MODIS expérimental (action 1, D-118).' },
      owner_actions: [1],
      decisions: ['D-118'],
      series_count: 1,
      themes: ['climate.land_and_irrigation'],
      licence_ids: ['L-06'],
      experimental: true,
      roadmap: rm('integrated'),
    },
    {
      code: 'PP',
      name: 'Prices: Producer Prices',
      group: 'Prices',
      topic: 'Prices',
      fao_date: '2025-12-31',
      official_url: 'https://www.fao.org/faostat/en/#data/PP',
      bulk_url: 'https://bulks-faostat.fao.org/production/PP.zip',
      file_size: '25 MB',
      file_rows: 800,
      availability: 'at_source_not_integrated',
      reason: null,
      owner_actions: [],
      decisions: [],
      series_count: 0,
      themes: [],
      licence_ids: [],
      experimental: false,
      roadmap: rm('high'),
    },
    {
      code: 'TM',
      name: 'Trade: Detailed trade matrix',
      group: 'Trade',
      topic: 'Bilateral',
      fao_date: '2025-12-23',
      official_url: 'https://www.fao.org/faostat/en/#data/TM',
      bulk_url: 'https://bulks-faostat.fao.org/production/TM.zip',
      file_size: '400 MB',
      file_rows: 99999,
      availability: 'restricted_or_pending',
      reason: { en: 'Local-only under owner action 12 (D-123).', fr: 'Local uniquement (action propriétaire 12, D-123).' },
      owner_actions: [12],
      decisions: ['D-123'],
      series_count: 0,
      themes: [],
      licence_ids: ['L-02'],
      experimental: false,
      roadmap: rm('deferred'),
    },
  ],
  supplementary_sources: [],
};

const derivedRec: DerivedIndicator = {
  method_id: 'share_of_world',
  method_version: '1.0.0',
  output_series_id: derivedShare.series_id,
  label: derivedShare.label,
  formula: '100 * area / world',
  inputs: [{ role: 'numerator', series_id: maizeProd.series_id, source_release_id: srcQcl.source_release_id }],
  unit_conversions: [],
  denominator: { en: 'World production', fr: 'Production mondiale' },
  validity_checks: ['world > 0'],
  assumptions: [],
  status: 'stable',
};

const coverage: ReleaseManifest['coverage'] = [
  { series_id: wheatProd.series_id, geographies: 140, periods: 60, observations: 8000, first_period: '1961', last_period: '2024' },
  { series_id: maizeProd.series_id, geographies: 50, periods: 60, observations: 3000, first_period: '1961', last_period: '2024' },
  { series_id: lcModis.series_id, geographies: 12, periods: 20, observations: 240, first_period: '2001', last_period: '2022' },
  { series_id: fies.series_id, geographies: 110, periods: 10, observations: 1100, first_period: '2014-2016', last_period: '2022-2024' },
  { series_id: derivedShare.series_id, geographies: 50, periods: 60, observations: 3000, first_period: '1961', last_period: '2018' },
  { series_id: stunting.series_id, geographies: 150, periods: 25, observations: 3500, first_period: '2000', last_period: '2024' },
  { series_id: tradeOnly.series_id, geographies: 120, periods: 40, observations: 4000, first_period: '1986', last_period: '2024' },
];

const ctx: CatalogueContext = {
  series: [wheatProd, maizeProd, lcModis, fies, derivedShare, stunting, tradeOnly],
  geographies: [bfa, civ, world],
  geoById: new Map([bfa, civ, world].map((g) => [g.geo_id, g])),
  sources: [srcQcl, srcLc, srcFs, srcJme],
  sourceById: new Map([srcQcl, srcLc, srcFs, srcJme].map((s) => [s.source_release_id, s])),
  domains,
  derivedBySeriesId: new Map([[derivedRec.output_series_id, derivedRec]]),
  coverageBySeriesId: new Map(coverage.map((c) => [c.series_id, c])),
};

describe('Data Catalogue filtering across all 9 R-EXP-01 facets (M5-06)', () => {
  it('filters by theme, item, geography, source, coverage, availability, licence, release, methodology, and query', () => {
    expect(filterCatalogueSeries(ctx, { theme: 'climate' }).map((s) => s.series_id)).toEqual([lcModis.series_id]);
    expect(filterCatalogueSeries(ctx, { item: 'ble' }).map((s) => s.series_id)).toEqual([wheatProd.series_id]);
    expect(filterCatalogueSeries(ctx, { geography: 'fao:5000' }).map((s) => s.series_id)).not.toContain(lcModis.series_id);
    expect(filterCatalogueSeries(ctx, { geography: 'm49:854' }).map((s) => s.series_id)).toContain(lcModis.series_id);
    expect(filterCatalogueSeries(ctx, { source: 'supplementary' }).map((s) => s.series_id)).toEqual([stunting.series_id]);
    expect(filterCatalogueSeries(ctx, { source: 'derived' }).map((s) => s.series_id)).toEqual([derivedShare.series_id]);
    expect(filterCatalogueSeries(ctx, { coverage: 'high' }).map((s) => s.series_id)).toEqual([
      wheatProd.series_id,
      fies.series_id,
      stunting.series_id,
      tradeOnly.series_id,
    ]);
    expect(filterCatalogueSeries(ctx, { coverage: 'medium' }).map((s) => s.series_id)).toEqual([
      maizeProd.series_id,
      derivedShare.series_id,
    ]);
    expect(filterCatalogueSeries(ctx, { coverage: 'low' }).map((s) => s.series_id)).toEqual([lcModis.series_id]);
    expect(filterCatalogueSeries(ctx, { coverage: 'recent' }).map((s) => s.series_id)).not.toContain(derivedShare.series_id);
    expect(filterCatalogueSeries(ctx, { availability: 'in_agrinexus' }).length).toBe(7);
    expect(filterCatalogueSeries(ctx, { availability: 'restricted_or_pending' }).length).toBe(0);
    expect(filterCatalogueSeries(ctx, { licence: 'L-06' }).map((s) => s.series_id)).toEqual([lcModis.series_id]);
    expect(filterCatalogueSeries(ctx, { release: srcLc.source_release_id }).map((s) => s.series_id)).toEqual([lcModis.series_id]);
    expect(filterCatalogueSeries(ctx, { methodology: 'experimental' }).map((s) => s.series_id)).toEqual([lcModis.series_id]);
    expect(filterCatalogueSeries(ctx, { methodology: 'multi_year' }).map((s) => s.series_id)).toEqual([fies.series_id]);
    expect(filterCatalogueSeries(ctx, { methodology: 'has_uncertainty' }).map((s) => s.series_id)).toEqual([fies.series_id]);
    expect(filterCatalogueSeries(ctx, { methodology: 'derived' }).map((s) => s.series_id)).toEqual([derivedShare.series_id]);
    expect(filterCatalogueSeries(ctx, { query: 'mais' }).map((s) => s.series_id)).toEqual([
      maizeProd.series_id,
      derivedShare.series_id,
    ]);
  });

  it('groups series by verified FAOSTAT domain or by theme and links to module views', () => {
    const byDom = groupCatalogueSeries(ctx.series, 'domain', domains);
    expect(byDom.map((g) => g.id)).toEqual(['FS', 'LC', 'NUTRITION', 'QCL', 'TCL']);
    const byTheme = groupCatalogueSeries(ctx.series, 'theme', domains);
    expect(byTheme[0]?.id).toBe('agriculture.production');
    expect(seriesViewLinks(lcModis).map((l) => l.module)).toEqual(['climate', 'compare', 'profile']);
    expect(seriesViewLinks(tradeOnly).map((l) => l.module)).toEqual(['trade', 'compare', 'profile']);
  });

  it('points a monthly series at its annual means for the map views, or at nothing', () => {
    const monthly = makeSeries({ series_id: 'faostat.cp.23013.6125', period_frequency: 'monthly', map_eligible: false });
    const annual = makeSeries({ series_id: 'derived.annual_mean_of_months.cp.23013.6125' });
    const byId = new Map([monthly, annual].map((s) => [s.series_id, s]));
    const mean: DerivedIndicator = {
      ...derivedRec,
      output_series_id: annual.series_id,
      method_id: 'annual_mean_of_months',
      inputs: [{ ...derivedRec.inputs[0], series_id: monthly.series_id }] as DerivedIndicator['inputs'],
    };
    expect(seriesShownInViews(annual, byId, [mean])).toBe(annual);
    expect(seriesShownInViews(monthly, byId, [mean])).toBe(annual);
    expect(seriesShownInViews(monthly, byId, [{ ...mean, method_id: 'share_of_world' }])).toBeNull();
    expect(seriesShownInViews(monthly, byId, [])).toBeNull();
  });

  it('reports exact domain counts and filters all three availability states with reasons', () => {
    expect(domainSummaryCounts(domains)).toEqual({
      totalLive: 5,
      inAgriNexus: 3,
      atSourceNotIntegrated: 1,
      restrictedOrPending: 1,
    });
    expect(filterCatalogueDomains(domains, { availability: 'in_agrinexus' }).map((d) => d.code)).toEqual(['QCL', 'FS', 'LC']);
    expect(filterCatalogueDomains(domains, { availability: 'at_source_not_integrated' }).map((d) => d.code)).toEqual(['PP']);
    const restricted = filterCatalogueDomains(domains, { availability: 'restricted_or_pending' });
    expect(restricted.map((d) => d.code)).toEqual(['TM']);
    expect(restricted[0]?.reason?.en).toContain('owner action 12');
  });
});

describe('Universal search index (M5-06; P-SH-09, R-UX-01)', () => {
  const index = buildSearchIndex({
    geographies: [bfa, civ, world],
    series: [wheatProd, maizeProd, lcModis, fies, tradeOnly],
    domains,
  });

  it('normalises accents and apostrophes and records a finite build time', () => {
    expect(normaliseSearchText('Côte d’Ivoire')).toBe("cote d'ivoire");
    expect(normaliseSearchText('Blé')).toBe('ble');
    expect(Number.isFinite(index.buildMs)).toBe(true);
    expect(index.buildMs).toBeGreaterThanOrEqual(0);
  });

  it('finds areas, indicators, commodities, and domains accent-insensitively in EN and FR', () => {
    const civHit = searchCatalogue(index, "cote d'ivoire", 'fr');
    expect(civHit[0]?.kind).toBe('area');
    expect(civHit[0]?.target).toEqual({ module: 'profile', geography: 'm49:384' });

    // ISO3 and M49 exact matches rank first.
    expect(searchCatalogue(index, 'bfa', 'en')[0]?.target).toEqual({ module: 'profile', geography: 'm49:854' });
    expect(searchCatalogue(index, '854', 'en')[0]?.target).toEqual({ module: 'profile', geography: 'm49:854' });

    // "ble" finds Wheat commodity (Agriculture) and Wheat production indicator (Catalogue).
    const bleHits = searchCatalogue(index, 'ble', 'fr');
    expect(bleHits.some((h) => h.kind === 'commodity' && h.target.module === 'agriculture')).toBe(true);
    expect(bleHits.some((h) => h.kind === 'indicator' && h.target.catalogueSeries === 'faostat.qcl.15.5510')).toBe(true);

    // Trade-only commodity routes to Trade.
    const palmHits = searchCatalogue(index, 'huile de palme', 'fr');
    expect(palmHits[0]?.kind).toBe('commodity');
    expect(palmHits[0]?.target.module).toBe('trade');

    // Domain code routes to Catalogue domains tab.
    const tmHits = searchCatalogue(index, 'tm', 'en');
    expect(tmHits[0]?.kind).toBe('domain');
    expect(tmHits[0]?.target).toEqual({ module: 'catalogue', catalogueDomain: 'TM' });
  });

  it('breaks ranking ties deterministically and returns empty array for blank or unmatched queries', () => {
    const gA = makeGeo('m49:001', 'AAA', '001', 'Alpha', 'Zeta');
    const gB = makeGeo('m49:002', 'BBB', '002', 'Beta', 'Alpha');
    const tieIndex = buildSearchIndex({ geographies: [gB, gA], series: [], domains: null });

    // Both match "al" (each has "Alpha" in one language); active-language alphabetical tie-breaking
    // puts m49:001 first in EN and m49:002 first in FR.
    expect(searchCatalogue(tieIndex, 'al', 'en').map((e) => e.id)).toEqual(['area:m49:001', 'area:m49:002']);
    expect(searchCatalogue(tieIndex, 'al', 'fr').map((e) => e.id)).toEqual(['area:m49:002', 'area:m49:001']);

    // Exact tie at same tier (both start with "test "): sorted alphabetically by active language.
    const t1 = makeGeo('m49:010', null, '010', 'Test B', 'Test A');
    const t2 = makeGeo('m49:011', null, '011', 'Test A', 'Test B');
    const exactTie = buildSearchIndex({ geographies: [t1, t2], series: [], domains: null });
    expect(searchCatalogue(exactTie, 'test', 'en').map((e) => e.id)).toEqual(['area:m49:011', 'area:m49:010']);
    expect(searchCatalogue(exactTie, 'test', 'fr').map((e) => e.id)).toEqual(['area:m49:010', 'area:m49:011']);

    // Empty and zero-hit queries.
    expect(searchCatalogue(index, '   ', 'en')).toEqual([]);
    expect(searchCatalogue(index, 'zzzz-no-such-item', 'en')).toEqual([]);
  });
});
