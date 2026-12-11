// Trade metrics (R-STAT-02; P-TR-04 to P-TR-08, logic). Ported from Food Trade Navigator src/metrics.ts at
// bc39137d9772739cc694b82c419ea639b6d44710 (Apache-2.0; NOTICE lists the port).
// Changes made while porting: formatted to this repository's style, explicit return types, and the doc
// comments below. The arithmetic is unchanged and the upstream tests run unchanged
// (tests/unit/core/trade-metrics.test.ts). What upstream left open (FTN audit §10: self-pairs in
// concentration, an unallocated figure, HHI scale and denominators) is closed in ./partners.ts, which wraps
// these functions rather than changing them.
//
// Scales: `share`, `growth`, `cagr`, `coverage`, `topThree`, `dependency`, `selfSufficiency`, and the
// relative mirror gap are percentages (0 to 100, and may exceed 100 where stated). `hhi` is on the 0 to 1
// scale, not 0 to 10,000. Missing is null, never zero.

/** 100 · value / total; null when either is missing, the value is negative, or the total is not positive. May exceed 100. */
export function share(value: number | null, total: number | null): number | null {
  return value === null || total === null || value < 0 || total <= 0 ? null : (100 * value) / total;
}

/** Exports minus imports, in the unit of both; null when either is missing. */
export function balance(exports: number | null, imports: number | null): number | null {
  return exports === null || imports === null ? null : exports - imports;
}

/** Percent change from `previous` to `current`; only for a positive previous and a non-negative current value. */
export function growth(current: number | null, previous: number | null): number | null {
  return current === null || previous === null || previous <= 0 || current < 0 ? null : (100 * (current - previous)) / previous;
}

/**
 * Compound annual growth rate in percent between two positive observations
 * separated by `years` elapsed calendar years. Undefined for nonpositive or missing endpoints.
 * (Upstream requires a whole number of years; `statistics/change.ts` `cagr` does not, so this one is not
 * re-exported from `src/core` under the same name.)
 */
export function cagr(start: number | null, end: number | null, years: number): number | null {
  return start === null || end === null || start <= 0 || end <= 0 || !Number.isInteger(years) || years <= 0
    ? null
    : 100 * ((end / start) ** (1 / years) - 1);
}

export interface SeriesGrowth {
  start: number | null;
  end: number | null;
  rate: number | null;
  /** Intermediate years with no numeric value: a rate spanning gaps is never presented as a complete series. */
  missing: number;
}

/**
 * CAGR across an annual series, from its first to its last numeric observation.
 * Reports the actual endpoints and how many intermediate years are missing, so a
 * rate spanning gaps is never presented as a complete series.
 */
export function seriesGrowth(series: { period: number; value: number | null }[]): SeriesGrowth {
  const observed = series.filter((row) => row.value !== null).sort((a, b) => a.period - b.period);
  const first = observed[0];
  const last = observed.at(-1);
  if (!first || !last || first.period === last.period) return { start: null, end: null, rate: null, missing: 0 };
  const present = new Set(observed.map((row) => row.period));
  let missing = 0;
  for (let period = first.period + 1; period < last.period; period++) if (!present.has(period)) missing++;
  return { start: first.period, end: last.period, rate: cagr(first.value, last.value, last.period - first.period), missing };
}

export interface Concentration {
  /** Sum of the numeric partner values passed in. */
  known: number;
  /** share(known, total): the identified share of the reported total, in percent; may exceed 100. */
  coverage: number | null;
  /** Σ (vᵢ / known)², 0 to 1. Denominator: the identified-partner sum. Null unless coverage is valid. */
  hhi: number | null;
  /** Top three partners' share of the reported total, in percent. Denominator: the reported total. */
  topThree: number | null;
}

/**
 * Conditional concentration: HHI and top-three share, only when identified partners cover between
 * `threshold` and 100 % of the reported total, their sum is positive, and no value is negative.
 */
export function concentration(values: (number | null)[], total: number | null, threshold = 90): Concentration {
  const numeric = values.filter((value): value is number => value !== null);
  const known = numeric.reduce((sum, value) => sum + value, 0);
  const ratio = numeric.length ? share(known, total) : null;
  // Remove floating-point roundoff at exact equality without hiding source discrepancies.
  const coverage = ratio !== null && Math.abs(ratio - 100) < 1e-9 ? 100 : ratio;
  const valid = coverage !== null && coverage >= threshold && coverage <= 100 && known > 0 && numeric.every((value) => value >= 0);
  return {
    known,
    coverage,
    hhi: valid ? numeric.reduce((sum, value) => sum + (value / known) ** 2, 0) : null,
    topThree: valid
      ? share(
          [...numeric]
            .sort((a, b) => b - a)
            .slice(0, 3)
            .reduce((a, b) => a + b, 0),
          total,
        )
      : null,
  };
}

export interface FoodRatios {
  /** Production + imports − exports (stock variation is not in the denominator). */
  supply: number | null;
  /** 100 · M / (P + M − X); above 100 is kept. */
  dependency: number | null;
  /** 100 · P / (P + M − X); above 100 is kept. */
  selfSufficiency: number | null;
}

/** Import dependency and self-sufficiency from compatible food-balance production, imports, and exports. */
export function foodRatios(production: number | null, imports: number | null, exports: number | null): FoodRatios {
  const supply = production === null || imports === null || exports === null ? null : production + imports - exports;
  const valid = supply !== null && supply > 0 && [production, imports, exports].every((value) => value !== null && value >= 0);
  return { supply, dependency: valid ? share(imports, supply) : null, selfSufficiency: valid ? share(production, supply) : null };
}

/** Static supplier-loss arithmetic: `reduction` % of `imports`, and that amount as a share of `total`. */
export function exposure(imports: number | null, reduction: number, total: number | null): { amount: number | null; share: number | null } {
  const amount =
    imports === null || imports < 0 || !Number.isFinite(reduction) || reduction < 0 || reduction > 100 ? null : (imports * reduction) / 100;
  return { amount, share: share(amount, total) };
}

/** USD per tonne from a value in 1000 USD and a quantity in tonnes of the same flow. */
export function unitValue(valueThousands: number | null, tonnes: number | null): number | null {
  return valueThousands === null || tonnes === null || valueThousands < 0 || tonnes <= 0 ? null : (1_000 * valueThousands) / tonnes;
}

/** |X − M| and the signed symmetric gap 200 · (X − M) / (X + M), in −200 to 200. Descriptive: never replaces a value. */
export function mirrorDiscrepancy(exports: number | null, imports: number | null): { absolute: number | null; relative: number | null } {
  if (exports === null || imports === null) return { absolute: null, relative: null };
  const absolute = Math.abs(exports - imports);
  const relative = exports >= 0 && imports >= 0 && exports + imports > 0 ? (200 * (exports - imports)) / (exports + imports) : null;
  return { absolute, relative };
}
