// Compare module (M2-10, P-AG-08): aligned periods, gaps never filled, and colours that follow areas.
// Synthetic values only.
import { describe, expect, it } from 'vitest';
import type { Observation, ObservationStatus, Period, Series } from '@/core';
import { compareGrid, compareSeries, plotted, withoutValues } from '@/features/compare/model';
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

  it('offers each series of the indicator modules once, trade totals included (M3-10)', () => {
    const s = (id: string, themes: string[]) => ({ series_id: id, map_eligible: true, themes: themes.map((t) => ({ id: t, label: { en: t, fr: t } })) }) as unknown as Series;
    const groups = compareSeries([s('x', ['agriculture.context', 'food_security.diet_cost']), s('y', ['food_security.prices']), s('z', ['trade.flows'])]);
    expect(groups.map((g) => [g.module, g.series.map((x) => x.series_id)])).toEqual([
      ['agriculture', ['x']],
      ['food_security', ['y']],
      ['trade', ['z']],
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
