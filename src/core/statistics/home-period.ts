// The period the map-first home opens on (UX-06, D-150, D-153). Pure: from the observations a series holds,
// it counts the areas with a number in each period and picks the latest period whose count is close to the
// series' best. No year is named anywhere: the answer comes from the release's own data, and a series with
// no such period has no answer (null), which the caller reports; it never falls back to another series.
import type { Observation, Period } from "../contracts";
import { hasNumber } from "../values";

/**
 * Share of the series' largest area count that a period must reach to count as well covered
 * (D-153, an implementation choice shown to the owner): 90 per cent.
 */
export const GOOD_COVERAGE_SHARE = 0.9;

/** Distinct areas with a numeric value in each period; `isArea` says which geographies are areas (not aggregates). */
export function areaCountsByPeriod(
  observations: readonly Observation[],
  isArea: (geoId: string) => boolean,
): Map<string, number> {
  const areas = new Map<string, Set<string>>();
  for (const o of observations) {
    if (!hasNumber(o) || !isArea(o.geo_id)) continue;
    let set = areas.get(o.period_id);
    if (!set) areas.set(o.period_id, (set = new Set()));
    set.add(o.geo_id);
  }
  return new Map([...areas].map(([id, set]) => [id, set.size]));
}

/**
 * The latest of `periods` (oldest first, as the slider lists them) whose area count is at least `share` of
 * the largest count among them; null when there are no counts. `counts` is `areaCountsByPeriod`.
 */
export function latestWellCoveredPeriod(
  periods: readonly Period[],
  counts: ReadonlyMap<string, number>,
  share: number = GOOD_COVERAGE_SHARE,
): Period | null {
  let best = 0;
  for (const p of periods) best = Math.max(best, counts.get(p.period_id) ?? 0);
  if (best === 0) return null;
  for (let i = periods.length - 1; i >= 0; i--) {
    const p = periods[i] as Period;
    if ((counts.get(p.period_id) ?? 0) >= share * best) return p;
  }
  return null;
}
