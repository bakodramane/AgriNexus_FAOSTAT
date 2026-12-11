// SDG 2 tracker (P-FS-07): change since each indicator's baseline, for the World and the selected area.
// Ported from Zero Hunger Explorer 57f67c3 `src/features/sdg/SdgTrackerView.tsx` (the five indicators,
// their baselines, and target texts), with two rules of this project:
//  - the baseline is the exact period id; when an area has no number in it, the row says so. The upstream
//    fallback to the first available period (`|| worldSeries[0]`) is removed, so a change is never
//    measured from another year than the one named;
//  - the tracker reports change only. It makes no claim that a target is met, on track, or off track,
//    and it does not colour a change as good or bad.
import {
  changeBetween,
  changeRuleFor,
  type ChangeRule,
  hasNumber,
  type Observation,
  type Period,
  type Series,
} from '@/core';

export interface SdgItem {
  /** Key of the item's code and target text in the i18n messages (`foodSecurity.sdg.items.<key>`). */
  key: 'i211' | 'i212' | 'i221' | 'i222' | 'i223';
  code: string;
  seriesId: string;
  /** Exact baseline period id; never replaced by another period. */
  baseline: string;
}

export const SDG_ITEMS: readonly SdgItem[] = [
  { key: 'i211', code: 'SDG 2.1.1', seriesId: 'faostat.fs.210041.6121', baseline: '2014-2016' },
  { key: 'i212', code: 'SDG 2.1.2', seriesId: 'faostat.fs.210091.6121', baseline: '2014-2016' },
  { key: 'i221', code: 'SDG 2.2.1', seriesId: 'unicef_jme.nutrition.NT_ANT_HAZ_NE2_MOD.PCNT', baseline: '2012' },
  { key: 'i222', code: 'SDG 2.2.2', seriesId: 'unicef_jme.nutrition.NT_ANT_WHZ_PO2_MOD.PCNT', baseline: '2012' },
  { key: 'i223', code: 'SDG 2.2.3', seriesId: 'faostat.fs.21043.6121', baseline: '2012' },
];

/** The World aggregate as FAOSTAT and the release name it; the first one the release carries is used. */
export const WORLD_GEO_IDS: readonly string[] = ['fao:5000', 'm49:001'];

export function worldGeoId(has: (geoId: string) => boolean): string | null {
  return WORLD_GEO_IDS.find(has) ?? null;
}

/** Why a row has no change. */
export type SdgReason =
  | 'baseline_not_in_release'
  | 'no_baseline'
  | 'baseline_without_number'
  | 'no_later'
  | 'latest_without_number';

export interface SdgRow {
  geoId: string;
  baseline: Observation | null;
  latest: Observation | null;
  change: number | null;
  reason: SdgReason | null;
}

/**
 * The change rule of a tracker item: percentage points, as all five are rates. A series with another
 * unit keeps its own rule (core `changeRuleFor`), so a unit change upstream can never turn into points.
 */
export const sdgRule = (series: Series): ChangeRule => changeRuleFor(series.unit.code);

/**
 * One area's row: its value in the exact baseline period and its latest value after it. Nothing is
 * filled: a missing or censored value gives no change and the reason.
 */
export function sdgRow(
  observations: readonly Observation[],
  geoId: string,
  baselineId: string,
  periodById: ReadonlyMap<string, Period>,
  rule: ChangeRule,
): SdgRow {
  const baselinePeriod = periodById.get(baselineId);
  const none = (reason: SdgReason, baseline: Observation | null = null, latest: Observation | null = null): SdgRow => ({
    geoId,
    baseline,
    latest,
    change: null,
    reason,
  });
  if (!baselinePeriod) return none('baseline_not_in_release');
  const own = observations.filter((o) => o.geo_id === geoId && Object.keys(o.dimensions ?? {}).length === 0);
  const baseline = own.find((o) => o.period_id === baselineId) ?? null;
  if (!baseline) return none('no_baseline');
  let latest: Observation | null = null;
  let latestStart = baselinePeriod.start;
  for (const o of own) {
    const p = periodById.get(o.period_id);
    if (p && p.start > latestStart) {
      latest = o;
      latestStart = p.start;
    }
  }
  if (!hasNumber(baseline)) return none('baseline_without_number', baseline, latest);
  if (!latest) return none('no_later', baseline);
  if (!hasNumber(latest)) return none('latest_without_number', baseline, latest);
  return { geoId, baseline, latest, change: changeBetween(baseline, latest, rule), reason: null };
}
