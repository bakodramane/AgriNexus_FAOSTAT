// Change between two periods (R-CMP-04). Ported from AgriClimate Explorer frontend/src/utils/stats.ts
// (change, changeUnit, safeRatio), AgriWorld src/utils/stats.ts (percentChange, cagr), and Zero Hunger
// Explorer src/utils/formatters.ts (computeStatisticalChange), at the SHAs in docs/UPSTREAM_AUDIT.md.
// Upstream display rounding is not ported: core keeps full precision and formatting rounds.
import type { ValueFields } from '../contracts';
import { numericOrNull } from '../values';

/**
 * percent: relative change, only for a positive base (no division by zero, no sign flips).
 * percentage_point: difference of two rates. absolute: difference in the series unit.
 */
export type ChangeRule = 'percent' | 'percentage_point' | 'absolute';

function finite(x: number | null): x is number {
  return x !== null && Number.isFinite(x);
}

export function change(start: number | null, end: number | null, rule: ChangeRule): number | null {
  if (!finite(start) || !finite(end)) return null;
  if (rule === 'percent') return start > 0 ? (100 * (end - start)) / start : null;
  return end - start;
}

/** Change between two observed values; null unless both carry a number (censored values excluded). */
export function changeBetween(start: ValueFields, end: ValueFields, rule: ChangeRule): number | null {
  return change(numericOrNull(start), numericOrNull(end), rule);
}

/** Unit of a change: % for percent, pp for percentage points, else the series unit. */
export function changeUnit(rule: ChangeRule, unit: string): string {
  if (rule === 'percent') return '%';
  if (rule === 'percentage_point') return 'pp';
  return unit;
}

/** Compound annual growth rate (%) over `years` years; positive endpoints only. */
export function cagr(start: number | null, end: number | null, years: number): number | null {
  if (!finite(start) || !finite(end) || !(years > 0) || start <= 0 || end <= 0) return null;
  return ((end / start) ** (1 / years) - 1) * 100;
}

/** num / den × factor, or null for a missing or zero denominator. */
export function safeRatio(num: number | null, den: number | null, factor = 1): number | null {
  if (!finite(num) || !finite(den) || den === 0) return null;
  return (num / den) * factor;
}

/**
 * The change rule for a unit, as AgriClimate Explorer's indicator register assigns it (91c7983
 * config/indicators/registry.yml): percentage points for a share or rate in %, absolute change for
 * signed or baseline-relative units (°C, z-scores, SPI), and relative change (%) for levels and
 * indices, which `change` returns only for a positive start value.
 */
export function changeRuleFor(unitCode: string): ChangeRule {
  if (unitCode === '%') return 'percentage_point';
  if (SIGNED_UNITS.has(unitCode)) return 'absolute';
  return 'percent';
}

const SIGNED_UNITS: ReadonlySet<string> = new Set(['°C', 'z', 'SPI']);
