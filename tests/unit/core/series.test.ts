// Vectors from AgriWorld tests/unit/stats.test.ts ("topShare and indexToBase", "latest available keeps
// actual periods and flags mixed years"), at the SHA pinned in docs/UPSTREAM_AUDIT.md.
import { describe, expect, it } from 'vitest';
import { indexToBase, mixedPeriods, topShare } from '@/core/statistics/series';

describe('series helpers', () => {
  it('AgriWorld topShare vectors', () => {
    expect(topShare([30, 20, 10], 100, 2)).toBe(50);
    expect(topShare([], 0, 2)).toBeNull();
  });

  it('fix: a missing value among the top rows is not counted as zero', () => {
    expect(topShare([30, null, 10], 100, 2)).toBeNull();
    expect(topShare([30, null, 10], 100, 1)).toBe(30);
  });

  it('AgriWorld indexToBase vectors', () => {
    const r = indexToBase([
      [null, 50, 100],
      [null, 10, 5],
    ]);
    expect(r?.baseIndex).toBe(1);
    expect(r?.indexed[0]).toEqual([null, 100, 200]);
    expect(r?.indexed[1]).toEqual([null, 100, 50]);
    expect(indexToBase([[null], [1]])).toBeNull();
    expect(indexToBase([])).toBeNull();
  });

  it('flags mixed reference periods', () => {
    expect(mixedPeriods([{ period_id: '2024' }, { period_id: '2023' }])).toEqual({ mixed: true, periods: ['2023', '2024'] });
    expect(mixedPeriods([{ period_id: '2024' }]).mixed).toBe(false);
  });
});
