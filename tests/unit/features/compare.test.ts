// Compare module (M2-10, P-AG-08): aligned periods, gaps never filled, and colours that follow areas.
// Synthetic values only.
import { describe, expect, it } from 'vitest';
import { fixedDimensions, latestObservation, type Observation, type ObservationStatus, type Period, type Series } from '@/core';
import { commonMapPeriods, compareGrid, compareGroups, plotted, splitMapComparison, temperatureYieldRows, withoutValues } from '@/features/compare/model';
import { assignSlots, COMPARE_COLOURS } from '@/ui';

const obs = (geoId: string, p: string, value: number | null, status: ObservationStatus = 'observed', dimensions: Record<string, string> = {}): Observation =>
  ({ geo_id: geoId, period_id: p, numeric_value: value, raw_value: value === null ? null : String(value), status, flags: [], qualifier: null, dimensions }) as unknown as Observation;
const period = (id: string, start: string): Period => ({ period_id: id, start, end: start, label: { en: id, fr: id } }) as Period;
const periods = new Map([period('2023', '2023-01-01'), period('2022', '2022-01-01'), period('2024', '2024-01-01')].map((p) => [p.period_id, p]));

describe('comparison grid (P-AG-08)', () => {
  const data = [obs('a', '2024', 3), obs('b', '2022', 1), obs('a', '2022', 2), obs('c', '2023', 9), obs('b', '2024', null, 'censored'), obs('a', '2023', 7, 'observed', { sex: 'F' })];

  it('aligns the periods any picked area reports, in time order, and only the picked areas', () => {
    const grid = compareGrid(data, ['a', 'b'], periods);
    expect(grid.periods.map((p) => p.period_id)).toEqual(['2022', '2024']);
    expect(grid.cells.get('a')?.get('2024')?.numeric_value).toBe(3);
    expect(grid.cells.has('c')).toBe(false);
  });

  it('leaves gaps: no observation is no cell, and a censored value is plotted as a gap but kept', () => {
    const grid = compareGrid(data, ['a', 'b'], periods);
    expect(grid.cells.get('b')?.get('2023')).toBeUndefined();
    expect(grid.cells.get('b')?.get('2024')?.status).toBe('censored');
    expect(plotted(grid.cells.get('b')?.get('2024'))).toBeNull();
    expect(plotted(grid.cells.get('a')?.get('2022'))).toBe(2);
  });

  it('names picked areas with no value at all', () => {
    expect(withoutValues(compareGrid(data, ['a', 'z'], periods))).toEqual(['z']);
  });

  it('matches fixed series dimensions (such as GT source 3050) while still excluding unfixed breakdowns (M4-07)', () => {
    const gtSeries = { dimensions: [{ name: 'source', values: ['3050'] }] } as unknown as Series;
    const fixed = fixedDimensions(gtSeries);
    expect(fixed).toEqual({ source: '3050' });
    const rows = [
      obs('a', '2022', 100, 'estimated', { source: '3050' }),
      obs('a', '2024', 120, 'estimated', { source: '3050' }),
      obs('a', '2024', 999, 'estimated', { source: '3050', sex: 'F' }),
      obs('a', '2024', 888, 'estimated', { source: '3051' }),
    ];
    const grid = compareGrid(rows, ['a'], periods, fixed);
    expect(grid.periods.map((p) => p.period_id)).toEqual(['2022', '2024']);
    expect(grid.cells.get('a')?.get('2024')?.numeric_value).toBe(120);
    expect(latestObservation(rows, 'a', periods, fixed)?.numeric_value).toBe(120);
    expect(latestObservation(rows, 'a', periods)).toBeNull();
  });

  it('offers each series of the indicator modules once, trade and climate included (M3-10, M4-07)', () => {
    const s = (id: string, themes: string[]) => ({ series_id: id, map_eligible: true, themes: themes.map((t) => ({ id: t, label: { en: t, fr: t } })) }) as unknown as Series;
    const groups = compareGroups([
      s('x', ['agriculture.context', 'food_security.diet_cost', 'climate.crops']),
      s('y', ['food_security.prices']),
      s('z', ['trade.flows']),
      s('t', ['climate.temperature']),
    ]);
    expect(groups.map((g) => [g.module, g.series.map((x) => x.series_id)])).toEqual([
      ['agriculture', ['x']],
      ['food_security', ['y']],
      ['trade', ['z']],
      ['climate', ['t']],
    ]);
  });
});

describe('comparison colours', () => {
  it('a colour follows its area: removing one never repaints the others', () => {
    const first = assignSlots(['a', 'b', 'c'], new Map());
    expect([...first]).toEqual([['a', 0], ['b', 1], ['c', 2]]);
    const removed = assignSlots(['b', 'c'], first);
    expect([...removed]).toEqual([['b', 1], ['c', 2]]);
    const added = assignSlots(['b', 'c', 'd'], removed);
    expect(added.get('d')).toBe(0);
  });

  it('five fixed slots in each scheme, enough for the largest set', () => {
    expect(COMPARE_COLOURS.light).toHaveLength(5);
    expect(COMPARE_COLOURS.dark).toHaveLength(5);
    expect(assignSlots(['a', 'b', 'c', 'd', 'e'], new Map()).get('e')).toBe(4);
  });
});

describe('split maps (R-CMP-01, R-STAT-03)', () => {
  const anomaly = {
    series_id: 'temperature', unit: { code: '°C', multiplier: 1 },
    baseline: { id: '1951-1980', period: '1951-1980', provider: 'Synthetic provider' },
  } as Series;
  const emission = {
    series_id: 'farm-gate', unit: { code: 'kt CO2eq', multiplier: 1 },
    emissions_scope: 'farm_gate', gwp_basis: 'AR5',
  } as Series;

  it('shares a scale only for one series and keeps other comparable indicators on independent legends', () => {
    expect(splitMapComparison(anomaly, anomaly)).toEqual({ kind: 'shared_scale' });
    expect(splitMapComparison(anomaly, { ...anomaly, series_id: 'temperature-other-item' })).toEqual({ kind: 'independent_legends' });
    expect(splitMapComparison(anomaly, emission)).toEqual({ kind: 'independent_legends' });
  });

  it('blocks mismatched temperature baselines, emissions scopes, GWP bases, and unverified scopes', () => {
    expect(splitMapComparison(anomaly, { ...anomaly, series_id: 'later-baseline', baseline: '1991–2020' }))
      .toEqual({ kind: 'blocked', reason: 'baseline_mismatch' });
    expect(splitMapComparison(emission, { ...emission, series_id: 'food-system', emissions_scope: 'agrifood_systems' }))
      .toEqual({ kind: 'blocked', reason: 'emissions_scope_mismatch' });
    expect(splitMapComparison(emission, { ...emission, series_id: 'ar6-farm-gate', gwp_basis: 'AR6' }))
      .toEqual({ kind: 'blocked', reason: 'gwp_basis_mismatch' });
    const unscopedA = { series_id: 'ipcc-agri', unit: { code: 'kt', multiplier: 1 }, gwp_basis: 'AR5' } as Series;
    const unscopedB = { series_id: 'enteric', unit: { code: 'kt', multiplier: 1 }, gwp_basis: 'AR5' } as Series;
    expect(splitMapComparison(unscopedA, unscopedB)).toEqual({ kind: 'blocked', reason: 'emissions_scope_unknown' });
  });

  it('uses common period identities and keeps calendar and meteorological years distinct', () => {
    const calendar = period('2021', '2021-01-01');
    const meteorological = period('met-2021', '2020-12-01');
    const previous = period('2020', '2020-01-01');
    expect(commonMapPeriods([previous, calendar], [meteorological, calendar])).toEqual([calendar]);
    expect(commonMapPeriods([calendar], [meteorological])).toEqual([]);
  });
});

it('pairs temperature and yield by the end reporting year for one area, keeping missing and censored rows', () => {
  const calendar = { ...period('2024', '2024-01-01'), frequency: 'annual', calendar: 'gregorian', end: '2024-12-31' } as const;
  const meteorological = { ...period('met-2024', '2023-12-01'), frequency: 'annual', calendar: 'meteorological_year', end: '2024-11-30' } as const;
  const previous = { ...period('2023', '2023-01-01'), frequency: 'annual', calendar: 'gregorian', end: '2023-12-31' } as const;
  const window = { ...period('2022-2024', '2022-01-01'), frequency: 'multi_year', calendar: 'gregorian', end: '2024-12-31' } as const;
  const catalogue = new Map([calendar, meteorological, previous, window].map((p) => [p.period_id, p]));
  const yieldRows = [obs('a', '2023', 10), obs('a', '2024', null, 'censored'), obs('a', '2022-2024', 15)];
  const temperature = [obs('a', 'met-2024', null, 'missing'), obs('b', 'met-2024', 2)];
  expect(temperatureYieldRows(yieldRows, temperature, 'a', catalogue)).toEqual([{
    year: '2024', yieldPeriod: calendar, temperaturePeriod: meteorological,
    yieldObservation: yieldRows[1], temperatureObservation: temperature[0],
  }]);
  expect(temperatureYieldRows(yieldRows, temperature, 'b', catalogue)).toEqual([]);
});
