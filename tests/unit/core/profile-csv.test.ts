// Unit tests for full country profile CSV export with provenance, load states, periods_differ,
// and formula-injection guard (M5-04; R-EXP-02, R-EXP-03, P-PR-02).
import { describe, expect, it } from 'vitest';
import {
  type Geography,
  type Observation,
  type Period,
  PROFILE_CSV_COLUMNS,
  profileCsv,
  type Series,
  type SourceRelease,
} from '@/core';

const makeSeries = (overrides: Partial<Series> & { series_id: string }): Series => ({
  provenance_class: 'faostat',
  source_id: 'faostat',
  domain: 'QCL',
  themes: [{ id: 'agriculture.production', label: { en: 'Production', fr: 'Production' }, order: 1 }],
  item: { code: '56', label: { en: 'Maize', fr: 'Maïs' }, taxonomy: 'faostat_item' },
  element: { code: '5510', label: { en: 'Production', fr: 'Production' } },
  label: { en: overrides.series_id, fr: overrides.series_id },
  definition: { en: 'Synthetic test series', fr: 'Série de test synthétique' },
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
  citation: 'FAOSTAT synthetic citation',
  licence_id: 'L-14',
  permission_status: 'cleared',
  derived_method_id: null,
  status: 'stable',
  ...overrides,
});

const bfa: Geography = {
  geo_id: 'm49:854',
  source_codes: [{ namespace: 'faostat_area', code: '233' }],
  iso3: 'BFA',
  m49: '854',
  label: { en: 'Burkina Faso', fr: 'Burkina Faso' },
  geo_type: 'country',
  valid_from: null,
  valid_to: null,
  parent_geo_ids: [],
  successor_geo_ids: [],
  boundary: null,
  mapping_status: 'mapped',
};

const world: Geography = {
  geo_id: 'fao:5000',
  source_codes: [{ namespace: 'faostat_area', code: '5000' }],
  iso3: null,
  m49: '001',
  label: { en: 'World', fr: 'Monde' },
  geo_type: 'aggregate',
  valid_from: null,
  valid_to: null,
  parent_geo_ids: [],
  successor_geo_ids: [],
  boundary: null,
  mapping_status: 'not_mappable_aggregate',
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

const pRoll: Period = {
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

const src: SourceRelease = {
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
  licence_id: 'L-14',
  licence: 'Apache-2.0',
  permission_status: 'cleared',
  citation: 'FAOSTAT',
  methodology_url: null,
  release_id: 'fixture-0001',
};

const makeObs = (series_id: string, geo_id: string, period_id: string, extra: Partial<Observation> = {}): Observation => ({
  series_id,
  geo_id,
  period_id,
  raw_value: '1100.0',
  numeric_value: 1100,
  status: 'estimated',
  qualifier: null,
  flags: ['E'],
  lower_bound: null,
  upper_bound: null,
  uncertainty: null,
  dimensions: {},
  source_release_id: src.source_release_id,
  source_row_ref: 'row:1',
  transformation_id: null,
  ...extra,
});

describe('profileCsv (M5-04; R-EXP-02, R-EXP-03, P-PR-02)', () => {
  it('exports multi-theme sections, climate metadata, censored/missing statuses, bounds, and regional periods_differ', () => {
    const pou = makeSeries({
      series_id: 'faostat.fs.210041.6121',
      domain: 'FS',
      unit: { code: '%', label: { en: '%', fr: '%' }, multiplier: 1 },
      uncertainty_type: 'confidence_interval',
    });
    const emissions = makeSeries({
      series_id: 'faostat.gt.6996.723113.source-3050',
      domain: 'GT',
      unit: { code: 'kt', label: { en: 'kilotonnes', fr: 'kilotonnes' }, multiplier: 1 },
      emissions_scope: 'farm_gate',
      gwp_basis: 'AR5',
      dimensions: [{ name: 'source', values: ['3050'] }],
    });
    const modis = makeSeries({
      series_id: 'faostat.lc.6974.5007',
      domain: 'LC',
      status: 'experimental',
      rank_eligible: false,
    });

    const csv = profileCsv({
      releaseId: 'fixture-0001',
      lang: 'en',
      rows: [
        {
          section: 'foodSecurity',
          role: 'subject',
          loadState: 'ready',
          series: pou,
          geography: bfa,
          observation: makeObs(pou.series_id, bfa.geo_id, '2023-2025', {
            raw_value: '<2.5',
            numeric_value: null,
            status: 'censored',
            qualifier: { comparator: '<', bound: 2.5 },
            bound_qualifiers: { lower: { comparator: '<', bound: 0.5 }, upper: null },
            upper_bound: 4.1,
            uncertainty: { type: 'confidence_interval', level: null },
          }),
          period: pRoll,
          source: src,
        },
        {
          section: 'climate',
          role: 'subject',
          loadState: 'ready',
          series: emissions,
          geography: bfa,
          observation: makeObs(emissions.series_id, bfa.geo_id, '2024', {
            raw_value: '12345.6',
            numeric_value: 12345.6,
            dimensions: { source: '3050' },
          }),
          period: p2024,
          source: src,
        },
        {
          section: 'climate',
          role: 'subject',
          loadState: 'ready',
          series: modis,
          geography: bfa,
          observation: null,
          period: null,
          source: null,
        },
        {
          section: 'regional_comparison',
          role: 'regional_aggregate',
          loadState: 'ready',
          periodsDiffer: false,
          series: emissions,
          geography: world,
          observation: makeObs(emissions.series_id, world.geo_id, '2024', {
            raw_value: '7500000',
            numeric_value: 7500000,
            dimensions: { source: '3050' },
          }),
          period: p2024,
          source: src,
        },
        {
          section: 'regional_comparison',
          role: 'regional_aggregate',
          loadState: 'ready',
          periodsDiffer: true,
          series: pou,
          geography: world,
          observation: makeObs(pou.series_id, world.geo_id, '2023-2025', {
            raw_value: '8.1',
            numeric_value: 8.1,
          }),
          period: pRoll,
          source: src,
        },
      ],
    });

    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.slice(1).trimEnd().split('\r\n');
    expect(lines[0]).toBe(PROFILE_CSV_COLUMNS.join(','));
    expect(lines).toHaveLength(6);

    // Censored row keeps <2.5, empty numeric_value, bound qualifier <0.5, and uncertainty_type.
    expect(lines[1]).toContain('fixture-0001,foodSecurity,subject,,faostat.fs.210041.6121,');
    expect(lines[1]).toContain(',2023-2025,2023-01-01,2025-12-31,multi_year,<2.5,,censored,<,2.5,E,<0.5,4.1,confidence_interval,');
    expect(lines[1]).toContain(',2025-12-31,FAOSTAT synthetic citation,L-14,');

    // Climate emissions keeps dimensions, scope, and AR5.
    expect(lines[2]).toContain(',source=3050,');
    expect(lines[2]).toContain(',farm_gate,AR5,stable');

    // Ready + null observation keeps status=missing, empty numeric_value (never 0), and experimental status.
    expect(lines[3]).toContain('fixture-0001,climate,subject,,faostat.lc.6974.5007,');
    expect(lines[3]).toContain(',,,,,,missing,');
    expect(lines[3]).toMatch(/,experimental$/);

    // Regional aggregate rows carry periods_differ (false when matching, true when different).
    expect(lines[4]).toContain('fixture-0001,regional_comparison,regional_aggregate,false,faostat.gt.6996.723113.source-3050,');
    expect(lines[4]).toContain(',fao:5000,World,aggregate,');
    expect(lines[5]).toContain('fixture-0001,regional_comparison,regional_aggregate,true,faostat.fs.210041.6121,');
  });

  it('distinguishes ready-missing from not_loaded_held and not_loaded_error (never writing missing for unloaded rows)', () => {
    const s = makeSeries({ series_id: 'faostat.qcl.56.5510' });
    const csv = profileCsv({
      releaseId: 'fixture-0001',
      lang: 'en',
      rows: [
        { section: 'crops', role: 'subject', loadState: 'ready', series: s, geography: bfa, observation: null, period: null, source: null },
        { section: 'crops', role: 'subject', loadState: 'held', series: s, geography: bfa, observation: null, period: null, source: null },
        { section: 'crops', role: 'subject', loadState: 'error', series: s, geography: bfa, observation: null, period: null, source: null },
        { section: 'regional_comparison', role: 'regional_aggregate', loadState: 'error', series: s, geography: world, observation: null, period: null, source: null },
      ],
    });
    const lines = csv.slice(1).trimEnd().split('\r\n');
    expect(lines).toHaveLength(5);
    expect(lines[1]).toContain(',,,,,,missing,');
    expect(lines[2]).toContain(',,,,,,not_loaded_held,');
    expect(lines[3]).toContain(',,,,,,not_loaded_error,');
    expect(lines[4]).toContain('fixture-0001,regional_comparison,regional_aggregate,,faostat.qcl.56.5510,');
    expect(lines[4]).toContain(',,,,,,not_loaded_error,');
  });

  it('neutralises spreadsheet formula payloads while preserving plain negative numbers (R-EXP-03)', () => {
    const s = makeSeries({
      series_id: 'faostat.et.7020.7271',
      domain: 'ET',
      label: { en: '=HYPERLINK("http://evil")', fr: ' +CMD()' },
      citation: '-1+cmd',
    });
    const csv = profileCsv({
      releaseId: 'fixture-0001',
      lang: 'en',
      rows: [
        {
          section: 'climate',
          role: 'subject',
          loadState: 'ready',
          series: s,
          geography: { ...bfa, label: { en: '\t=1+1', fr: '@area' } },
          observation: makeObs(s.series_id, bfa.geo_id, '2024', {
            raw_value: '-2.5',
            numeric_value: -2.5,
            source_note: ' \uFEFF=IMPORTXML("x")',
          }),
          period: p2024,
          source: src,
        },
      ],
    });
    const dataLine = csv.slice(1).trimEnd().split('\r\n')[1] as string;
    expect(dataLine).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(dataLine).toContain("'-1+cmd");
    expect(dataLine).toContain(",'\t=1+1,");
    expect(dataLine).toContain(`"' \uFEFF=IMPORTXML(""x"")"`);
    // Plain negative numeric raw_value stays unaltered.
    expect(dataLine).toContain(',-2.5,-2.5,estimated,');
  });
});
