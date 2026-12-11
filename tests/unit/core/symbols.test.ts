// Proportional symbols (P-SH-05, R-STAT-05): area, never radius, is proportional to value, and no floor.
// Vectors after AgriWorld ee36c4a src/maps/WorldMap.tsx (sqrt(v / max) × 26), floor dropped.
import { describe, expect, it } from 'vitest';
import { isAmountUnit, symbolRadius } from '@/core';

describe('symbolRadius', () => {
  it('scales area with value: four times the value, twice the radius', () => {
    expect(symbolRadius(100, 100, 26)).toBe(26);
    expect(symbolRadius(25, 100, 26)).toBe(13);
    const a = symbolRadius(1, 400, 20) ?? 0;
    const b = symbolRadius(4, 400, 20) ?? 0;
    expect(b / a).toBeCloseTo(2);
  });

  it('has no minimum radius: a tiny value draws a tiny circle (AgriWorld drew 1.5 px, ZHE 3.5 px)', () => {
    expect(symbolRadius(1, 1_000_000, 26)).toBeCloseTo(0.026);
  });

  it('draws nothing for zero, negative, missing, or no positive maximum', () => {
    expect(symbolRadius(0, 100, 26)).toBeNull();
    expect(symbolRadius(-5, 100, 26)).toBeNull();
    expect(symbolRadius(null, 100, 26)).toBeNull();
    expect(symbolRadius(Number.NaN, 100, 26)).toBeNull();
    expect(symbolRadius(5, 0, 26)).toBeNull();
  });
});

describe('isAmountUnit', () => {
  it('amounts only: tonnes, hectares, head, numbers', () => {
    for (const u of ['t', 'ha', '1000 ha', 'An', '1000 An', 'No', 'million No', '1000 No']) expect(isAmountUnit(u)).toBe(true);
    for (const u of ['%', 'kg/ha', 'kg/cap', 'g/cap/d', 'kcal/cap/d', 'ha/cap', 'index (2015 = 100)', 'Int$ (PPP) per person per day', '°C']) {
      expect(isAmountUnit(u)).toBe(false);
    }
  });
});
