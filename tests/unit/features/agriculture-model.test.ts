// Agriculture model (R-MOD-01, R-STAT-05, R-DATA-10): series and year choice, legend classes, map
// fills, table order, and trends. Synthetic values only.
import { describe, expect, it } from 'vitest';
import type { Geography, Observation, ObservationStatus, Period, Series } from '@/core';
import {
  agricultureSeries,
  chooseSeries,
  choosePeriod,
  DEFAULT_SERIES,
  derivedMethod,
  mapClasses,
  mapFills,
  periodsWithValues,
  tableRows,
  trend,
  unmappedAreas,
} from '@/features/agriculture/model';

const geo = (id: string, type: Geography['geo_type'], name = id): Geography =>
  ({ geo_id: id, geo_type: type, label: { en: name, fr: name } }) as Geography;
const period = (id: string): Period => ({ period_id: id, start: `${id}-01-01`, end: `${id}-12-31`, label: { en: id, fr: id } }) as Period;
const obs = (geoId: string, p: string, value: number | null, status: ObservationStatus = 'observed'): Observation =>
  ({ geo_id: geoId, period_id: p, numeric_value: value, raw_value: value === null ? null : String(value), status, flags: [], qualifier: null }) as unknown as Observation;
const series = (id: string, domain: string | null, mapEligible = true): Series =>
  ({ series_id: id, domain, map_eligible: mapEligible, label: { en: id, fr: id } }) as Series;

const geos = new Map([
  ['a', geo('a', 'country', 'Alpha')],
  ['b', geo('b', 'country', 'Bravo')],
  ['c', geo('c', 'country', 'Charlie')],
  ['h', geo('h', 'historical', 'Old')],
  ['w', geo('w', 'aggregate', 'World')],
]);
const periods = new Map(['2022', '2023', '2024'].map((p) => [p, period(p)]));

describe('series choice', () => {
  const list = [series('faostat.qcl.56.5510', 'QCL'), series(DEFAULT_SERIES, 'QCL'), series('fs', 'FS'), series('q2', 'QCL', false)];
  it('keeps crop and livestock series that may be mapped', () => {
    expect(agricultureSeries(list).map((s) => s.series_id)).toEqual(['faostat.qcl.56.5510', DEFAULT_SERIES]);
  });
  it('uses the requested series, then the default, then the first', () => {
    const shown = agricultureSeries(list);
    expect(chooseSeries('faostat.qcl.56.5510', shown)?.series_id).toBe('faostat.qcl.56.5510');
    expect(chooseSeries('fs', shown)?.series_id).toBe(DEFAULT_SERIES);
    expect(chooseSeries(null, [list[0] as Series])?.series_id).toBe('faostat.qcl.56.5510');
    expect(chooseSeries(null, [])).toBeNull();
  });
});

describe('derived series (R-BRAND-06)', () => {
  const derived = (method: string | null): Series => ({ ...series('derived.x.qcl.56.5510', 'QCL'), provenance_class: 'derived', derived_method_id: method }) as Series;
  it('names the methods the interface knows, and nothing for published series', () => {
    expect(derivedMethod(derived('share_of_world'))).toBe('share_of_world');
    expect(derivedMethod(derived('annual_mean_of_months'))).toBe('annual_mean_of_months');
    expect(derivedMethod(derived('something_new'))).toBeNull();
    expect(derivedMethod({ ...series(DEFAULT_SERIES, 'QCL'), derived_method_id: null } as Series)).toBeNull();
  });
});

describe('period choice', () => {
  const data = [obs('a', '2022', 5), obs('w', '2024', 9), obs('a', '2023', null, 'missing'), obs('b', '2023', 0)];
  it('lists periods with a number for an area, latest first; aggregates and missing values do not count', () => {
    expect(periodsWithValues(data, geos, periods).map((p) => p.period_id)).toEqual(['2023', '2022']);
  });
  it('uses the requested period when it has values, otherwise the latest and reports the request', () => {
    const available = periodsWithValues(data, geos, periods);
    expect(choosePeriod('2022', available)).toEqual({ period: periods.get('2022'), unavailable: null });
    expect(choosePeriod('2024', available)).toEqual({ period: periods.get('2023'), unavailable: '2024' });
    expect(choosePeriod(null, available)).toEqual({ period: periods.get('2023'), unavailable: null });
    expect(choosePeriod(null, [])).toEqual({ period: null, unavailable: null });
  });
});

describe('classes and fills', () => {
  const data = [
    obs('a', '2023', 0),
    obs('b', '2023', 100),
    obs('c', '2023', null, 'missing'),
    obs('h', '2023', 50),
    obs('w', '2023', 1_000_000),
    obs('a', '2022', 1000),
    obs('b', '2022', 2000),
  ];

  it('a fixed scale uses every year; a quantile scale uses the shown year; aggregates never count', () => {
    const fixed = mapClasses(data, '2023', 'fixed', geos, 5);
    expect(fixed.min).toBe(0);
    expect(fixed.max).toBe(2000);
    const quantile = mapClasses(data, '2023', 'quantile', geos, 5);
    expect(quantile.max).toBe(100);
    expect(quantile.count).toBe(quantile.breaks.length + 1);
    expect(mapClasses([], '2023', 'fixed', geos, 5)).toEqual({ breaks: [], count: 0, min: null, max: null });
  });

  it('zero gets the first class, a missing value is reported, and areas without observations get nothing', () => {
    const classes = mapClasses(data, '2023', 'quantile', geos, 5);
    const fills = mapFills(data, '2023', classes, geos);
    expect(fills.get('a')).toEqual({ kind: 'class', index: 0 });
    expect(fills.get('c')).toEqual({ kind: 'reported' });
    expect(fills.get('b')).toEqual({ kind: 'class', index: classes.count - 1 });
    expect(fills.has('w')).toBe(false); // aggregates are never mapped
    expect(fills.has('x')).toBe(false);
  });

  it('suppressed and censored values are reported, never coloured', () => {
    const odd = [obs('a', '2023', null, 'suppressed'), obs('b', '2023', 2.5, 'censored')];
    const fills = mapFills(odd, '2023', mapClasses(odd, '2023', 'quantile', geos, 5), geos);
    expect([...fills.values()]).toEqual([{ kind: 'reported' }, { kind: 'reported' }]);
  });
});

describe('table rows', () => {
  const cmp = (x: string, y: string) => x.localeCompare(y);
  const name = (g: Geography) => g.label.en;
  const data = [obs('c', '2023', null, 'missing'), obs('a', '2023', 5), obs('b', '2023', 50), obs('h', '2023', 5), obs('w', '2023', 99)];

  it('lists numbers from largest to smallest, ties by name, then values without a number', () => {
    expect(tableRows(data, '2023', 'areas', geos, cmp, name).map((r) => r.geography.geo_id)).toEqual(['b', 'a', 'h', 'c']);
  });
  it('lists aggregates separately', () => {
    expect(tableRows(data, '2023', 'aggregates', geos, cmp, name).map((r) => r.geography.geo_id)).toEqual(['w']);
  });
});

describe('unmapped areas and trends', () => {
  it('names areas with observations that the boundary file cannot show, never aggregates', () => {
    const data = [obs('a', '2023', 1), obs('h', '2023', null, 'missing'), obs('w', '2023', 1), obs('b', '2022', 1)];
    expect(unmappedAreas(data, '2023', new Set(['a']), geos).map((g) => g.geo_id)).toEqual(['h']);
  });
  it('orders a trend by period and drops periods the release lacks', () => {
    const data = [obs('a', '2024', 3), obs('a', '2022', 1), obs('a', '1999', 0), obs('b', '2023', 2)];
    expect(trend(data, 'a', periods).map((r) => r.period.period_id)).toEqual(['2022', '2024']);
  });
});
