// Exhaustive hand-worked unit tests for the pure deterministic story engine, all five presets
// (R-STORY 1 to 5), and Story CSV provenance export (M5-05; R-STAT-01 to R-STAT-04, R-BRAND-06,
// R-DATA-10, R-EXP-02, R-EXP-03, D-111, D-112, D-117, D-123, D-126).
import { describe, expect, it } from 'vitest';
import {
  buildClimateProductionStory,
  buildDietAffordabilityMarketsStory,
  buildProductionTradeFoodSecurityStory,
  buildResourceUseProductionStory,
  buildTradeExposureStory,
  type Geography,
  latestNonForecastObservation,
  type Observation,
  type Period,
  type Series,
  type SourceRelease,
  STORY_CSV_COLUMNS,
  storyCsv,
  type StoryCatalogueContext,
  type StorySeriesSlot,
  type TradeObservation,
} from '@/core';

const makeGeo = (geo_id: string, en: string, fr: string, geo_type: Geography['geo_type'] = 'country'): Geography => ({
  geo_id,
  source_codes: [{ namespace: 'faostat_area', code: geo_id.split(':')[1] ?? '1' }],
  iso3: geo_type === 'country' ? geo_id.slice(-3).toUpperCase() : null,
  m49: geo_id.startsWith('m49:') ? geo_id.slice(4) : null,
  label: { en, fr },
  geo_type,
  valid_from: null,
  valid_to: null,
  parent_geo_ids: [],
  successor_geo_ids: [],
  boundary: null,
  mapping_status: geo_type === 'country' ? 'mapped' : 'not_mappable_aggregate',
});

const bfa = makeGeo('m49:854', 'Burkina Faso', 'Burkina Faso');
const civ = makeGeo('m49:384', "Côte d'Ivoire", 'Côte d’Ivoire');
const gha = makeGeo('m49:288', 'Ghana', 'Ghana');
const mli = makeGeo('m49:466', 'Mali', 'Mali');

const p2023: Period = {
  period_id: '2023',
  frequency: 'annual',
  window_years: 1,
  start: '2023-01-01',
  end: '2023-12-31',
  calendar: 'gregorian',
  reference_year_policy: 'calendar_year',
  season: null,
  label: { en: '2023', fr: '2023' },
};

const p2024: Period = {
  period_id: '2024',
  frequency: 'annual',
  window_years: 1,
  start: '2024-01-01',
  end: '2024-12-31',
  calendar: 'gregorian',
  reference_year_policy: 'calendar_year',
  season: null,
  label: { en: '2024', fr: '2024' },
};

const pMet2023: Period = {
  period_id: 'met-2023',
  frequency: 'annual',
  window_years: 1,
  start: '2022-12-01',
  end: '2023-11-30',
  calendar: 'meteorological_year',
  reference_year_policy: 'end_year',
  season: null,
  label: { en: '2023 (Dec–Nov)', fr: '2023 (déc.–nov.)' },
};

const pRoll2224: Period = {
  period_id: '2022-2024',
  frequency: 'multi_year',
  window_years: 3,
  start: '2022-01-01',
  end: '2024-12-31',
  calendar: 'gregorian',
  reference_year_policy: 'mid_year',
  season: null,
  label: { en: '2022–2024', fr: '2022–2024' },
};

const pRoll2325: Period = {
  period_id: '2023-2025',
  frequency: 'multi_year',
  window_years: 3,
  start: '2023-01-01',
  end: '2025-12-31',
  calendar: 'gregorian',
  reference_year_policy: 'mid_year',
  season: null,
  label: { en: '2023–2025', fr: '2023–2025' },
};

const src = (id: string, domain: string): SourceRelease => ({
  source_release_id: id,
  source_id: 'faostat',
  domain,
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
  methodology_url: null,
  release_id: 'fixture-0001',
});

const srcQcl = src('faostat:QCL:2025-12-31', 'QCL');
const srcTm = src('faostat:TM:2025-12-23', 'TM');
const srcFs = src('faostat:FS:2026-11-23', 'FS');

const makeSeries = (overrides: Partial<Series> & { series_id: string }): Series => ({
  provenance_class: 'faostat',
  source_id: 'faostat',
  domain: 'QCL',
  themes: [{ id: 'agriculture.production', label: { en: 'Production', fr: 'Production' }, order: 1 }],
  item: { code: '15', label: { en: 'Wheat', fr: 'Blé' }, taxonomy: 'faostat_item' },
  element: { code: '5510', label: { en: 'Production', fr: 'Production' } },
  label: { en: overrides.series_id, fr: overrides.series_id },
  definition: { en: 'Synthetic test definition', fr: 'Définition synthétique' },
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
  display_precision: 1,
  citation: 'FAO. 2025. FAOSTAT.',
  licence_id: 'L-01',
  permission_status: 'cleared',
  derived_method_id: null,
  status: 'stable',
  ...overrides,
});

const makeObs = (
  series_id: string,
  geo_id: string,
  period_id: string,
  numeric_value: number | null,
  extra: Partial<Observation> = {},
): Observation => ({
  series_id,
  geo_id,
  period_id,
  raw_value: numeric_value === null ? '' : String(numeric_value),
  numeric_value,
  status: numeric_value === null ? 'missing' : 'observed',
  qualifier: null,
  flags: ['A'],
  lower_bound: null,
  upper_bound: null,
  uncertainty: null,
  dimensions: {},
  source_release_id: srcQcl.source_release_id,
  source_row_ref: 'row:1',
  transformation_id: null,
  ...extra,
});

const makeTradeRow = (partner_geo_id: string, value: number | null, period_id = '2024'): TradeObservation => ({
  reporter_geo_id: bfa.geo_id,
  partner_geo_id,
  period_id,
  commodity_id: 'faostat_item:15',
  direction: 'import',
  measure: 'value',
  unit: { code: '1000 USD', label: { en: 'thousand US dollars', fr: 'milliers de dollars des États-Unis' }, multiplier: 1000 },
  raw_value: value === null ? '' : String(value),
  numeric_value: value,
  status: value === null ? 'missing' : 'observed',
  qualifier: null,
  flags: ['A'],
  source_release_id: srcTm.source_release_id,
  original_codes: { reporter_code: '233', partner_code: partner_geo_id, item_code: '15', element_code: '5622' },
  record_type: 'bilateral',
});

const slot = (
  series: Series | null,
  observation: Observation | null,
  period: Period | null,
  loadState: StorySeriesSlot['loadState'] = 'ready',
  source: SourceRelease | null = srcQcl,
): StorySeriesSlot => ({ series, loadState, observation, period, source });

const baseCtx = (extraGeos: Geography[] = []): StoryCatalogueContext => {
  const allGeos = [bfa, civ, gha, mli, ...extraGeos];
  return {
    releaseId: 'fixture-0001',
    geoById: new Map(allGeos.map((g) => [g.geo_id, g])),
    periodById: new Map([p2023, p2024, pMet2023, pRoll2224, pRoll2325].map((p) => [p.period_id, p])),
    seriesById: new Map(),
    sourceById: new Map([srcQcl, srcTm, srcFs].map((s) => [s.source_release_id, s])),
  };
};

describe('Preset 1: Production, trade, and food security (R-STORY 1)', () => {
  const prodS = makeSeries({ series_id: 'faostat.qcl.1717.5510', label: { en: 'Cereal production', fr: 'Production céréalière' } });
  const yieldS = makeSeries({
    series_id: 'faostat.qcl.1717.5412',
    element: { code: '5412', label: { en: 'Yield', fr: 'Rendement' } },
    unit: { code: 'kg/ha', label: { en: 'kg/ha', fr: 'kg/ha' }, multiplier: 1 },
  });
  const tclS = makeSeries({
    series_id: 'faostat.tcl.15.5622',
    domain: 'TCL',
    unit: { code: '1000 USD', label: { en: 'thousand US dollars', fr: 'milliers de dollars' }, multiplier: 1000 },
  });
  const fbsS = makeSeries({
    series_id: 'derived.import_dependency.fbs.2511',
    provenance_class: 'derived',
    derived_method_id: 'import_dependency',
    domain: 'FBS',
    unit: { code: '%', label: { en: 'percent', fr: 'pour cent' }, multiplier: 1 },
  });
  const pouS = makeSeries({
    series_id: 'faostat.fs.210041.6121',
    domain: 'FS',
    period_frequency: 'multi_year',
    unit: { code: '%', label: { en: 'percent', fr: 'pour cent' }, multiplier: 1 },
  });
  const fiesS = makeSeries({
    series_id: 'faostat.fs.210091.6121',
    domain: 'FS',
    period_frequency: 'multi_year',
    unit: { code: '%', label: { en: 'percent', fr: 'pour cent' }, multiplier: 1 },
  });

  it('handles tied top suppliers, explicit denominators, censored PoU, and differing multi-year periods', () => {
    // Hand-worked: official total = 1500, CIV = 600, GHA = 600 (exact tie!), identified sum = 1200.
    // Share of official total = 100 * 600 / 1500 = 40.0 %; share of observed partners = 100 * 600 / 1200 = 50.0 %; coverage = 80.0 %.
    const story = buildProductionTradeFoodSecurityStory({
      ctx: baseCtx(),
      geography: bfa,
      commodity: '15',
      commodityLabel: { en: 'Wheat', fr: 'Blé' },
      cerealProduction: slot(prodS, makeObs(prodS.series_id, bfa.geo_id, '2024', 5000), p2024),
      cerealYield: slot(yieldS, makeObs(yieldS.series_id, bfa.geo_id, '2024', 1250), p2024),
      importTotal: slot(tclS, makeObs(tclS.series_id, bfa.geo_id, '2024', 1500), p2024),
      fbsImportDependency: slot(fbsS, makeObs(fbsS.series_id, bfa.geo_id, '2024', 63.6), p2024),
      pou: slot(
        pouS,
        makeObs(pouS.series_id, bfa.geo_id, '2022-2024', null, {
          raw_value: '<2.5',
          status: 'censored',
          qualifier: { comparator: '<', bound: 2.5 },
          flags: ['E'],
        }),
        pRoll2224,
        'ready',
        srcFs,
      ),
      fies: slot(fiesS, makeObs(fiesS.series_id, bfa.geo_id, '2023-2025', 41.2, { flags: ['E'], status: 'estimated' }), pRoll2325, 'ready', srcFs),
      bilateral: {
        available: true,
        loadState: 'ready',
        rows: [makeTradeRow(civ.geo_id, 600), makeTradeRow(gha.geo_id, 600)],
        source: srcTm,
      },
    });

    const sup = story.statements.find((s) => s.id === 'main-suppliers');
    expect(sup?.templateKey).toBe('stories.statements.tiedTopSuppliers');
    expect(sup?.params.tiedCount).toBe(2);
    expect(sup?.params.partners?.map((p) => p.en)).toEqual(['Ghana', "Côte d'Ivoire"]);
    expect(sup?.params.coveragePct).toBeCloseTo(80, 6);
    const shareTotal = sup?.facts.find((f) => f.factId === 'top_supplier_share_total');
    const shareObs = sup?.facts.find((f) => f.factId === 'top_supplier_share_observed');
    expect(shareTotal?.seriesId).toBe('story.supplier_share_total.tm.15.5622');
    expect(shareTotal?.numericValue).toBeCloseTo(40, 6);
    expect(shareTotal?.denominator).toBe('reported_total');
    expect(shareObs?.seriesId).toBe('story.supplier_share_observed.tm.15.5622');
    expect(shareObs?.numericValue).toBeCloseTo(50, 6);
    expect(shareObs?.denominator).toBe('identified_partner_sum');

    // Censored PoU keeps raw <2.5 and numericValue === null.
    const pou = story.statements.find((s) => s.id === 'pou');
    expect(pou?.templateKey).toBe('stories.statements.seriesCensored');
    expect(pou?.facts[0]?.rawValue).toBe('<2.5');
    expect(pou?.facts[0]?.numericValue).toBeNull();
    expect(pou?.facts[0]?.periodId).toBe('2022-2024');

    // Differing PoU (2022-2024) and FIES (2023-2025) native periods emit an explicit notice.
    const diff = story.statements.find((s) => s.id === 'food-security-periods-differ');
    expect(diff?.templateKey).toBe('stories.statements.periodsDifferNotice');
    expect(diff?.params.periodId).toBe('2022-2024');
    expect(diff?.params.secondPeriodId).toBe('2023-2025');
  });

  it('preserves missing, held, and error load states and degrades cleanly when bilateral shards are absent (owner action 12)', () => {
    const story = buildProductionTradeFoodSecurityStory({
      ctx: baseCtx(),
      geography: bfa,
      commodity: '15',
      commodityLabel: { en: 'Wheat', fr: 'Blé' },
      cerealProduction: slot(prodS, null, null, 'ready'),
      cerealYield: slot(yieldS, null, null, 'held'),
      importTotal: slot(tclS, makeObs(tclS.series_id, bfa.geo_id, '2024', 1500), p2024),
      fbsImportDependency: slot(fbsS, makeObs(fbsS.series_id, bfa.geo_id, '2024', 63.6), p2024),
      pou: slot(pouS, null, null, 'error'),
      fies: slot(fiesS, makeObs(fiesS.series_id, bfa.geo_id, '2023-2025', 41.2), pRoll2325),
      bilateral: { available: false, loadState: 'ready', rows: [], source: null },
    });

    expect(story.statements.find((s) => s.id === 'cereal-production')?.facts[0]?.status).toBe('missing');
    expect(story.statements.find((s) => s.id === 'cereal-production')?.facts[0]?.numericValue).toBeNull();
    expect(story.statements.find((s) => s.id === 'cereal-yield')?.facts[0]?.status).toBe('not_loaded_held');
    expect(story.statements.find((s) => s.id === 'pou')?.facts[0]?.status).toBe('not_loaded_error');

    // Non-bilateral FBS dependency stays intact while bilateral step emits availability notice.
    expect(story.statements.find((s) => s.id === 'import-dependency')?.facts[0]?.numericValue).toBe(63.6);
    expect(story.statements.find((s) => s.id === 'main-suppliers')?.templateKey).toBe('stories.statements.bilateralUnavailable');
    expect(story.notes.some((n) => n.id === 'owner-12')).toBe(true);
  });
});

describe('Preset 5: Trade exposure and static hypothetical supplier loss (R-STORY 5, P-TR-12)', () => {
  const tclS = makeSeries({
    series_id: 'faostat.tcl.15.5622',
    domain: 'TCL',
    unit: { code: '1000 USD', label: { en: 'thousand US dollars', fr: 'milliers de dollars' }, multiplier: 1000 },
  });
  const fbsS = makeSeries({
    series_id: 'derived.import_dependency.fbs.2511',
    provenance_class: 'derived',
    derived_method_id: 'import_dependency',
    domain: 'FBS',
    unit: { code: '%', label: { en: 'percent', fr: 'pour cent' }, multiplier: 1 },
  });

  it('computes hand-worked static exposure, HHI (0-1), denominators, and labels hypothetical on statement and CSV', () => {
    // Hand-worked:
    // Official total T = 1000; partners: CIV = 600, GHA = 350 (identified sum = 950 -> coverage = 95.0% in [90, 100]).
    // HHI = (600/950)^2 + (350/950)^2 = (360000 + 122500) / 902500 = 482500 / 902500 = 0.53462603878...
    // Top-3 share of official total = 100 * 950 / 1000 = 95.0%.
    // Hypothetical 25% loss of CIV (600):
    //   amount = 600 * 25 / 100 = 150
    //   share of official total = 100 * 150 / 1000 = 15.0%
    //   share of observed identified partners = 100 * 150 / 950 = 15.78947368...%
    const story = buildTradeExposureStory({
      ctx: baseCtx(),
      geography: bfa,
      commodity: '15',
      commodityLabel: { en: 'Wheat', fr: 'Blé' },
      importTotal: slot(tclS, makeObs(tclS.series_id, bfa.geo_id, '2024', 1000), p2024),
      fbsImportDependency: slot(fbsS, makeObs(fbsS.series_id, bfa.geo_id, '2024', 52.5), p2024),
      bilateral: {
        available: true,
        loadState: 'ready',
        rows: [makeTradeRow(civ.geo_id, 600), makeTradeRow(gha.geo_id, 350)],
        source: srcTm,
      },
      reductionPct: 25,
    });

    const conc = story.statements.find((s) => s.id === 'concentration');
    expect(conc?.templateKey).toBe('stories.statements.tradeConcentration');
    expect(conc?.facts.find((f) => f.factId === 'hhi')?.numericValue).toBeCloseTo(482500 / 902500, 8);
    expect(conc?.facts.find((f) => f.factId === 'hhi')?.denominator).toBe('identified_partner_sum');
    expect(conc?.facts.find((f) => f.factId === 'top_three_share')?.numericValue).toBeCloseTo(95, 6);
    expect(conc?.facts.find((f) => f.factId === 'top_three_share')?.denominator).toBe('reported_total');

    const exp = story.statements.find((s) => s.id === 'hypothetical-exposure');
    expect(exp?.hypothetical).toBe(true);
    expect(exp?.facts.every((f) => f.hypothetical)).toBe(true);
    expect(exp?.facts.every((f) => f.seriesId.startsWith('story.'))).toBe(true);
    expect(exp?.facts.find((f) => f.factId === 'hypothetical_loss_amount')?.seriesId).toBe('story.exposure_amount.tm.15.5622');
    expect(exp?.facts.find((f) => f.factId === 'hypothetical_loss_amount')?.numericValue).toBeCloseTo(150, 8);
    expect(exp?.facts.find((f) => f.factId === 'hypothetical_share_official_total')?.seriesId).toBe('story.exposure_share_total.tm.15.5622');
    expect(exp?.facts.find((f) => f.factId === 'hypothetical_share_official_total')?.numericValue).toBeCloseTo(15, 8);
    expect(exp?.facts.find((f) => f.factId === 'hypothetical_share_official_total')?.denominator).toBe('reported_total');
    expect(exp?.facts.find((f) => f.factId === 'hypothetical_share_observed')?.seriesId).toBe('story.exposure_share_observed.tm.15.5622');
    expect(exp?.facts.find((f) => f.factId === 'hypothetical_share_observed')?.numericValue).toBeCloseTo((150 * 100) / 950, 8);
    expect(exp?.facts.find((f) => f.factId === 'hypothetical_share_observed')?.denominator).toBe('identified_partner_sum');

    // CSV marks hypothetical=true on exposure rows, uses `story.*` IDs, and marks false on observed rows.
    const csv = storyCsv('fixture-0001', story, 'en');
    const lines = csv.slice(1).trimEnd().split('\r\n');
    expect(lines[0]).toBe(STORY_CSV_COLUMNS.join(','));
    expect(csv).toContain(',hypothetical-exposure,hypothetical,true,hypothetical_loss_amount,derived,static_supplier_exposure,');
    expect(csv).toContain(',story.exposure_amount.tm.15.5622,');
    expect(csv).toContain(',reported-total,observation,false,reported_import_total,faostat,');
  });

  it('degrades cleanly without bilateral shards and never invents hypothetical exposure', () => {
    const story = buildTradeExposureStory({
      ctx: baseCtx(),
      geography: bfa,
      commodity: '15',
      commodityLabel: { en: 'Wheat', fr: 'Blé' },
      importTotal: slot(tclS, makeObs(tclS.series_id, bfa.geo_id, '2024', 1000), p2024),
      fbsImportDependency: slot(fbsS, makeObs(fbsS.series_id, bfa.geo_id, '2024', 52.5), p2024),
      bilateral: { available: false, loadState: 'ready', rows: [], source: null },
      reductionPct: 50,
    });
    expect(story.bilateralAvailable).toBe(false);
    expect(story.statements.find((s) => s.id === 'reported-total')?.facts[0]?.numericValue).toBe(1000);
    expect(story.statements.find((s) => s.id === 'fbs-dependency')?.facts[0]?.numericValue).toBe(52.5);
    expect(story.statements.find((s) => s.id === 'observed-suppliers')?.templateKey).toBe('stories.statements.bilateralUnavailable');
    expect(story.statements.find((s) => s.id === 'hypothetical-exposure')).toBeUndefined();
  });
});

describe('Preset 2: Climate and production (R-STORY 2, D-117, M5-03 scatter)', () => {
  const yieldS = makeSeries({
    series_id: 'faostat.qcl.56.5412',
    domain: 'QCL',
    item: { code: '56', label: { en: 'Maize', fr: 'Maïs' }, taxonomy: 'faostat_item' },
    element: { code: '5412', label: { en: 'Yield', fr: 'Rendement' } },
    unit: { code: 'kg/ha', label: { en: 'kg/ha', fr: 'kg/ha' }, multiplier: 1 },
  });
  const tempS = makeSeries({
    series_id: 'faostat.et.7020.7271',
    domain: 'ET',
    item: { code: '7020', label: { en: 'Meteorological year', fr: 'Année météorologique' }, taxonomy: 'faostat_item' },
    element: { code: '7271', label: { en: 'Temperature change', fr: 'Variation de température' } },
    unit: { code: '°C', label: { en: '°C', fr: '°C' }, multiplier: 1 },
    baseline: { id: 'nasa-1951-1980', period: '1951-1980', provider: 'NASA GISS' },
  });

  it('pairs calendar yield 2023 with met-2023 (D-117), computes hand-worked r=1 / rho=1 at n=10, and withholds at n=9', () => {
    const tenCountries = Array.from({ length: 10 }, (_, i) => makeGeo(`m49:${100 + i}`, `Country ${i}`, `Pays ${i}`));
    const ctx10 = baseCtx(tenCountries);
    // Exact monotonic linear relation: yield = 1000 + 200 * i, temp = 0.5 + 0.1 * i -> Pearson r = 1, Spearman rho = 1.
    const yObs10 = tenCountries.map((g, i) => makeObs(yieldS.series_id, g.geo_id, '2023', 1000 + 200 * i));
    const tObs10 = tenCountries.map((g, i) => makeObs(tempS.series_id, g.geo_id, 'met-2023', 0.5 + 0.1 * i));

    const story10 = buildClimateProductionStory({
      ctx: ctx10,
      geography: tenCountries[0] as Geography,
      yieldSeries: yieldS,
      yieldLoadState: 'ready',
      yieldObservations: yObs10,
      temperatureSeries: tempS,
      temperatureLoadState: 'ready',
      temperatureObservations: tObs10,
    });

    const paired = story10.statements.find((s) => s.id === 'climate-yield-paired');
    expect(paired?.params.periodId).toBe('2023');
    expect(paired?.params.secondPeriodId).toBe('met-2023');
    expect(paired?.params.commonYears).toBe(1);

    const corr = story10.statements.find((s) => s.id === 'climate-scatter-correlation');
    expect(corr?.params.n).toBe(10);
    expect(corr?.params.pearson).toBeCloseTo(1, 10);
    expect(corr?.params.spearman).toBeCloseTo(1, 10);
    expect(corr?.facts.every((f) => f.seriesId.startsWith('story.'))).toBe(true);
    expect(story10.notes.map((n) => n.id)).toEqual(expect.arrayContaining(['d117-pairing', 'ecological', 'selection', 'non-causal']));

    // With 9 countries, correlation is withheld (too_few_pairs).
    const story9 = buildClimateProductionStory({
      ctx: ctx10,
      geography: tenCountries[0] as Geography,
      yieldSeries: yieldS,
      yieldLoadState: 'ready',
      yieldObservations: yObs10.slice(0, 9),
      temperatureSeries: tempS,
      temperatureLoadState: 'ready',
      temperatureObservations: tObs10.slice(0, 9),
    });
    const withheld = story9.statements.find((s) => s.id === 'climate-scatter-withheld');
    expect(withheld?.params.n).toBe(9);
    expect(withheld?.params.withheldReason).toBe('too_few_pairs');
  });

  it('blocks a mismatched temperature baseline pair via compareSeries', () => {
    const tempAlt = makeSeries({
      ...tempS,
      series_id: 'faostat.et.7020.7272',
      baseline: { id: 'alt-1991-2020', period: '1991-2020', provider: 'Alt' },
    });
    const story = buildClimateProductionStory({
      ctx: baseCtx(),
      geography: bfa,
      yieldSeries: tempS,
      yieldLoadState: 'ready',
      yieldObservations: [makeObs(tempS.series_id, bfa.geo_id, 'met-2023', 1.2)],
      temperatureSeries: tempAlt,
      temperatureLoadState: 'ready',
      temperatureObservations: [makeObs(tempAlt.series_id, bfa.geo_id, 'met-2023', 0.8)],
    });
    expect(story.statements[0]?.templateKey).toBe('stories.statements.climateBlocked');
    expect(story.statements[0]?.params.blockReason).toBe('baseline_mismatch');
  });
});

describe('Preset 3: Diet affordability and markets (R-STORY 3)', () => {
  it('keeps food CPI, inflation, PPP healthy-diet cost, unaffordability, and dietary energy supply in their distinct units', () => {
    const cpiS = makeSeries({
      series_id: 'derived.annual_mean_of_months.cp.23013.6125',
      provenance_class: 'derived',
      derived_method_id: 'annual_mean_of_months',
      domain: 'CP',
      unit: { code: 'index', label: { en: 'index (2015=100)', fr: 'indice (2015=100)' }, multiplier: 1 },
    });
    const infS = makeSeries({ series_id: 'faostat.cp.23014.6121', domain: 'CP', unit: { code: '%', label: { en: 'percent', fr: 'pour cent' }, multiplier: 1 } });
    const costS = makeSeries({
      series_id: 'faostat.cahd.70040.6226',
      domain: 'CAHD',
      unit: { code: 'PPP $/person/day', label: { en: 'PPP int. $/person/day', fr: '$/personne/jour PPA' }, multiplier: 1 },
    });
    const unaffS = makeSeries({ series_id: 'faostat.cahd.7005.6121', domain: 'CAHD', unit: { code: '%', label: { en: 'percent', fr: 'pour cent' }, multiplier: 1 } });
    const desS = makeSeries({
      series_id: 'faostat.fs.22000.6128',
      domain: 'FS',
      period_frequency: 'multi_year',
      unit: { code: 'kcal/cap/d', label: { en: 'kcal/capita/day', fr: 'kcal/habitant/jour' }, multiplier: 1 },
    });

    const story = buildDietAffordabilityMarketsStory({
      ctx: baseCtx(),
      geography: bfa,
      foodCpi: slot(cpiS, makeObs(cpiS.series_id, bfa.geo_id, '2024', 142.3), p2024),
      foodInflation: slot(infS, makeObs(infS.series_id, bfa.geo_id, '2024', 6.4), p2024),
      healthyDietCost: slot(costS, makeObs(costS.series_id, bfa.geo_id, '2024', 3.92), p2024),
      dietUnaffordability: slot(unaffS, makeObs(unaffS.series_id, bfa.geo_id, '2024', 65.5), p2024),
      foodSupply: slot(desS, makeObs(desS.series_id, bfa.geo_id, '2023-2025', 2740), pRoll2325),
    });

    expect(story.statements.map((s) => s.facts[0]?.unit.code)).toEqual(['index', '%', 'PPP $/person/day', '%', 'kcal/cap/d']);
    expect(story.notes.some((n) => n.id === 'distinct-units')).toBe(true);
  });
});

describe('Preset 4: Resource use and production (R-STORY 4, D-111, D-112)', () => {
  const landS = makeSeries({ series_id: 'faostat.rl.6610.5110', domain: 'RL', unit: { code: '1000 ha', label: { en: 'thousand hectares', fr: 'milliers d’hectares' }, multiplier: 1000 } });
  const lcS = makeSeries({
    series_id: 'faostat.lc.6974.5007',
    domain: 'LC',
    status: 'experimental',
    rank_eligible: false,
    unit: { code: '1000 ha', label: { en: 'thousand hectares', fr: 'milliers d’hectares' }, multiplier: 1000 },
  });
  const irrS = makeSeries({ series_id: 'faostat.rl.6690.5110', domain: 'RL', unit: { code: '1000 ha', label: { en: 'thousand hectares', fr: 'milliers d’hectares' }, multiplier: 1000 } });
  const wsS = makeSeries({ series_id: 'faostat.sdgb.24027-_T.6121', domain: 'SDGB', unit: { code: '%', label: { en: 'percent', fr: 'pour cent' }, multiplier: 1 } });
  const yldS = makeSeries({ series_id: 'faostat.qcl.56.5412', domain: 'QCL', unit: { code: 'kg/ha', label: { en: 'kg/ha', fr: 'kg/ha' }, multiplier: 1 } });
  const fgS = makeSeries({
    series_id: 'faostat.gt.6996.723113.source-3050',
    domain: 'GT',
    emissions_scope: 'farm_gate',
    gwp_basis: 'AR5',
    unit: { code: 'kt', label: { en: 'kilotonnes', fr: 'kilotonnes' }, multiplier: 1000 },
  });
  const afS = makeSeries({
    series_id: 'faostat.gt.6518.723113.source-3050',
    domain: 'GT',
    emissions_scope: 'agrifood_systems',
    gwp_basis: 'AR5',
    unit: { code: 'kt', label: { en: 'kilotonnes', fr: 'kilotonnes' }, multiplier: 1000 },
  });

  it('excludes flag F forecasts (D-111), keeps farm-gate and agrifood scopes separate via compareSeries, and flags experimental MODIS', () => {
    const story = buildResourceUseProductionStory({
      ctx: baseCtx(),
      geography: bfa,
      land: slot(landS, makeObs(landS.series_id, bfa.geo_id, '2024', 12000), p2024),
      experimentalLandCover: slot(lcS, makeObs(lcS.series_id, bfa.geo_id, '2024', 5400), p2024),
      irrigation: slot(irrS, makeObs(irrS.series_id, bfa.geo_id, '2024', 55), p2024),
      waterStress: slot(wsS, makeObs(wsS.series_id, bfa.geo_id, '2024', 112.93), p2024),
      cropYield: slot(yldS, makeObs(yldS.series_id, bfa.geo_id, '2024', 1234), p2024),
      // Flag F forecast must be excluded, never treated as observed or zero!
      farmGateEmissions: slot(fgS, makeObs(fgS.series_id, bfa.geo_id, '2024', 99999, { flags: ['F'], status: 'estimated' }), p2024),
      agrifoodEmissions: slot(afS, makeObs(afS.series_id, bfa.geo_id, '2024', 25432.1, { flags: ['E'], status: 'estimated' }), p2024),
    });

    const fg = story.statements.find((s) => s.id === 'emissions-farm-gate');
    expect(fg?.templateKey).toBe('stories.statements.excludedForecast');
    expect(fg?.facts[0]?.status).toBe('excluded_forecast');
    expect(fg?.facts[0]?.numericValue).toBeNull();

    const af = story.statements.find((s) => s.id === 'emissions-agrifood');
    expect(af?.facts[0]?.numericValue).toBe(25432.1);

    const guard = story.statements.find((s) => s.id === 'emissions-scope-guard');
    expect(guard?.templateKey).toBe('stories.statements.climateBlocked');
    expect(guard?.params.blockReason).toBe('emissions_scope_mismatch');

    const lc = story.statements.find((s) => s.id === 'land-cover-experimental');
    expect(lc?.facts[0]?.experimental).toBe(true);
    expect(story.notes.some((n) => n.id === 'flag-f-d111')).toBe(true);
  });

  it('picks the newest non-F observation when a series carries a newer 2030 flag F forecast (M5-06 Step 0)', () => {
    const p2030: Period = {
      period_id: '2030',
      frequency: 'annual',
      window_years: 1,
      start: '2030-01-01',
      end: '2030-12-31',
      calendar: 'gregorian',
      reference_year_policy: 'calendar_year',
      season: null,
      label: { en: '2030', fr: '2030' },
    };
    const periods = new Map([p2023, p2024, p2030].map((p) => [p.period_id, p]));
    const obs2024 = makeObs('faostat.gt.5058.723113.source-3050', bfa.geo_id, '2024', 4321, {
      flags: ['E'],
      status: 'estimated',
      dimensions: { source: '3050' },
    });
    const obs2024Other = makeObs('faostat.gt.5058.723113.source-3050', bfa.geo_id, '2024', 9999, {
      flags: ['A'],
      dimensions: { source: '3051' },
    });
    const obs2030F = makeObs('faostat.gt.5058.723113.source-3050', bfa.geo_id, '2030', 5000, {
      flags: ['F'],
      status: 'estimated',
      dimensions: { source: '3050' },
    });

    const picked = latestNonForecastObservation([obs2030F, obs2024Other, obs2024], bfa.geo_id, periods, {
      source: '3050',
    });
    expect(picked?.period_id).toBe('2024');
    expect(picked?.numeric_value).toBe(4321);
    expect(picked?.flags).toEqual(['E']);

    const entS = makeSeries({
      series_id: 'faostat.gt.5058.723113.source-3050',
      domain: 'GT',
      dimensions: [{ name: 'source', values: ['3050'] }],
      emissions_scope: 'farm_gate',
      gwp_basis: 'AR5',
      unit: { code: 'kt', label: { en: 'kilotonnes', fr: 'kilotonnes' }, multiplier: 1000 },
    });
    const story = buildResourceUseProductionStory({
      ctx: baseCtx(),
      geography: bfa,
      land: slot(landS, makeObs(landS.series_id, bfa.geo_id, '2024', 12000), p2024),
      irrigation: slot(irrS, makeObs(irrS.series_id, bfa.geo_id, '2024', 55), p2024),
      waterStress: slot(wsS, makeObs(wsS.series_id, bfa.geo_id, '2024', 112.93), p2024),
      cropYield: slot(yldS, makeObs(yldS.series_id, bfa.geo_id, '2024', 1234), p2024),
      farmGateEmissions: slot(fgS, makeObs(fgS.series_id, bfa.geo_id, '2024', 12345.6, { flags: ['E'] }), p2024),
      agrifoodEmissions: slot(afS, makeObs(afS.series_id, bfa.geo_id, '2024', 25432.1, { flags: ['E'] }), p2024),
      entericEmissions: slot(entS, picked, p2024),
    });
    const ent = story.statements.find((s) => s.id === 'emissions-enteric');
    expect(ent?.templateKey).toBe('stories.statements.seriesValue');
    expect(ent?.facts[0]?.periodId).toBe('2024');
    expect(ent?.facts[0]?.numericValue).toBe(4321);
    expect(story.notes.some((n) => n.id === 'flag-f-d111')).toBe(true);
  });

  it('guards story CSV export against spreadsheet formula injection (R-EXP-03)', () => {
    const evilGeo = makeGeo('m49:999', '=HYPERLINK("http://evil")', '+CMD()');
    const story = buildResourceUseProductionStory({
      ctx: baseCtx([evilGeo]),
      geography: evilGeo,
      land: slot(landS, makeObs(landS.series_id, evilGeo.geo_id, '2024', 100), p2024),
      irrigation: slot(irrS, null, null, 'error'),
      waterStress: slot(wsS, null, null, 'held'),
      cropYield: slot(yldS, null, null, 'ready'),
      farmGateEmissions: slot(fgS, makeObs(fgS.series_id, evilGeo.geo_id, '2024', 50, { flags: ['E'] }), p2024),
      agrifoodEmissions: slot(afS, makeObs(afS.series_id, evilGeo.geo_id, '2024', 80, { flags: ['E'] }), p2024),
    });
    const csv = storyCsv('fixture-0001', story, 'en');
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(csv).toContain(',not_loaded_error,');
    expect(csv).toContain(',not_loaded_held,');
    expect(csv).toContain(',missing,');
  });
});
