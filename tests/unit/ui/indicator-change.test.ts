// Change, ranks, and symbols in the indicator view (M2-09; R-CMP-04, R-STAT-05, R-DATA-10; P-SH-05,
// P-SH-20, P-SH-21). Synthetic values only.
import { describe, expect, it } from 'vitest';
import type { Geography, Observation, ObservationStatus, Series } from '@/core';
import { changeClasses, changeGaps, changeRows, offersChange, offersSymbols, rankInfo, seriesChangeRule, symbolRadii, symbolSizes } from '@/ui';

const geo = (id: string, type: Geography['geo_type'], name = id): Geography => ({ geo_id: id, geo_type: type, label: { en: name, fr: name } }) as Geography;
const obs = (geoId: string, p: string, value: number | null, status: ObservationStatus = 'observed', raw: string | null = value === null ? null : String(value)): Observation =>
  ({ geo_id: geoId, period_id: p, numeric_value: value, raw_value: raw, status, flags: [], qualifier: null, lower_bound: null, upper_bound: null }) as unknown as Observation;
const series = (unit: string, extra: Partial<Series> = {}): Series =>
  ({ series_id: 's', unit: { code: unit, label: { en: unit, fr: unit }, multiplier: 1 }, period_frequency: 'annual', rank_eligible: true, ...extra }) as Series;

const geos = new Map([
  ['a', geo('a', 'country', 'Alpha')],
  ['b', geo('b', 'country', 'Bravo')],
  ['c', geo('c', 'country', 'Charlie')],
  ['d', geo('d', 'territory', 'Delta')],
  ['e', geo('e', 'country', 'Echo')],
  ['w', geo('w', 'aggregate', 'World')],
]);
const cmp = (x: string, y: string) => x.localeCompare(y);
const name = (g: Geography) => g.label.en;

describe('change between two periods (P-SH-21, R-CMP-04)', () => {
  const data = [
    obs('a', '2014', 10),
    obs('a', '2024', 15),
    obs('b', '2014', 20),
    obs('b', '2024', 12),
    obs('c', '2014', null, 'censored', '<2.5'),
    obs('c', '2024', 4),
    obs('d', '2024', 3),
    obs('e', '2014', 0),
    obs('e', '2024', 5),
    obs('w', '2014', 30),
    obs('w', '2024', 27),
  ];

  it('the rule follows the unit: percentage points for %, relative change for amounts', () => {
    expect(seriesChangeRule(series('%'))).toBe('percentage_point');
    expect(seriesChangeRule(series('t'))).toBe('percent');
  });

  it('percentage points: later minus earlier; a censored or absent start gives no change, with the reason', () => {
    const rows = changeRows(data, '2014', '2024', 'percentage_point', 'areas', geos, cmp, name);
    expect(rows.map((r) => [r.geography.geo_id, r.value, r.reason])).toEqual([
      ['a', 5, null],
      ['e', 5, null],
      ['b', -8, null],
      ['c', null, 'start_without_number'],
      ['d', null, 'no_start'],
    ]);
  });

  it('relative change only from a positive start: a zero start gives no change, never infinity', () => {
    const rows = changeRows(data, '2014', '2024', 'percent', 'areas', geos, cmp, name);
    const byId = new Map(rows.map((r) => [r.geography.geo_id, r]));
    expect(byId.get('a')?.value).toBeCloseTo(50);
    expect(byId.get('b')?.value).toBeCloseTo(-40);
    expect(byId.get('e')).toMatchObject({ value: null, reason: 'start_not_positive' });
    expect(changeGaps(rows)).toEqual({ start_without_number: 1, no_start: 1, start_not_positive: 1 });
  });

  it('aggregates are kept apart from areas', () => {
    const rows = changeRows(data, '2014', '2024', 'percentage_point', 'aggregates', geos, cmp, name);
    expect(rows.map((r) => [r.geography.geo_id, r.value])).toEqual([['w', -3]]);
  });

  it('change classes are always zero-centred, even when every area rose', () => {
    const rose = changeRows([obs('a', '1', 1), obs('a', '2', 3), obs('b', '1', 1), obs('b', '2', 9)], '1', '2', 'absolute', 'areas', geos, cmp, name);
    const classes = changeClasses(rose);
    expect(classes.diverging).toBe(true);
    expect(classes.count).toBe(5);
    expect(classes.breaks[0]).toBe(-(classes.breaks[3] as number));
    expect(changeClasses([]).count).toBe(0);
  });

  it('survey series offer no change: their areas have different periods', () => {
    expect(offersChange(series('%', { period_frequency: 'survey' }))).toBe(false);
    expect(offersChange(series('%', { period_frequency: 'multi_year' }))).toBe(true);
  });
});

describe('ranks (P-SH-20)', () => {
  const shown = [obs('a', '2024', 5), obs('b', '2024', 9), obs('c', '2024', 5), obs('d', '2024', null, 'censored', '<2.5'), obs('e', '2024', null, 'missing'), obs('w', '2024', 99)];

  it('competition ranks for countries and territories with a number; ties share a rank', () => {
    const info = rankInfo(series('t'), shown, geos);
    expect([...(info?.ranks ?? [])]).toEqual([
      ['b', { rank: 1, tied: false }],
      ['a', { rank: 2, tied: true }],
      ['c', { rank: 2, tied: true }],
    ]);
  });

  it('censored and missing values are never ranked, nor are aggregates; each is counted', () => {
    expect(rankInfo(series('t'), shown, geos)).toMatchObject({ withoutNumber: 2, notRankable: 1 });
    expect(rankInfo(series('t'), shown, geos)?.ranks.has('w')).toBe(false);
  });

  it('no ranks for a series that is not rank eligible', () => {
    expect(rankInfo(series('t', { rank_eligible: false }), shown, geos)).toBeNull();
  });
});

describe('proportional symbols (P-SH-05)', () => {
  it('amounts only', () => {
    expect(offersSymbols(series('t'))).toBe(true);
    expect(offersSymbols(series('%'))).toBe(false);
    expect(offersSymbols(series('kg/ha'))).toBe(false);
  });

  it('radius by area from the largest shown area value; zero, censored, and aggregates draw none', () => {
    const shown = [obs('a', '2024', 400), obs('b', '2024', 100), obs('c', '2024', 0), obs('d', '2024', null, 'censored', '<1'), obs('w', '2024', 10_000)];
    const radii = symbolRadii(shown, geos, 20);
    expect([...radii]).toEqual([
      ['a', 20],
      ['b', 10],
    ]);
    expect(symbolSizes(shown, geos, 20)).toEqual([
      { value: 400, radius: 20 },
      { value: 100, radius: 10 },
      { value: 25, radius: 5 },
    ]);
    expect(symbolSizes([obs('a', '2024', 0)], geos, 20)).toEqual([]);
  });
});
