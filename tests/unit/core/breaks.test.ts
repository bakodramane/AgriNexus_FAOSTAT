// Vectors from AgriClimate Explorer frontend/tests/unit/stats.test.ts ("builds monotone breaks and
// classifies values", "rounds to significant figures") and AgriWorld tests/unit/stats.test.ts
// ("classification"), at the SHAs pinned in docs/UPSTREAM_AUDIT.md.
import { describe, expect, it } from 'vitest';
import { classify, divergingBreaks, niceRound, quantile, sequentialBreaks } from '@/core/statistics/breaks';

const ascending = (b: number[]) => b.every((x, i) => i === 0 || x > (b[i - 1] as number));

describe('sequential breaks', () => {
  it('AgriClimate vector: monotone breaks and bin bounds', () => {
    const b = sequentialBreaks(Array.from({ length: 100 }, (_, i) => i + 1));
    expect(ascending(b)).toBe(true);
    expect(classify(-1, b)).toBe(0);
    expect(classify(1000, b)).toBe(b.length);
  });

  it('AgriWorld vector: never a break at or below the minimum', () => {
    const b = sequentialBreaks([0, 0, 0, 1, 5, 10, 50, 100, 1000], 7);
    expect(b[0]).toBeGreaterThan(0);
    expect(ascending(b)).toBe(true);
  });

  it('handles fewer values than classes, and ignores non-finite values', () => {
    const b = sequentialBreaks([1, 2, 3, Number.NaN, Number.POSITIVE_INFINITY], 7);
    expect(ascending(b)).toBe(true);
    expect(b.every((x) => x > 1 && x <= 3)).toBe(true);
    expect(sequentialBreaks([5])).toEqual([]);
  });

  it('quantile type 7', () => {
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(() => quantile([], 0.5)).toThrow(RangeError);
  });
});

describe('diverging breaks', () => {
  it('AgriClimate vector: six breaks, symmetric, neutral class at zero', () => {
    const d = divergingBreaks([-3, -1, 0, 2, 4]);
    expect(d).toHaveLength(6);
    expect(d[0]).toBeCloseTo(-(d[5] as number));
    expect(classify(0, d)).toBe(3);
  });

  it('AgriWorld property: negative arm mirrors the positive arm', () => {
    const d = divergingBreaks([-10, -5, -1, 1, 5, 10, 20]);
    const neg = d.filter((x) => x < 0).map(Math.abs).reverse();
    expect(neg).toEqual(d.filter((x) => x > 0));
  });

  it('returns a single zero break for no data', () => {
    expect(divergingBreaks([])).toEqual([0]);
  });
});

describe('classify and niceRound', () => {
  it('AgriWorld vectors', () => {
    expect(classify(5, [1, 10])).toBe(1);
    expect(classify(0.5, [1, 10])).toBe(0);
    expect(classify(10, [1, 10])).toBe(2);
    expect(niceRound(12345)).toBe(12000);
    expect(niceRound(0.0456)).toBeCloseTo(0.046);
  });

  it('AgriClimate vectors', () => {
    expect(niceRound(12345)).toBe(12000);
    expect(niceRound(0.01234)).toBeCloseTo(0.012);
    expect(niceRound(0)).toBe(0);
  });
});
