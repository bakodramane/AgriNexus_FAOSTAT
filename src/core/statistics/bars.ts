// Inline proportional bars in ranking tables (UX-08). Presentation geometry only: no statistic is made.
// A bar is a value as a share of the full table's largest value, so it does not change when the table is
// filtered or cut to its first rows. The rules, each tested:
//  - every number in the table must be 0 or more; one negative value (a change, an anomaly) means the table
//    has no bars at all, because a bar from zero cannot show a sign;
//  - every value must be in one unit; a table that mixes units has no bars, because one scale would compare
//    unlike things;
//  - a row without a number (missing, not reported, or a censored string such as "<2.5") gets no bar, and its
//    text is the caller's, verbatim; it does not take part in the maximum.

export interface BarInput {
  /** The row's number, or null where it has none (missing, or censored: never the bound). */
  value: number | null;
  /** The unit code the number is in. */
  unit: string;
}

/**
 * Widths as a share in [0, 1] of the largest value, row by row (null where the row has no number), or null
 * when the table must show no bars (a negative or non-finite number, mixed units, or no number at all).
 */
export function barShares(rows: readonly BarInput[]): (number | null)[] | null {
  const numbers = rows.filter((r): r is { value: number; unit: string } => r.value !== null);
  if (numbers.length === 0) return null;
  if (numbers.some((r) => !Number.isFinite(r.value) || r.value < 0)) return null;
  const first = (numbers[0] as { unit: string }).unit;
  if (numbers.some((r) => r.unit !== first)) return null;
  const max = Math.max(...numbers.map((r) => r.value));
  return rows.map((r) => (r.value === null ? null : max > 0 ? r.value / max : 0));
}
