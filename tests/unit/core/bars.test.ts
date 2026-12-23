// Proportional bars (UX-08): each rule that keeps a table honest.
import { describe, expect, it } from 'vitest';
import { barShares } from '@/core';

const row = (value: number | null, unit = 't') => ({ value, unit });

describe('barShares', () => {
  it('scales each number to the largest of the whole table', () => {
    expect(barShares([row(200), row(100), row(0)])).toEqual([1, 0.5, 0]);
  });

  it('gives a row without a number no bar and leaves it out of the maximum', () => {
    // A censored string ("<2.5") and a missing value arrive here as null: no bound is used as a number.
    expect(barShares([row(10), row(null), row(5)])).toEqual([1, null, 0.5]);
  });

  it('draws no bar anywhere when one value is negative', () => {
    expect(barShares([row(10), row(-1), row(5)])).toBeNull();
  });

  it('draws no bar anywhere when the units are mixed', () => {
    expect(barShares([row(10, 't'), row(5, 'ha')])).toBeNull();
  });

  it('draws none for a number that is not finite, or when no row has a number', () => {
    expect(barShares([row(Number.NaN), row(1)])).toBeNull();
    expect(barShares([row(null), row(null)])).toBeNull();
    expect(barShares([])).toBeNull();
  });

  it('does not change when rows are hidden: the scale is a property of the full table', () => {
    const full = [row(80), row(40), row(20)];
    expect(barShares(full)?.[1]).toBe(0.5);
    // A caller that filtered first would get a different scale; the table passes the full list every time.
    expect(barShares(full.slice(1))?.[0]).toBe(1);
  });

  it('a table of zeros has bars of zero width, not a division by zero', () => {
    expect(barShares([row(0), row(0)])).toEqual([0, 0]);
  });
});
