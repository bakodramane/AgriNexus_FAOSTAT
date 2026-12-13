// Indicator view model (M2-07; R-UX-02, R-STAT-05, R-DATA-10; P-SH-04, P-SH-08): series by theme and
// item, period choice, survey periods, sequential and zero-centred classes, map fills, legend notes,
// table order, trends, and bounds. Synthetic values only.
import { describe, expect, it } from 'vitest';
import type { Geography, Observation, ObservationStatus, Period, Series } from '@/core';
import {
  band,
  boundsLevel,
  chooseSeries,
  chooseTheme,
  choosePeriod,
  coverage,
  DEFAULT_SERIES,
  derivedMethod,
  growthOf,
  hasBounds,
  legendNotes,
  mapClasses,
  mapFills,
  moduleSeries,
  periodsWithValues,
  shownObservations,
  tableRows,
  themeGroups,
  trend,
  unmappedAreas,
} from '@/ui';

const geo = (id: string, type: Geography['geo_type'], name = id): Geography =>
  ({ geo_id: id, geo_type: type, label: { en: name, fr: name } }) as Geography;
const period = (id: string, frequency: Period['frequency'] = 'annual', start = `${id.slice(0, 4)}-01-01`): Period =>
  ({ period_id: id, frequency, start, end: `${id.slice(-4)}-12-31`, window_years: null, label: { en: id, fr: id } }) as Period;
const obs = (geoId: string, p: string, value: number | null, status: ObservationStatus = 'observed', extra: Partial<Observation> = {}): Observation =>
  ({
    geo_id: geoId,
    period_id: p,
    numeric_value: value,
    raw_value: value === null ? null : String(value),
    status,
    flags: [],
    qualifier: null,
    lower_bound: null,
    upper_bound: null,
    ...extra,
  }) as unknown as Observation;

const theme = (id: string, order: number, en = id) => ({ id, label: { en, fr: en }, order });
const PRODUCTION = theme('agriculture.production', 0, 'Production');
const YIELD = theme('agriculture.yield', 2, 'Yield');
const CONTEXT = theme('agriculture.context', 7, 'Context');
const POU = theme('food_security.undernourishment', 8, 'Undernourishment');
const series = (id: string, item: [string, string], themes: Series['themes'], extra: Partial<Series> = {}): Series =>
  ({
    series_id: id,
    map_eligible: true,
    provenance_class: 'faostat',
    period_frequency: 'annual',
    item: { code: item[0], label: { en: item[1], fr: item[1] } },
    label: { en: id, fr: id },
    themes,
    ...extra,
  }) as Series;

const geos = new Map([
  ['a', geo('a', 'country', 'Alpha')],
  ['b', geo('b', 'country', 'Bravo')],
  ['c', geo('c', 'country', 'Charlie')],
  ['h', geo('h', 'historical', 'Old')],
  ['w', geo('w', 'aggregate', 'World')],
]);
const periods = new Map(['2022', '2023', '2024'].map((p) => [p, period(p)]));

describe('series by module, theme, and item (R-UX-02)', () => {
  const maize = series('faostat.qcl.56.5510', ['56', 'Maize'], [PRODUCTION]);
  const wheat = series('faostat.qcl.15.5510', ['15', 'Wheat'], [PRODUCTION]);
  const share = series('derived.share_of_world.qcl.56.5510', ['56', 'Maize'], [PRODUCTION], { provenance_class: 'derived', label: { en: 'a share', fr: 'a share' } });
  const maizeYield = series('faostat.qcl.56.5412', ['56', 'Maize'], [YIELD]);
  const pou = series('faostat.fs.210041.6121', ['210041', 'PoU'], [CONTEXT, POU]);
  const notMapped = series('faostat.qcl.1.5510', ['1', 'Other'], [PRODUCTION], { map_eligible: false });
  const noTheme = series('faostat.x.1.1', ['1', 'X'], undefined);
  const all = [pou, maizeYield, share, wheat, maize, notMapped, noTheme];
  const cmp = (x: string, y: string) => x.localeCompare(y);

  it('a module shows mappable series with a theme in it', () => {
    expect(moduleSeries(all, 'agriculture').map((s) => s.series_id)).toEqual([pou.series_id, maizeYield.series_id, share.series_id, wheat.series_id, maize.series_id]);
    expect(moduleSeries(all, 'food_security').map((s) => s.series_id)).toEqual([pou.series_id]);
  });

  it('groups by theme in register order, then by item name, published before derived', () => {
    const groups = themeGroups(all, 'agriculture', 'en', cmp);
    expect(groups.map((g) => g.theme.id)).toEqual(['agriculture.production', 'agriculture.yield', 'agriculture.context']);
    const production = groups[0];
    expect(production?.items.map((i) => i.label)).toEqual(['Maize', 'Wheat']);
    expect(production?.items[0]?.series.map((s) => s.series_id)).toEqual([maize.series_id, share.series_id]);
  });

  it('a series in two themes of the module is under both; only the module’s themes are used', () => {
    expect(themeGroups(all, 'food_security', 'en', cmp).map((g) => g.theme.id)).toEqual(['food_security.undernourishment']);
    expect(chooseTheme(pou, 'agriculture', null)?.id).toBe('agriculture.context');
    expect(chooseTheme(pou, 'food_security', 'agriculture.context')?.id).toBe('food_security.undernourishment');
    expect(chooseTheme(pou, 'agriculture', 'agriculture.production')?.id).toBe('agriculture.context');
  });

  it('uses the requested series, then the module default, then the first', () => {
    const cereals = series(DEFAULT_SERIES.agriculture as string, ['1717', 'Cereals'], [PRODUCTION]);
    const shown = moduleSeries([maize, cereals], 'agriculture');
    expect(chooseSeries(maize.series_id, shown, 'agriculture')?.series_id).toBe(maize.series_id);
    expect(chooseSeries('unknown', shown, 'agriculture')?.series_id).toBe(cereals.series_id);
    expect(chooseSeries(null, [maize], 'agriculture')?.series_id).toBe(maize.series_id);
    expect(chooseSeries(null, [], 'agriculture')).toBeNull();
  });
});

describe('derived series (R-BRAND-06)', () => {
  const derived = (method: string | null): Series => ({ series_id: 'derived.x', provenance_class: 'derived', derived_method_id: method }) as Series;
  it('names the methods the interface knows, and nothing for published series', () => {
    expect(derivedMethod(derived('share_of_world'))).toBe('share_of_world');
    expect(derivedMethod(derived('annual_mean_of_months'))).toBe('annual_mean_of_months');
    expect(derivedMethod(derived('something_new'))).toBeNull();
    expect(derivedMethod({ ...derived(null), provenance_class: 'faostat' } as Series)).toBeNull();
  });
});

describe('period choice (P-SH-08)', () => {
  const data = [obs('a', '2022', 5), obs('w', '2024', 9), obs('a', '2023', null, 'missing'), obs('b', '2023', 0)];
  it('lists periods with a number for an area, oldest first; aggregates and missing values do not count', () => {
    expect(periodsWithValues(data, geos, periods).map((p) => p.period_id)).toEqual(['2022', '2023']);
  });
  it('a period whose only value is censored (<2.5) is still listed; suppressed alone is not', () => {
    const odd = [obs('a', '2022', null, 'suppressed'), obs('a', '2024', null, 'censored')];
    expect(periodsWithValues(odd, geos, periods).map((p) => p.period_id)).toEqual(['2024']);
  });
  it('uses the requested period when it has values, otherwise the latest and reports the request', () => {
    const available = periodsWithValues(data, geos, periods);
    expect(choosePeriod('2022', available)).toEqual({ period: periods.get('2022'), unavailable: null });
    expect(choosePeriod('2024', available)).toEqual({ period: periods.get('2023'), unavailable: '2024' });
    expect(choosePeriod(null, available)).toEqual({ period: periods.get('2023'), unavailable: null });
    expect(choosePeriod(null, [])).toEqual({ period: null, unavailable: null });
  });
  it('three-year windows sort by their start and keep their own ids', () => {
    const windows = new Map([
      ['2022-2024', period('2022-2024', 'multi_year')],
      ['2023-2025', period('2023-2025', 'multi_year')],
    ]);
    const three = [obs('a', '2023-2025', 1), obs('a', '2022-2024', 2)];
    expect(periodsWithValues(three, geos, windows).map((p) => p.period_id)).toEqual(['2022-2024', '2023-2025']);
  });
});

describe('survey series: each area’s latest survey (mixed periods)', () => {
  const surveys = new Map([
    ['survey-2019-03', period('survey-2019-03', 'survey', '2019-03-01')],
    ['survey-2021-10', period('survey-2021-10', 'survey', '2021-10-01')],
    ['survey-2022', period('survey-2022', 'survey', '2022-01-01')],
  ]);
  const wasting = series('unicef_jme.x', ['x', 'Wasting'], [POU], { period_frequency: 'survey' });
  const data = [
    obs('a', 'survey-2019-03', 7),
    obs('a', 'survey-2021-10', 9.3),
    obs('b', 'survey-2022', null, 'missing'),
    obs('b', 'survey-2019-03', 4),
    obs('c', 'survey-2022', null, 'missing'),
  ];
  it('shows the latest survey with a number, else the latest report', () => {
    const shown = shownObservations(data, 'ignored', wasting, surveys);
    expect(shown.map((o) => `${o.geo_id}:${o.period_id}`).sort()).toEqual(['a:survey-2021-10', 'b:survey-2019-03', 'c:survey-2022']);
  });
  it('the legend says the periods differ, from the first to the last', () => {
    const notes = legendNotes(shownObservations(data, 'ignored', wasting, surveys), geos, surveys);
    expect(notes.mixed?.first.period_id).toBe('survey-2019-03');
    expect(notes.mixed?.last.period_id).toBe('survey-2022');
  });
  it('other series show the chosen period only, and the legend reports no mix', () => {
    const annual = series('a', ['a', 'A'], [PRODUCTION]);
    const shown = shownObservations([obs('a', '2023', 1), obs('b', '2022', 2)], '2023', annual, periods);
    expect(shown.map((o) => o.geo_id)).toEqual(['a']);
    expect(legendNotes(shown, geos, periods).mixed).toBeNull();
  });
});

describe('classes and fills (R-STAT-05)', () => {
  const data = [
    obs('a', '2023', 0),
    obs('b', '2023', 100),
    obs('c', '2023', null, 'missing'),
    obs('h', '2023', 50),
    obs('w', '2023', 1_000_000),
    obs('a', '2022', 1000),
    obs('b', '2022', 2000),
  ];
  const shown2023 = data.filter((o) => o.period_id === '2023');

  it('a fixed scale uses every period; a quantile scale uses the shown period; aggregates never count', () => {
    const fixed = mapClasses(data, shown2023, 'fixed', geos, 5);
    expect([fixed.min, fixed.max, fixed.diverging]).toEqual([0, 2000, false]);
    const quantile = mapClasses(data, shown2023, 'quantile', geos, 5);
    expect(quantile.max).toBe(100);
    expect(quantile.count).toBe(quantile.breaks.length + 1);
    expect(mapClasses([], [], 'fixed', geos, 5)).toEqual({ breaks: [], count: 0, min: null, max: null, diverging: false });
  });

  it('values on both sides of zero get five zero-centred classes with a neutral one around zero', () => {
    const change = [obs('a', '2023', -4), obs('b', '2023', 0.1), obs('c', '2023', 6), obs('w', '2023', -100)];
    const classes = mapClasses(change, change, 'quantile', geos, 5);
    expect(classes.diverging).toBe(true);
    expect(classes.count).toBe(5);
    expect(classes.breaks.slice(0, 2).map((b) => -b)).toEqual(classes.breaks.slice(2).reverse()); // symmetric
    const fills = mapFills(change, classes, geos);
    expect(fills.get('b')).toEqual({ kind: 'class', index: 2 }); // close to zero: the neutral class
    const index = (id: string) => (fills.get(id) as { index: number }).index;
    expect(index('a')).toBeLessThan(2); // below zero: a red class
    expect(index('c')).toBeGreaterThan(2); // above zero: a blue class
    expect(classes.breaks).toEqual([-6, -2, 2, 6]); // ±m/5 and ±m with m = 6, so -4 is the inner class
  });

  it('zero alone with positive values stays sequential; zero gets the first class', () => {
    const classes = mapClasses(data, shown2023, 'quantile', geos, 5);
    expect(classes.diverging).toBe(false);
    const fills = mapFills(shown2023, classes, geos);
    expect(fills.get('a')).toEqual({ kind: 'class', index: 0 });
    expect(fills.get('c')).toEqual({ kind: 'reported' });
    expect(fills.get('b')).toEqual({ kind: 'class', index: classes.count - 1 });
    expect(fills.has('w')).toBe(false); // aggregates are never mapped
  });

  it('centres both scales on zero for a temperature anomaly with only positive values', () => {
    const readings = [obs('a', '2023', 1), obs('b', '2024', 3)];
    for (const scale of ['fixed', 'quantile'] as const) {
      const classes = mapClasses(readings, readings.slice(1), scale, geos, 5, true);
      expect(classes.diverging).toBe(true);
      expect(classes.breaks.slice(0, 2).map((b) => -b)).toEqual(classes.breaks.slice(2).reverse());
    }
  });

  it('suppressed and censored values are reported, never coloured, and censored ones are counted', () => {
    const odd = [obs('a', '2023', null, 'suppressed'), obs('b', '2023', null, 'censored'), obs('w', '2023', null, 'censored')];
    const fills = mapFills(odd, mapClasses(odd, odd, 'quantile', geos, 5), geos);
    expect([...fills.values()]).toEqual([{ kind: 'reported' }, { kind: 'reported' }]);
    expect(legendNotes(odd, geos, periods).censored).toBe(1); // the aggregate is not on the map
  });
});

describe('table rows', () => {
  const cmp = (x: string, y: string) => x.localeCompare(y);
  const name = (g: Geography) => g.label.en;
  const data = [obs('c', '2023', null, 'missing'), obs('a', '2023', 5), obs('b', '2023', 50), obs('h', '2023', 5), obs('w', '2023', 99)];

  it('lists numbers from largest to smallest, ties by name, then values without a number', () => {
    expect(tableRows(data, 'areas', geos, cmp, name).map((r) => r.geography.geo_id)).toEqual(['b', 'a', 'h', 'c']);
  });
  it('lists aggregates separately', () => {
    expect(tableRows(data, 'aggregates', geos, cmp, name).map((r) => r.geography.geo_id)).toEqual(['w']);
  });
});

describe('unmapped areas, trends, and bounds', () => {
  it('names shown areas that the boundary file cannot draw, never aggregates', () => {
    const data = [obs('a', '2023', 1), obs('h', '2023', null, 'missing'), obs('w', '2023', 1)];
    expect(unmappedAreas(data, new Set(['a']), geos).map((g) => g.geo_id)).toEqual(['h']);
  });
  it('orders a trend by period and drops periods the release lacks', () => {
    const data = [obs('a', '2024', 3), obs('a', '2022', 1), obs('a', '1999', 0), obs('b', '2023', 2)];
    expect(trend(data, 'a', periods).map((r) => r.period.period_id)).toEqual(['2022', '2024']);
  });
  it('a band needs both bounds as numbers; a censored bound has none but still counts as a bound', () => {
    const both = obs('a', '2023', 0.9, 'estimated', { lower_bound: 0.6, upper_bound: 1.4 });
    const censoredLower = obs('b', '2023', 0.9, 'estimated', {
      lower_bound: null,
      upper_bound: 1.4,
      bound_qualifiers: { lower: { comparator: '<', bound: 0.5 }, upper: null },
    });
    expect(band(both)).toEqual({ lower: 0.6, upper: 1.4 });
    expect(band(censoredLower)).toBeNull();
    expect(hasBounds([censoredLower])).toBe(true);
    expect(hasBounds([obs('c', '2023', 1)])).toBe(false);
  });
});

describe('coverage (P-FS-10)', () => {
  it('counts the areas the series covers, and in the shown period numbers, censored, no value, and not reported', () => {
    const geoById = new Map([
      ['a', geo('a', 'country')],
      ['b', geo('b', 'country')],
      ['c', geo('c', 'territory')],
      ['d', geo('d', 'country')],
      ['e', geo('e', 'country')],
      ['w', geo('w', 'aggregate')],
    ]);
    const all = [
      obs('a', '2023', 4),
      obs('b', '2023', null, 'censored', { raw_value: '<2.5' }),
      obs('c', '2023', null, 'suppressed'),
      obs('d', '2022', 7),
      obs('w', '2023', 9),
    ];
    const shown = all.filter((o) => o.period_id === '2023');
    // e has no row at all: never counted as missing. d is covered but not in 2023. The world aggregate
    // is not an area.
    expect(coverage(all, shown, geoById)).toEqual({ covered: 4, numeric: 1, censored: 1, noValue: 1, notReported: 1 });
    expect(coverage([], [], geoById)).toEqual({ covered: 0, numeric: 0, censored: 0, noValue: 0, notReported: 0 });
  });
});

describe('boundsLevel', () => {
  const ci = (level: number | null) => ({ uncertainty: { type: 'confidence_interval', level } }) as Partial<Observation>;
  it('never assumes a level: null when none is stated, mixed when they differ', () => {
    expect(boundsLevel([obs('a', '2023', 1, 'observed', ci(null)), obs('b', '2023', 2)])).toBeNull();
    expect(boundsLevel([obs('a', '2023', 1, 'observed', ci(0.95)), obs('b', '2023', 2, 'observed', ci(0.95))])).toBe(0.95);
    expect(boundsLevel([obs('a', '2023', 1, 'observed', ci(0.95)), obs('b', '2023', 2, 'observed', ci(0.9))])).toBe('mixed');
    expect(boundsLevel([obs('a', '2023', 1, 'observed', ci(0.95)), obs('b', '2023', 2, 'observed', ci(null))])).toBe('mixed');
    expect(boundsLevel([obs('a', '2023', 1)])).toBeNull();
  });
});

describe('compound annual growth of a trend (M3-06, P-TR-08; FTN seriesGrowth)', () => {
  const row = (p: string, value: number | null, status: ObservationStatus = 'observed', frequency: Period['frequency'] = 'annual') => ({
    observation: obs('a', p, value, status),
    period: period(p, frequency),
  });

  it('runs from the first to the last year with a number and counts the years without one', () => {
    // FTN vector: 2021 100, 2022 missing, 2023 110, 2024 133.1 -> 10 % a year, one missing year.
    const g = growthOf([row('2020', null, 'missing'), row('2021', 100), row('2022', null, 'missing'), row('2023', 110), row('2024', 133.1)]);
    expect(g?.start).toBe(2021);
    expect(g?.end).toBe(2024);
    expect(g?.missing).toBe(1);
    expect(g?.rate).toBeCloseTo(10, 9);
  });

  it('counts a year absent from the trend, and a censored value, as missing', () => {
    expect(growthOf([row('2020', 100), row('2023', 121)])?.missing).toBe(2);
    expect(growthOf([row('2020', 100), row('2021', null, 'censored'), row('2022', 121)])).toMatchObject({ missing: 1 });
  });

  it('gives no rate for a zero or negative end, as a trade balance can have', () => {
    expect(growthOf([row('2020', 0), row('2024', 10)])?.rate).toBeNull();
    expect(growthOf([row('2020', -50), row('2024', 10)])?.rate).toBeNull();
  });

  it('is not given for one year, an empty trend, or a non-annual series', () => {
    expect(growthOf([row('2024', 5)])).toMatchObject({ start: null, rate: null });
    expect(growthOf([])).toBeNull();
    expect(growthOf([row('2019-2021', 5, 'observed', 'multi_year'), row('2022-2024', 6, 'observed', 'multi_year')])).toBeNull();
  });
});
