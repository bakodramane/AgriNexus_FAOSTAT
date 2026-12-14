// Unit tests for cross-sectional scatter pairing, exclusion reporting, period alignment, climate
// comparability blocking, hand-worked correlation coefficients, and provenance CSV (M5-03; R-CMP-01 to
// R-CMP-03, R-STAT-03, R-DATA-10, R-EXP-02).
import { describe, expect, it } from 'vitest';
import {
  buildScatter,
  checkScatterPeriodPair,
  type Geography,
  MIN_PAIRS_FOR_CORRELATION,
  type Observation,
  type Period,
  SCATTER_CSV_COLUMNS,
  scatterCsv,
  type Series,
} from '@/core';

const periodAnnual = (year: string): Period => ({
  period_id: year,
  frequency: 'annual',
  window_years: 1,
  start: `${year}-01-01`,
  end: `${year}-12-31`,
  calendar: 'gregorian',
  reference_year_policy: 'calendar_year',
  season: null,
  label: { en: year, fr: year },
});

const periodRolling = (startYear: string, endYear: string): Period => ({
  period_id: `${startYear}-${endYear}`,
  frequency: 'multi_year',
  window_years: 3,
  start: `${startYear}-01-01`,
  end: `${endYear}-12-31`,
  calendar: 'gregorian',
  reference_year_policy: 'mid_year',
  season: null,
  label: { en: `${startYear}–${endYear}`, fr: `${startYear}–${endYear}` },
});

const periodMet = (year: string): Period => ({
  period_id: `met-${year}`,
  frequency: 'annual',
  window_years: 1,
  start: `${Number(year) - 1}-12-01`,
  end: `${year}-11-30`,
  calendar: 'meteorological_year',
  reference_year_policy: 'end_year',
  season: null,
  label: { en: `${year} (Dec–Nov)`, fr: `${year} (déc.–nov.)` },
});

const periodMonthly = (year: string, month: string): Period => ({
  period_id: `${year}-${month}`,
  frequency: 'monthly',
  window_years: null,
  start: `${year}-${month}-01`,
  end: `${year}-${month}-28`,
  calendar: 'gregorian',
  reference_year_policy: 'not_applicable',
  season: null,
  label: { en: `${year}-${month}`, fr: `${year}-${month}` },
});

function makeSeries(overrides: Partial<Series> & { series_id: string }): Series {
  return {
    provenance_class: 'faostat',
    source_id: 'faostat',
    domain: 'QCL',
    themes: [{ id: 'agriculture.crops', label: { en: 'Crops', fr: 'Cultures' }, order: 1 }],
    item: { code: '56', label: { en: 'Maize', fr: 'Maïs' }, taxonomy: 'faostat_item' },
    element: { code: '5510', label: { en: 'Production', fr: 'Production' } },
    label: { en: overrides.series_id, fr: overrides.series_id },
    definition: { en: 'Test series', fr: 'Série de test' },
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
    citation: 'FAOSTAT',
    licence_id: 'cc-by-4.0',
    permission_status: 'cleared',
    derived_method_id: null,
    status: 'stable',
    ...overrides,
  };
}

function makeGeo(
  geo_id: string,
  name: string,
  geo_type: Geography['geo_type'] = 'country',
  extra: Partial<Geography> = {},
): Geography {
  const m49 = geo_id.startsWith('m49:') ? geo_id.slice(4) : null;
  return {
    geo_id,
    source_codes: m49 ? [{ namespace: 'faostat_area', code: String(Number(m49)) }] : [{ namespace: 'faostat_area', code: '5000' }],
    iso3: m49 ? `C${m49.slice(-2)}` : null,
    m49,
    label: { en: name, fr: name },
    geo_type,
    valid_from: null,
    valid_to: null,
    parent_geo_ids: [],
    successor_geo_ids: [],
    boundary: null,
    mapping_status: 'mapped',
    ...extra,
  };
}

function makeObs(
  series_id: string,
  geo_id: string,
  period_id: string,
  numeric_value: number | null,
  extra: Partial<Observation> = {},
): Observation {
  const status = extra.status ?? (numeric_value === null ? 'missing' : 'observed');
  return {
    series_id,
    geo_id,
    period_id,
    raw_value: extra.raw_value !== undefined ? extra.raw_value : numeric_value === null ? null : String(numeric_value),
    numeric_value,
    status,
    qualifier: extra.qualifier ?? null,
    flags: extra.flags ?? ['A'],
    lower_bound: null,
    upper_bound: null,
    uncertainty: null,
    dimensions: extra.dimensions ?? {},
    source_release_id: extra.source_release_id ?? 'faostat:TEST:2026-01',
    source_row_ref: 'row:1',
    transformation_id: null,
  };
}

describe('buildScatter: hand-worked correlation, n=9 vs n=10, and every exclusion reason', () => {
  const xSeries = makeSeries({ series_id: 'faostat.sdgb.24027-_T.6121', domain: 'SDGB', unit: { code: '%', label: { en: '%', fr: '%' }, multiplier: 1 } });
  const ySeries = makeSeries({ series_id: 'faostat.rl.6690.5110', domain: 'RL', unit: { code: '1000 ha', label: { en: 'thousand ha', fr: 'milliers ha' }, multiplier: 1000 } });
  const p2023 = periodAnnual('2023');
  const p2022_2024 = periodRolling('2022', '2024');
  const periods = new Map<string, Period>([
    [p2023.period_id, p2023],
    [p2022_2024.period_id, p2022_2024],
  ]);

  // Hand-worked 10-point vector (never derived from the code under test):
  // x = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]      -> mean = 5.5, Sxx = 82.5
  // y = [2, 4, 4, 7, 9, 8, 11, 13, 14, 18]   -> mean = 9.0, Syy = 230, Sxy = 135
  //   Exact Pearson r = 135 / sqrt(82.5 * 230) = 135 / sqrt(18975) ≈ 0.9800379114957054
  // Ranks:
  //   Rx = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]    -> S_RxRx = 82.5
  //   Ry = [1, 2.5, 2.5, 4, 6, 5, 7, 8, 9, 10] -> S_RyRy = 82.0, S_RxRy = 81.0
  //   Exact Spearman rho = 81 / sqrt(82.5 * 82.0) = 81 / sqrt(6765) ≈ 0.9848069807026142
  const handX = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const handY = [2, 4, 4, 7, 9, 8, 11, 13, 14, 18];

  const geographies = new Map<string, Geography>();
  const xObs: Observation[] = [];
  const yObs: Observation[] = [];

  for (let i = 0; i < 10; i++) {
    const id = `m49:${String(101 + i)}`;
    geographies.set(id, makeGeo(id, `Country ${i + 1}`));
    xObs.push(makeObs(xSeries.series_id, id, '2023', handX[i] as number, { flags: ['E'] }));
    yObs.push(makeObs(ySeries.series_id, id, '2023', handY[i] as number, { flags: ['A'] }));
  }

  // Add one area for every required exclusion reason:
  geographies.set('fao:5000', makeGeo('fao:5000', 'World', 'aggregate'));
  xObs.push(makeObs(xSeries.series_id, 'fao:5000', '2023', 18));
  yObs.push(makeObs(ySeries.series_id, 'fao:5000', '2023', 300000));

  geographies.set('m49:530', makeGeo('m49:530', 'Netherlands Antilles (former)', 'historical', { valid_to: '2010-12-31' }));
  xObs.push(makeObs(xSeries.series_id, 'm49:530', '2023', 5));
  yObs.push(makeObs(ySeries.series_id, 'm49:530', '2023', 1));

  geographies.set('m49:630', makeGeo('m49:630', 'Territory Example', 'territory'));
  xObs.push(makeObs(xSeries.series_id, 'm49:630', '2023', 6));
  yObs.push(makeObs(ySeries.series_id, 'm49:630', '2023', 2));

  // Missing on X, missing on Y
  geographies.set('m49:201', makeGeo('m49:201', 'Missing X'));
  yObs.push(makeObs(ySeries.series_id, 'm49:201', '2023', 5));

  geographies.set('m49:202', makeGeo('m49:202', 'Missing Y'));
  xObs.push(makeObs(xSeries.series_id, 'm49:202', '2023', 5));

  // Censored on X and on Y (never converted to bound 2.5!)
  geographies.set('m49:203', makeGeo('m49:203', 'Censored X'));
  xObs.push(makeObs(xSeries.series_id, 'm49:203', '2023', null, { status: 'censored', raw_value: '<2.5', qualifier: { comparator: '<', bound: 2.5 } }));
  yObs.push(makeObs(ySeries.series_id, 'm49:203', '2023', 5));

  geographies.set('m49:204', makeGeo('m49:204', 'Censored Y'));
  xObs.push(makeObs(xSeries.series_id, 'm49:204', '2023', 5));
  yObs.push(makeObs(ySeries.series_id, 'm49:204', '2023', null, { status: 'censored', raw_value: '<0.5', qualifier: { comparator: '<', bound: 0.5 } }));

  // Suppressed / not numeric on X and on Y
  geographies.set('m49:205', makeGeo('m49:205', 'Suppressed X'));
  xObs.push(makeObs(xSeries.series_id, 'm49:205', '2023', null, { status: 'suppressed', raw_value: '' }));
  yObs.push(makeObs(ySeries.series_id, 'm49:205', '2023', 5));

  geographies.set('m49:206', makeGeo('m49:206', 'Not Applicable Y'));
  xObs.push(makeObs(xSeries.series_id, 'm49:206', '2023', 5));
  yObs.push(makeObs(ySeries.series_id, 'm49:206', '2023', null, { status: 'not_applicable', raw_value: '' }));

  // Period mismatch: country has X in 2023, but Y only in a 3-year rolling window overlapping 2023
  geographies.set('m49:207', makeGeo('m49:207', 'Period Mismatch'));
  xObs.push(makeObs(xSeries.series_id, 'm49:207', '2023', 7));
  yObs.push(makeObs(ySeries.series_id, 'm49:207', '2022-2024', 9));

  it('matches 10 countries, matches hand-worked Pearson and Spearman, and classifies every exclusion', () => {
    const res = buildScatter({
      xSeries,
      ySeries,
      xObservations: xObs,
      yObservations: yObs,
      geographies,
      periods,
    });
    expect(res.kind).toBe('ready');
    if (res.kind !== 'ready') return;

    expect(res.stats.n).toBe(MIN_PAIRS_FOR_CORRELATION);
    expect(res.stats.withheldReason).toBeNull();
    expect(res.stats.pearson).toBeCloseTo(135 / Math.sqrt(18975), 10);
    expect(res.stats.spearman).toBeCloseTo(81 / Math.sqrt(6765), 10);

    const byGeo = new Map(res.excluded.map((e) => [e.geo_id, e.reason]));
    expect(byGeo.get('fao:5000')).toBe('aggregate');
    expect(byGeo.get('m49:530')).toBe('historical_outside_validity');
    expect(byGeo.get('m49:630')).toBe('non_country');
    expect(byGeo.get('m49:201')).toBe('x_missing');
    expect(byGeo.get('m49:202')).toBe('y_missing');
    expect(byGeo.get('m49:203')).toBe('x_censored');
    expect(byGeo.get('m49:204')).toBe('y_censored');
    expect(byGeo.get('m49:205')).toBe('x_not_numeric');
    expect(byGeo.get('m49:206')).toBe('y_not_numeric');
    expect(byGeo.get('m49:207')).toBe('period_mismatch');
    expect(res.excluded).toHaveLength(10);
  });

  it('withholds both Pearson and Spearman at n = 9 and shows them at n = 10', () => {
    const res9 = buildScatter({
      xSeries,
      ySeries,
      xObservations: xObs.filter((o) => o.geo_id !== 'm49:110'),
      yObservations: yObs.filter((o) => o.geo_id !== 'm49:110'),
      geographies,
      periods,
    });
    expect(res9.kind).toBe('ready');
    if (res9.kind !== 'ready') return;
    expect(res9.stats.n).toBe(9);
    expect(res9.stats.pearson).toBeNull();
    expect(res9.stats.spearman).toBeNull();
    expect(res9.stats.withheldReason).toBe('too_few_pairs');
  });

  it('exports provenance CSV with summary row, included countries, excluded reasons, and formula guard', () => {
    const res = buildScatter({
      xSeries: { ...xSeries, status: 'experimental' },
      ySeries,
      xObservations: xObs,
      yObservations: yObs,
      geographies,
      periods,
    });
    expect(res.kind).toBe('ready');
    if (res.kind !== 'ready') return;
    expect(res.experimental).toEqual({ x: true, y: false });

    const csv = scatterCsv({
      releaseId: 'fixture-0001',
      xSeries: { ...xSeries, status: 'experimental' },
      ySeries,
      result: res,
      periods,
      lang: 'en',
      caveats: ['Ecological caveat.', 'Selection caveat.', 'Non-causal caveat.'],
    });
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.slice(1).trimEnd().split('\r\n');
    expect(lines[0]).toBe(SCATTER_CSV_COLUMNS.join(','));
    // 1 header + 1 summary + 10 included + 10 excluded = 22 lines
    expect(lines).toHaveLength(22);
    expect(lines[1]).toContain('summary,fixture-0001,strict,pearson_and_spearman,10,0.980038,0.984807,,10,');
    expect(lines[1]).toContain('Ecological caveat. Selection caveat. Non-causal caveat.');
    expect(lines.some((l) => l.startsWith('included,fixture-0001,strict,,,,,,,,m49:101,'))).toBe(true);
    expect(lines.some((l) => l.includes(',m49:203,') && l.includes(',x_censored,') && l.includes(',<2.5,,censored,'))).toBe(true);
    expect(lines.some((l) => l.includes(',fao:5000,World,aggregate,') && l.includes(',aggregate,'))).toBe(true);
  });

  it('marks coefficients as "withheld" in CSV when n < 10', () => {
    const res9 = buildScatter({
      xSeries,
      ySeries,
      xObservations: xObs.filter((o) => o.geo_id !== 'm49:110'),
      yObservations: yObs.filter((o) => o.geo_id !== 'm49:110'),
      geographies,
      periods,
    });
    if (res9.kind !== 'ready') throw new Error('expected ready');
    const csv = scatterCsv({
      releaseId: 'fixture-0001',
      xSeries,
      ySeries,
      result: res9,
      periods,
      lang: 'en',
      caveats: ['Note.'],
    });
    const summaryLine = csv.slice(1).split('\r\n')[1] as string;
    expect(summaryLine).toContain('summary,fixture-0001,strict,pearson_and_spearman,9,withheld,withheld,too_few_pairs,');
  });
});

describe('buildScatter: period rejection (R-CMP-02), D-117 opt-in, and climate blocking (R-STAT-03)', () => {
  const yieldSeries = makeSeries({
    series_id: 'faostat.qcl.56.5412',
    domain: 'QCL',
    item: { code: '56', label: { en: 'Maize', fr: 'Maïs' }, taxonomy: 'faostat_item' },
    element: { code: '5412', label: { en: 'Yield', fr: 'Rendement' } },
  });
  const prodSeries = makeSeries({ series_id: 'faostat.qcl.56.5510', domain: 'QCL' });
  const pouSeries = makeSeries({
    series_id: 'faostat.fs.210041.6121',
    domain: 'FS',
    item: { code: '210041', label: { en: 'PoU', fr: 'PoU' }, taxonomy: 'faostat_item' },
    element: { code: '6121', label: { en: 'Value', fr: 'Valeur' } },
  });
  const tempSeries = makeSeries({
    series_id: 'faostat.et.7020.7271',
    domain: 'ET',
    item: { code: '7020', label: { en: 'Temperature change', fr: 'Changement de température' }, taxonomy: 'faostat_item' },
    element: { code: '7271', label: { en: 'Temperature change', fr: 'Changement de température' } },
    unit: { code: '°C', label: { en: '°C', fr: '°C' }, multiplier: 1 },
    baseline: { id: 'nasa_gistemp_1951_1980', period: '1951–1980', provider: 'NASA GISS GISTEMP' },
  });
  const altTempSeries = makeSeries({
    ...tempSeries,
    series_id: 'faostat.et.7020.7271.alt',
    baseline: { id: 'wmo_1981_2010', period: '1981–2010', provider: 'WMO' },
  });
  const farmGateAr5 = makeSeries({
    series_id: 'faostat.gt.6996.723113.source-3050',
    domain: 'GT',
    unit: { code: 'kt', label: { en: 'kt CO2eq', fr: 'kt CO2eq' }, multiplier: 1 },
    emissions_scope: 'farm_gate',
    gwp_basis: 'AR5',
    dimensions: [{ name: 'source', values: ['3050'] }],
  });
  const agrifoodAr5 = makeSeries({
    ...farmGateAr5,
    series_id: 'faostat.gt.6518.723113.source-3050',
    emissions_scope: 'agrifood_systems',
  });
  const farmGateAr6 = makeSeries({
    ...farmGateAr5,
    series_id: 'faostat.gt.6996.723113.source-3050.ar6',
    gwp_basis: 'AR6',
  });

  const p2023 = periodAnnual('2023');
  const pRoll = periodRolling('2022', '2024');
  const pMet = periodMet('2023');
  const pMonth = periodMonthly('2023', '06');
  const periods = new Map<string, Period>([
    [p2023.period_id, p2023],
    [pRoll.period_id, pRoll],
    [pMet.period_id, pMet],
    [pMonth.period_id, pMonth],
  ]);
  const geos = new Map<string, Geography>([['m49:854', makeGeo('m49:854', 'Burkina Faso')]]);

  it('rejects annual against 3-year rolling average', () => {
    expect(checkScatterPeriodPair(p2023, pRoll, prodSeries, pouSeries, 'strict')).toBe('annual_vs_rolling');
    const res = buildScatter({
      xSeries: prodSeries,
      ySeries: pouSeries,
      xObservations: [makeObs(prodSeries.series_id, 'm49:854', '2023', 100)],
      yObservations: [makeObs(pouSeries.series_id, 'm49:854', '2022-2024', 18)],
      geographies: geos,
      periods,
    });
    expect(res).toEqual({
      kind: 'period_rejected',
      reason: 'annual_vs_rolling',
      canOptInYieldTemperature: false,
    });
  });

  it('rejects calendar year against meteorological year by default, offering D-117 opt-in only for yield × temperature', () => {
    expect(checkScatterPeriodPair(p2023, pMet, yieldSeries, tempSeries, 'strict')).toBe('calendar_vs_meteorological');
    expect(checkScatterPeriodPair(p2023, pMet, yieldSeries, tempSeries, 'yield_temperature')).toBeNull();
    expect(checkScatterPeriodPair(p2023, pMet, prodSeries, tempSeries, 'yield_temperature')).toBe('alignment_not_eligible');
    expect(checkScatterPeriodPair(p2023, pMonth, prodSeries, prodSeries, 'strict')).toBe('incompatible_frequency');

    const strictYieldTemp = buildScatter({
      xSeries: yieldSeries,
      ySeries: tempSeries,
      xObservations: [makeObs(yieldSeries.series_id, 'm49:854', '2023', 1500)],
      yObservations: [makeObs(tempSeries.series_id, 'm49:854', 'met-2023', 1.4)],
      geographies: geos,
      periods,
    });
    expect(strictYieldTemp).toEqual({
      kind: 'period_rejected',
      reason: 'calendar_vs_meteorological',
      canOptInYieldTemperature: true,
    });

    const strictProdTemp = buildScatter({
      xSeries: prodSeries,
      ySeries: tempSeries,
      xObservations: [makeObs(prodSeries.series_id, 'm49:854', '2023', 1000)],
      yObservations: [makeObs(tempSeries.series_id, 'm49:854', 'met-2023', 1.4)],
      geographies: geos,
      periods,
    });
    expect(strictProdTemp).toEqual({
      kind: 'period_rejected',
      reason: 'calendar_vs_meteorological',
      canOptInYieldTemperature: false,
    });

    // Opting in with D-117 pairs yield 2023 with met-2023 (and keeps native periods intact).
    const optedIn = buildScatter({
      xSeries: yieldSeries,
      ySeries: tempSeries,
      xObservations: [makeObs(yieldSeries.series_id, 'm49:854', '2023', 1500)],
      yObservations: [makeObs(tempSeries.series_id, 'm49:854', 'met-2023', 1.4)],
      geographies: geos,
      periods,
      alignment: 'yield_temperature',
    });
    expect(optedIn.kind).toBe('ready');
    if (optedIn.kind !== 'ready') return;
    expect(optedIn.alignment).toBe('yield_temperature');
    expect(optedIn.period.id).toBe('2023');
    expect(optedIn.period.xPeriod.period_id).toBe('2023');
    expect(optedIn.period.yPeriod.period_id).toBe('met-2023');
    expect(optedIn.points).toHaveLength(1);
    expect(optedIn.stats.withheldReason).toBe('too_few_pairs');
  });

  it('blocks incompatible climate pairs (baseline, emissions scope, GWP basis) before pairing', () => {
    const baseMismatch = buildScatter({
      xSeries: tempSeries,
      ySeries: altTempSeries,
      xObservations: [],
      yObservations: [],
      geographies: geos,
      periods,
    });
    expect(baseMismatch).toEqual({ kind: 'blocked', reason: 'baseline_mismatch' });

    const scopeMismatch = buildScatter({
      xSeries: farmGateAr5,
      ySeries: agrifoodAr5,
      xObservations: [],
      yObservations: [],
      geographies: geos,
      periods,
    });
    expect(scopeMismatch).toEqual({ kind: 'blocked', reason: 'emissions_scope_mismatch' });

    const gwpMismatch = buildScatter({
      xSeries: farmGateAr5,
      ySeries: farmGateAr6,
      xObservations: [],
      yObservations: [],
      geographies: geos,
      periods,
    });
    expect(gwpMismatch).toEqual({ kind: 'blocked', reason: 'gwp_basis_mismatch' });
  });
});
