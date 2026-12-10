// Period identity (R-STAT-01, R-CMP-02, M2-03). Two values are compared only when they describe the same
// period: a three-year window (2000-2002) never stands for one of its years, a census (census-2010) never
// stands for the calendar year 2010, and a month never stands for its year. Matching is by the whole
// period record, never by a label or a year read out of it.
import type { Period } from "../contracts";

export type PeriodMismatch = "different_period" | "different_kind";

/** Null when `a` and `b` are the same period, otherwise why they are not. */
export function periodMismatch(a: Period, b: Period): PeriodMismatch | null {
  if (
    a.frequency !== b.frequency ||
    a.window_years !== b.window_years ||
    a.calendar !== b.calendar
  ) {
    return "different_kind";
  }
  if (a.period_id !== b.period_id || a.start !== b.start || a.end !== b.end)
    return "different_period";
  return null;
}

export interface PeriodPairing<T> {
  /** Pairs of rows for the same geography and the same period. */
  pairs: [T, T][];
  /** Geographies with rows on both sides whose periods never match, with the reason. */
  unmatched: { geo_id: string; reason: PeriodMismatch }[];
}

/**
 * Pair two series' rows by geography and identical period. A geography whose rows exist on both sides
 * but only for periods of a different kind (annual against multi-year, say) is reported, not paired.
 * An unknown period id is never paired.
 */
export function pairByPeriod<T extends { geo_id: string; period_id: string }>(
  a: readonly T[],
  b: readonly T[],
  periods: ReadonlyMap<string, Period>,
): PeriodPairing<T> {
  const byGeo = new Map<string, T[]>();
  for (const row of b)
    byGeo.set(row.geo_id, [...(byGeo.get(row.geo_id) ?? []), row]);
  const pairs: [T, T][] = [];
  const reasons = new Map<string, PeriodMismatch>();
  const paired = new Set<string>();
  for (const left of a) {
    const pa = periods.get(left.period_id);
    for (const right of byGeo.get(left.geo_id) ?? []) {
      const pb = periods.get(right.period_id);
      const why = pa && pb ? periodMismatch(pa, pb) : "different_period";
      if (why === null) {
        pairs.push([left, right]);
        paired.add(left.geo_id);
      } else if (why === "different_kind" || !reasons.has(left.geo_id)) {
        reasons.set(left.geo_id, why);
      }
    }
  }
  const unmatched = [...reasons]
    .filter(([geo]) => !paired.has(geo))
    .map(([geo_id, reason]) => ({ geo_id, reason }))
    .sort((x, y) => x.geo_id.localeCompare(y.geo_id));
  return { pairs, unmatched };
}
