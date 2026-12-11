// Vectors from AgriClimate Explorer frontend/tests/unit/stats.test.ts ("applies change rules",
// "returns null for zero or missing denominators"), AgriWorld tests/unit/stats.test.ts ("percent change
// and CAGR"), and Zero Hunger Explorer tests/unit/statistical_rules.test.ts ("computes pp change and
// guards against zero baseline"), at the SHAs pinned in docs/UPSTREAM_AUDIT.md.
import { describe, expect, it } from 'vitest';
import { cagr, change, changeBetween, changeRuleFor, changeUnit, safeRatio } from '@/core/statistics/change';
import { v } from './helpers';

describe('change rules (R-CMP-04)', () => {
  it('AgriClimate vectors', () => {
    expect(change(100, 150, 'percent')).toBeCloseTo(50);
    expect(change(0, 10, 'percent')).toBeNull();
    expect(change(-0.5, 0.5, 'percent')).toBeNull();
    expect(change(-0.5, 0.5, 'absolute')).toBeCloseTo(1);
    expect(change(10, 12, 'percentage_point')).toBeCloseTo(2);
    expect(changeUnit('percentage_point', '%')).toBe('pp');
    expect(changeUnit('percent', 't')).toBe('%');
    expect(changeUnit('absolute', '°C')).toBe('°C');
  });

  it('AgriWorld vectors', () => {
    expect(change(100, 110, 'percent')).toBeCloseTo(10);
    expect(change(0, 5, 'percent')).toBeNull();
    expect(change(null, 5, 'percent')).toBeNull();
    expect(cagr(100, 200, 10)).toBeCloseTo(7.177346, 5);
    expect(cagr(0, 10, 5)).toBeNull();
    expect(cagr(10, 20, 0)).toBeNull();
  });

  it('Zero Hunger vectors: pp change kept, relative change null on a zero base', () => {
    expect(change(10, 15, 'percentage_point')).toBe(5);
    expect(change(10, 15, 'percent')).toBe(50);
    expect(change(0, 5, 'percentage_point')).toBe(5);
    expect(change(0, 5, 'percent')).toBeNull();
  });

  it('rejects non-finite inputs', () => {
    expect(change(Number.NaN, 5, 'absolute')).toBeNull();
    expect(change(1, Number.POSITIVE_INFINITY, 'absolute')).toBeNull();
  });

  it('never computes change from a censored or missing value', () => {
    expect(changeBetween(v('censored', null, '<2.5'), v('observed', 5), 'percentage_point')).toBeNull();
    expect(changeBetween(v('observed', 5), v('missing', null), 'absolute')).toBeNull();
    expect(changeBetween(v('estimated', 4), v('observed', 5), 'percentage_point')).toBe(1);
  });

  it('safeRatio guards zero and missing denominators (AgriClimate vectors)', () => {
    expect(safeRatio(5, 0)).toBeNull();
    expect(safeRatio(null, 2)).toBeNull();
    expect(safeRatio(6, 3)).toBe(2);
    expect(safeRatio(6, 3, 100)).toBe(200);
  });
});

describe('change rule by unit (AgriClimate registry 91c7983)', () => {
  it('percentage points for %, absolute for signed units, relative for levels and indices', () => {
    // AgriClimate: agricultural_land_share (%), temperature_change (°C), precip_jjas_zscore (z),
    // precip_annual_spi (SPI), crop_production (t), crop_yield (t/ha), crop_area_harvested (ha).
    expect(changeRuleFor('%')).toBe('percentage_point');
    expect(changeRuleFor('°C')).toBe('absolute');
    expect(changeRuleFor('z')).toBe('absolute');
    expect(changeRuleFor('SPI')).toBe('absolute');
    expect(changeRuleFor('t')).toBe('percent');
    expect(changeRuleFor('t/ha')).toBe('percent');
    expect(changeRuleFor('ha')).toBe('percent');
    expect(changeRuleFor('index (2015 = 100)')).toBe('percent');
  });
});
