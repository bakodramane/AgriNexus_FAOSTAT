// Vectors from AgriClimate Explorer frontend/tests/unit/stats.test.ts ("computes correlations with
// guards"), at the SHA pinned in docs/UPSTREAM_AUDIT.md. Matching and exclusion tests are new (R-CMP-03).
import { describe, expect, it } from 'vitest';
import type { ValueFields } from '@/core/contracts';
import { averageRanks, correlate, MIN_PAIRS_FOR_CORRELATION, pearson, spearman } from '@/core/statistics/correlation';
import { v } from './helpers';

describe('correlation coefficients', () => {
  it('AgriClimate vectors', () => {
    expect(pearson([1, 2, 3, 4], [2, 4, 6, 8])).toBeCloseTo(1);
    expect(pearson([1, 2, 3], [5, 5, 5])).toBeNull();
    expect(spearman([1, 2, 3, 4], [1, 8, 27, 1000])).toBeCloseTo(1);
    expect(pearson([1, 2], [1, 2])).toBeNull();
  });

  it('average ranks share ties', () => {
    expect(averageRanks([10, 20, 20, 30])).toEqual([1, 2.5, 2.5, 4]);
  });
});

describe('correlate on matched observations (R-CMP-03)', () => {
  const xs = new Map<string, ValueFields>();
  const ys = new Map<string, ValueFields>();
  for (let i = 1; i <= 12; i++) {
    xs.set(`m49:${100 + i}`, v('observed', i));
    ys.set(`m49:${100 + i}`, v('observed', 2 * i + 1));
  }
  xs.set('m49:201', v('censored', null, '<2.5'));
  ys.set('m49:201', v('observed', 3));
  ys.set('m49:202', v('observed', 4));
  xs.set('m49:203', v('observed', 4));
  xs.set('m49:204', v('observed', 4));
  ys.set('m49:204', v('suppressed', null, ''));

  it('uses only pairs where both values carry a number and reports exclusions', () => {
    const r = correlate(xs, ys, 'pearson');
    expect(r.n).toBe(12);
    expect(r.r).toBeCloseTo(1);
    expect(r.excluded).toEqual([
      { key: 'm49:201', reason: 'x_not_numeric' },
      { key: 'm49:202', reason: 'x_missing' },
      { key: 'm49:203', reason: 'y_missing' },
      { key: 'm49:204', reason: 'y_not_numeric' },
    ]);
  });

  it(`withholds r below ${MIN_PAIRS_FOR_CORRELATION} pairs but still reports n`, () => {
    const few = new Map([...xs].slice(0, MIN_PAIRS_FOR_CORRELATION - 1));
    const r = correlate(few, ys, 'spearman');
    expect(r.n).toBe(MIN_PAIRS_FOR_CORRELATION - 1);
    expect(r.r).toBeNull();
  });
});
