// Checks of URL state against what a loaded release contains (R-UX-04). The release manifest
// arrives in M1-07/M1-08; until then, callers pass whatever catalogue they have.
import type { ViewState } from './model';
import type { UrlIssue } from './url';

/** What the loaded release offers. Each set may be undefined when not yet known. */
export interface StateCatalogue {
  geographies?: ReadonlySet<string>;
  periods?: ReadonlySet<string>;
  series?: ReadonlySet<string>;
  commodities?: ReadonlySet<string>;
}

/** Drop identifiers the release does not contain, reporting each one. */
export function validateAgainstCatalogue(state: ViewState, cat: StateCatalogue): { state: ViewState; issues: UrlIssue[] } {
  const issues: UrlIssue[] = [];
  const next: ViewState = { ...state, compare: [...state.compare] };
  const unknown = (set: ReadonlySet<string> | undefined, id: string | null) => id !== null && set !== undefined && !set.has(id);

  if (unknown(cat.geographies, next.geography)) {
    next.geography = null;
    issues.push({ key: 'geography', reason: 'invalid_value' });
  }
  if (unknown(cat.geographies, next.partner)) {
    next.partner = null;
    issues.push({ key: 'pt', reason: 'invalid_value' });
  }
  if (cat.geographies && next.compare.some((g) => !cat.geographies?.has(g))) {
    next.compare = [];
    issues.push({ key: 'cmp', reason: 'invalid_value' });
  }
  if (unknown(cat.periods, next.period)) {
    next.period = null;
    issues.push({ key: 'p', reason: 'invalid_value' });
  }
  if (unknown(cat.series, next.indicator)) {
    next.indicator = null;
    issues.push({ key: 'i', reason: 'invalid_value' });
  }
  if (unknown(cat.series, next.catalogueSeries)) {
    next.catalogueSeries = null;
    issues.push({ key: 'series', reason: 'invalid_value' });
  }
  if (next.splitMap) {
    const split = { ...next.splitMap };
    if (unknown(cat.series, split.indicator)) {
      next.splitMap = null;
      issues.push({ key: 'i2', reason: 'invalid_value' });
    } else {
      if (unknown(cat.geographies, split.geography)) {
        split.geography = null;
        issues.push({ key: 'g2', reason: 'invalid_value' });
      }
      if (unknown(cat.periods, split.period)) {
        split.period = null;
        issues.push({ key: 'p2', reason: 'invalid_value' });
      }
      next.splitMap = split;
    }
  }
  if (next.scatter) {
    const badX = unknown(cat.series, next.scatter.x);
    const badY = unknown(cat.series, next.scatter.y);
    if (badX) issues.push({ key: 'sx', reason: 'invalid_value' });
    if (badY) issues.push({ key: 'sy', reason: 'invalid_value' });
    if (badX || badY) next.scatter = null;
  }
  if (unknown(cat.commodities, next.commodity)) {
    next.commodity = null;
    issues.push({ key: 'c', reason: 'invalid_value' });
  }
  return { state: next, issues };
}

export type ReleasePinStatus = 'unpinned' | 'current' | 'older_available' | 'unavailable';

/**
 * How a link's release pin relates to the loaded release. "older_available": the pinned release
 * is still published but is not the one loaded; "unavailable": it is not published (warn the reader).
 */
export function releasePinStatus(pin: string | null, loaded: string, published: ReadonlySet<string>): ReleasePinStatus {
  if (pin === null) return 'unpinned';
  if (pin === loaded) return 'current';
  return published.has(pin) ? 'older_available' : 'unavailable';
}
