// An area's latest observation (M2-10 headline cards, M2-11 profile; R-PROF-02). The latest period as
// published, whatever its status: a censored or missing latest value is shown as it is, never replaced by
// an earlier number. Rows with an unfixed breakdown (sex, age) are left out, while series whose contract
// fixes a single dimension value (such as GT emissions `source: '3050'`) match that fixed set (M4-07).
import type { Observation, Period, Series } from '../contracts';

const EMPTY_DIMS: Readonly<Record<string, string>> = {};

/**
 * Single-valued dimensions fixed on the series itself (for example `{ source: '3050' }` on FAOSTAT GT).
 * Multi-valued breakdown dimensions are omitted so rows carrying them are still filtered out.
 */
export function fixedDimensions(series: Pick<Series, 'dimensions'> | undefined): Readonly<Record<string, string>> {
  const dims = series?.dimensions ?? [];
  if (dims.length === 0) return EMPTY_DIMS;
  const fixed: Record<string, string> = {};
  for (const d of dims) {
    if (d.values.length !== 1) return EMPTY_DIMS;
    fixed[d.name] = d.values[0] as string;
  }
  return fixed;
}

/** True when an observation's dimensions exactly match the series' fixed dimensions (empty by default). */
export function matchesFixedDimensions(
  observation: Pick<Observation, 'dimensions'>,
  fixed: Readonly<Record<string, string>> = EMPTY_DIMS,
): boolean {
  const actual = observation.dimensions ?? EMPTY_DIMS;
  const actualKeys = Object.keys(actual);
  const fixedKeys = Object.keys(fixed);
  if (actualKeys.length !== fixedKeys.length) return false;
  return fixedKeys.every((k) => actual[k] === fixed[k]);
}

export function latestObservation(
  observations: readonly Observation[],
  geoId: string,
  periodById: ReadonlyMap<string, Period>,
  fixed: Readonly<Record<string, string>> = EMPTY_DIMS,
): Observation | null {
  let latest: Observation | null = null;
  let start = '';
  let end = '';
  for (const o of observations) {
    if (o.geo_id !== geoId || !matchesFixedDimensions(o, fixed)) continue;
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
