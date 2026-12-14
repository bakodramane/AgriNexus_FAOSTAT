// Correlation on matched observations (R-CMP-03). Ported from AgriClimate Explorer
// frontend/src/utils/stats.ts (pearson, ranks, spearman, MIN_PAIRS_FOR_CORRELATION). Matching and
// exclusion reporting are new: only pairs where both values carry a number are used.
import type { ValueFields } from '../contracts';
import { hasNumber } from '../values';

export const MIN_PAIRS_FOR_CORRELATION = 10;

export function pearson(xs: readonly number[], ys: readonly number[]): number | null {
  const n = xs.length;
  if (n !== ys.length || n < 3) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    const dx = (xs[i] as number) - mx;
    const dy = (ys[i] as number) - my;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  if (sxx === 0 || syy === 0) return null;
  return sxy / Math.sqrt(sxx * syy);
}

/** Average ranks (ties share the mean rank), 1-based. */
export function averageRanks(values: readonly number[]): number[] {
  const order = values.map((_, i) => i).sort((a, b) => (values[a] as number) - (values[b] as number));
  const r = new Array<number>(values.length);
  let i = 0;
  while (i < order.length) {
    let j = i;
    while (j + 1 < order.length && values[order[j + 1] as number] === values[order[i] as number]) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) r[order[k] as number] = avg;
    i = j + 1;
  }
  return r;
}

export function spearman(xs: readonly number[], ys: readonly number[]): number | null {
  if (xs.length !== ys.length || xs.length < 3) return null;
  return pearson(averageRanks(xs), averageRanks(ys));
}

export type ExclusionReason =
  | 'x_missing'
  | 'y_missing'
  | 'x_censored'
  | 'y_censored'
  | 'x_not_numeric'
  | 'y_not_numeric'
  | 'aggregate'
  | 'historical_outside_validity'
  | 'non_country'
  | 'period_mismatch';

export interface CorrelationResult {
  method: 'pearson' | 'spearman';
  /** null when fewer than MIN_PAIRS_FOR_CORRELATION pairs, or when a variable is constant. */
  r: number | null;
  n: number;
  excluded: { key: string; reason: ExclusionReason }[];
}

/**
 * Correlate two variables keyed by geography (same matched period, chosen by the caller). Pairs are
 * used only when both values carry a number; every other key is reported with its reason.
 */
export function correlate(
  x: ReadonlyMap<string, ValueFields>,
  y: ReadonlyMap<string, ValueFields>,
  method: 'pearson' | 'spearman',
): CorrelationResult {
  const xs: number[] = [];
  const ys: number[] = [];
  const excluded: CorrelationResult['excluded'] = [];
  const keys = [...new Set([...x.keys(), ...y.keys()])].sort();
  for (const key of keys) {
    const a = x.get(key);
    const b = y.get(key);
    if (!a) excluded.push({ key, reason: 'x_missing' });
    else if (!b) excluded.push({ key, reason: 'y_missing' });
    else if (!hasNumber(a)) excluded.push({ key, reason: 'x_not_numeric' });
    else if (!hasNumber(b)) excluded.push({ key, reason: 'y_not_numeric' });
    else {
      xs.push(a.numeric_value);
      ys.push(b.numeric_value);
    }
  }
  const n = xs.length;
  const r = n < MIN_PAIRS_FOR_CORRELATION ? null : method === 'pearson' ? pearson(xs, ys) : spearman(xs, ys);
  return { method, r, n, excluded };
}
