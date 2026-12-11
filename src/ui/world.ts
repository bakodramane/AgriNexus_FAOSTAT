// The World aggregate, shared by the SDG 2 tracker and the headline cards (M2-09, M2-10). Releases name it
// with FAOSTAT's area code or the M49 code; the first one a release carries is used.
import { type Observation, type Period } from '@/core';

export const WORLD_GEO_IDS: readonly string[] = ['fao:5000', 'm49:001'];

export function worldGeoId(has: (geoId: string) => boolean): string | null {
  return WORLD_GEO_IDS.find(has) ?? null;
}

/**
 * An area's latest observation without a breakdown, whatever its status: a censored or missing latest
 * value is shown as it is, never replaced by an earlier number.
 */
export function latestObservation(observations: readonly Observation[], geoId: string, periodById: ReadonlyMap<string, Period>): Observation | null {
  let latest: Observation | null = null;
  let start = '';
  let end = '';
  for (const o of observations) {
    if (o.geo_id !== geoId || Object.keys(o.dimensions ?? {}).length > 0) continue;
    const p = periodById.get(o.period_id);
    if (!p) continue;
    if (p.start > start || (p.start === start && p.end > end)) {
      latest = o;
      start = p.start;
      end = p.end;
    }
  }
  return latest;
}
