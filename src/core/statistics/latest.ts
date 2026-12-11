// An area's latest observation (M2-10 headline cards, M2-11 profile; R-PROF-02). The latest period as
// published, whatever its status: a censored or missing latest value is shown as it is, never replaced by
// an earlier number. Rows with a breakdown (sex, age) are left out: a card shows the total.
import type { Observation, Period } from '../contracts';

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
