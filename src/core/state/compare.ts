// The comparison set (R-UX-02, P-AG-08) and what a module switch keeps (R-UX-03). Pure functions of the
// view state: the shell and the modules call them, and the URL carries their result.
//
// A comparison set holds 2 to 5 distinct geographies, as the URL requires. While a reader builds one, the
// first pick is the selected area (`geography`): adding a second area makes the set, and removing all
// but one returns that one to the selected area. So no pick is ever held outside the link.
import { COMPARE_MAX, COMPARE_MIN, type ModuleId, type ViewState } from './model';

/** The areas being compared, in order: the set, or the selected area alone while the set is built. */
export function comparePicks(state: Pick<ViewState, 'compare' | 'geography'>): string[] {
  if (state.compare.length >= COMPARE_MIN) return [...state.compare];
  return state.geography ? [state.geography] : [];
}

export type CompareChange = { ok: true; patch: Partial<ViewState> } | { ok: false; reason: 'already_in' | 'full' };

/** Add an area to the comparison. Refused when it is already in, or the set has five. */
export function addToCompare(state: Pick<ViewState, 'compare' | 'geography'>, geoId: string): CompareChange {
  const picks = comparePicks(state);
  if (picks.includes(geoId)) return { ok: false, reason: 'already_in' };
  if (picks.length >= COMPARE_MAX) return { ok: false, reason: 'full' };
  if (picks.length === 0) return { ok: true, patch: { geography: geoId } };
  return { ok: true, patch: { compare: [...picks, geoId] } };
}

/** Remove an area. A set left with one area becomes the selected area again. */
export function removeFromCompare(state: Pick<ViewState, 'compare' | 'geography'>, geoId: string): Partial<ViewState> {
  const left = comparePicks(state).filter((g) => g !== geoId);
  if (left.length >= COMPARE_MIN) return { compare: left };
  return { compare: [], geography: left[0] ?? null };
}

/** View settings a module switch can reset, each named to the reader. */
export type ResetKey = 'indicator';

export interface ModuleSwitch {
  state: ViewState;
  reset: ResetKey[];
}

/**
 * Move to another module, keeping what it can use: language, release, area, comparison set, period,
 * and display settings always carry over. The indicator carries over when the target module shows it,
 * or does not pick indicators by module; otherwise it is reset and reported, never replaced silently.
 * `shows(seriesId, module)` is undefined while the release is unknown: then nothing is reset.
 */
export function switchModule(
  state: ViewState,
  to: ModuleId,
  shows: (seriesId: string, module: ModuleId) => boolean | undefined,
): ModuleSwitch {
  const next: ViewState = { ...state, compare: [...state.compare], module: to };
  if (to !== state.module && state.preset) {
    next.preset = null;
    next.splitMap = null;
    next.changeFrom = null;
  }
  if (to !== 'compare' && state.scatter) {
    next.scatter = null;
  }
  if (to !== 'compare' && state.story) {
    next.story = null;
    next.storyReduction = null;
  }
  if (to !== 'catalogue') {
    next.catalogue = null;
    next.catalogueSeries = null;
  }
  if (to === state.module || state.indicator === null) return { state: next, reset: [] };
  if (shows(state.indicator, to) === false) {
    next.indicator = null;
    return { state: next, reset: ['indicator'] };
  }
  return { state: next, reset: [] };
}
