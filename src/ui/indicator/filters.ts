// The filters of the indicator view, counted for the "Filters (n)" button (UX-10).
import type { Scale, ViewState } from '@/core';

export interface FilterDefaults {
  /** The scale the page uses when the link names none. */
  scale: Scale;
  /** The series the module opens on; null where it has none. */
  series: string | null;
}

/**
 * Rule: one for each of these that differs from the page's default, so a page opened with no link
 * parameters counts 0.
 *  - series: the series shown is not the module's default series (a link that names the default series
 *    counts 0, like a link that names none);
 *  - show: `view.changeFrom` is set (the "change between two periods" view; its start period is part of it);
 *  - scale: `view.scale` is set and is not the scale the page uses by default;
 *  - map: `view.mapMode` is not 'choropleth'.
 * The period slider is not a filter: it moves along the data and has its own "latest" button.
 */
export function activeFilterCount(view: Pick<ViewState, 'changeFrom' | 'scale' | 'mapMode'>, shownSeries: string, defaults: FilterDefaults): number {
  let n = 0;
  if (defaults.series !== null && shownSeries !== defaults.series) n += 1;
  if (view.changeFrom !== null) n += 1;
  if (view.scale !== null && view.scale !== defaults.scale) n += 1;
  if (view.mapMode !== 'choropleth') n += 1;
  return n;
}
