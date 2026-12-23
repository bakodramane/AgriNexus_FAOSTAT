// The home map's period rule (UX-06, D-153): the latest period whose count of areas with a number is at
// least 90 per cent of the series' largest count. Synthetic observations, labelled as such in their ids.
import { describe, expect, it } from 'vitest';
import type { Observation, Period } from '@/core';
import { areaCountsByPeriod, GOOD_COVERAGE_SHARE, latestWellCoveredPeriod } from '@/core';
import { v } from './helpers';

const period = (id: string): Period =>
  ({
    period_id: id,
    start: `${id}-01-01`,
    end: `${id}-12-31`,
    frequency: 'annual',
    label: { en: id, fr: id },
    reference_year_policy: 'not_applicable',
    window_years: null,
    calendar: 'gregorian',
    season: null,
  }) as Period;
const obs = (geo: string, p: string, numeric: number | null, status: 'observed' | 'missing' = 'observed') =>
  ({ series_id: 'synthetic.test', geo_id: geo, period_id: p, ...v(numeric === null ? 'missing' : status, numeric) }) as unknown as Observation;
const areas = (n: number, p: string) => Array.from({ length: n }, (_, i) => obs(`a${i}`, p, 10 + i));
const isArea = (id: string) => !id.startsWith('agg');

describe('areaCountsByPeriod', () => {
  it('counts distinct areas with a number, skipping aggregates, gaps, and censored strings', () => {
    const o = [...areas(3, '2020'), obs('agg:world', '2020', 99), obs('a9', '2020', null), obs('a0', '2020', 5), ...areas(2, '2021')];
    const c = areaCountsByPeriod(o, isArea);
    expect(c.get('2020')).toBe(3);
    expect(c.get('2021')).toBe(2);
  });
});

describe('latestWellCoveredPeriod', () => {
  const periods = ['2019', '2020', '2021', '2022'].map(period);
  it('takes the latest period when it is as well covered as the best', () => {
    const c = new Map([
      ['2019', 100],
      ['2020', 100],
      ['2021', 100],
      ['2022', 100],
    ]);
    expect(latestWellCoveredPeriod(periods, c)?.period_id).toBe('2022');
  });
  it('steps back from a thin latest period to the latest one at or above 90 per cent of the best', () => {
    const c = new Map([
      ['2019', 100],
      ['2020', 95],
      ['2021', 90],
      ['2022', 40],
    ]);
    expect(GOOD_COVERAGE_SHARE).toBe(0.9);
    expect(latestWellCoveredPeriod(periods, c)?.period_id).toBe('2021');
  });
  it('keeps the threshold exact: 89 of 100 does not qualify', () => {
    const c = new Map([
      ['2019', 100],
      ['2020', 100],
      ['2021', 89],
      ['2022', 10],
    ]);
    expect(latestWellCoveredPeriod(periods, c)?.period_id).toBe('2020');
  });
  it('measures against the largest count among the periods given, wherever it falls', () => {
    const c = new Map([
      ['2019', 50],
      ['2020', 200],
      ['2021', 150],
      ['2022', 120],
    ]);
    expect(latestWellCoveredPeriod(periods, c)?.period_id).toBe('2020');
  });
  it('has no answer without counts, and never invents a period', () => {
    expect(latestWellCoveredPeriod(periods, new Map())).toBeNull();
    expect(latestWellCoveredPeriod([], new Map([['2022', 5]]))).toBeNull();
  });
  it('takes the share as a parameter', () => {
    const c = new Map([
      ['2021', 100],
      ['2022', 60],
    ]);
    expect(latestWellCoveredPeriod(periods, c, 0.5)?.period_id).toBe('2022');
  });
});
