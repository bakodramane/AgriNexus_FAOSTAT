// Ranking (R-DATA-10, R-STAT-05). Ported from AgriClimate Explorer frontend/src/utils/stats.ts
// (competitionRank) and AgriWorld src/utils/stats.ts (competitionRanks, rankObservations).
import type { Geography, ValueFields } from '../contracts';
import { hasNumber } from '../values';

export interface Ranked<T> {
  row: T;
  rank: number;
  tied: boolean;
}

/** Standard competition ranking ("1224"): equal values share a rank. Descending by default. */
export function competitionRank<T>(rows: readonly T[], value: (r: T) => number, descending = true): Ranked<T>[] {
  const sorted = [...rows].sort((a, b) => (descending ? value(b) - value(a) : value(a) - value(b)));
  const out: Ranked<T>[] = [];
  sorted.forEach((row, i) => {
    const prev = out[i - 1];
    const rank = prev && value(prev.row) === value(row) ? prev.rank : i + 1;
    out.push({ row, rank, tied: false });
  });
  const counts = new Map<number, number>();
  for (const o of out) counts.set(o.rank, (counts.get(o.rank) ?? 0) + 1);
  for (const o of out) o.tied = (counts.get(o.rank) ?? 0) > 1;
  return out;
}

/** Countries and territories are ranked; aggregates, historical entities, and custom groups are not. */
export function isRankableGeography(g: Pick<Geography, 'geo_type'> | undefined): boolean {
  return g?.geo_type === 'country' || g?.geo_type === 'territory';
}

export interface RankResult<T> {
  ranked: Ranked<T & { numeric_value: number }>[];
  /** Rows left out, with the reason, so tables can disclose them. */
  excluded: { row: T; reason: 'not_numeric' | 'not_rankable_geography' }[];
}

/**
 * Rank observations of eligible geographies. Censored, suppressed, missing, and not-applicable values
 * are excluded, never ranked as zero.
 */
export function rankObservations<T extends ValueFields & { geo_id: string }>(
  rows: readonly T[],
  geographyOf: (geoId: string) => Pick<Geography, 'geo_type'> | undefined,
  descending = true,
): RankResult<T> {
  const eligible: (T & { numeric_value: number })[] = [];
  const excluded: RankResult<T>['excluded'] = [];
  for (const row of rows) {
    if (!isRankableGeography(geographyOf(row.geo_id))) excluded.push({ row, reason: 'not_rankable_geography' });
    else if (!hasNumber(row)) excluded.push({ row, reason: 'not_numeric' });
    else eligible.push(row);
  }
  return { ranked: competitionRank(eligible, (r) => r.numeric_value, descending), excluded };
}
