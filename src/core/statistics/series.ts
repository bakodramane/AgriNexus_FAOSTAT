// Series helpers. Ported from AgriWorld src/utils/stats.ts (topShare, indexToBase, mixedPeriods).
// Fix while porting: upstream topShare counted null values as 0; here any non-numeric value among the
// top rows makes the share unavailable (missing is not zero, R-DATA-10).

/** Share (%) of the first `n` rows in a positive total; null if a counted value is missing. */
export function topShare(values: readonly (number | null)[], total: number | null, n: number): number | null {
  if (total === null || !Number.isFinite(total) || total <= 0 || n <= 0) return null;
  const top = values.slice(0, n);
  if (top.some((v) => v === null || !Number.isFinite(v))) return null;
  return ((top as number[]).reduce((a, b) => a + b, 0) / total) * 100;
}

/**
 * Index series to 100 at the first position where every series has a positive value.
 * Returns null when no such common base exists; never interpolates.
 */
export function indexToBase(
  seriesList: readonly (readonly (number | null)[])[],
): { baseIndex: number; indexed: (number | null)[][] } | null {
  if (!seriesList.length) return null;
  const n = Math.min(...seriesList.map((s) => s.length));
  for (let i = 0; i < n; i++) {
    if (seriesList.every((s) => typeof s[i] === 'number' && (s[i] as number) > 0)) {
      return {
        baseIndex: i,
        indexed: seriesList.map((s) => s.map((v) => (v === null ? null : (v / (s[i] as number)) * 100))),
      };
    }
  }
  return null;
}

/** Whether rows come from more than one reference period (for "latest available" legends). */
export function mixedPeriods(rows: readonly { period_id: string }[]): { mixed: boolean; periods: string[] } {
  const periods = [...new Set(rows.map((r) => r.period_id))].sort();
  return { mixed: periods.length > 1, periods };
}
