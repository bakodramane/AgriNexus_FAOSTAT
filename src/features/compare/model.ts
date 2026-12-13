// Aligned trends for a comparison (M2-10, P-AG-08). Pure: from one series' observations and the areas
// picked, the periods any of them reports, in order, and each area's observation in each period. Nothing
// is filled: an area without an observation in a period has none, and a value without a number (censored,
// missing, suppressed, not applicable) is a gap in the chart and keeps its text in the table.
import { compareSeries, hasNumber, matchesFixedDimensions, numericOrNull, type Observation, type Period, type Series, type SeriesComparison } from '@/core';
import { type IndicatorModule, moduleSeries } from '@/ui';

export interface CompareGrid {
  periods: Period[];
  /** geo id → period id → observation. */
  cells: Map<string, Map<string, Observation>>;
}

export function compareGrid(
  observations: readonly Observation[],
  picks: readonly string[],
  periodById: ReadonlyMap<string, Period>,
  fixed?: Readonly<Record<string, string>>,
): CompareGrid {
  const wanted = new Set(picks);
  const cells = new Map<string, Map<string, Observation>>(picks.map((g) => [g, new Map()]));
  const periods = new Map<string, Period>();
  for (const o of observations) {
    if (!wanted.has(o.geo_id) || !matchesFixedDimensions(o, fixed)) continue;
    const p = periodById.get(o.period_id);
    if (!p) continue;
    cells.get(o.geo_id)?.set(o.period_id, o);
    periods.set(p.period_id, p);
  }
  const ordered = [...periods.values()].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  return { periods: ordered, cells };
}

/** The number to plot, or null for a gap. */
export const plotted = (o: Observation | undefined): number | null => (o && hasNumber(o) ? numericOrNull(o) : null);

/** Picked areas with no observation at all in the series. */
export const withoutValues = (grid: CompareGrid): string[] => [...grid.cells].filter(([, m]) => m.size === 0).map(([g]) => g);

/** Series a comparison can show: those of the indicator modules, each once (trade from M3-10, climate from M4-07). */
export function compareGroups(series: readonly Series[]): { module: IndicatorModule; series: Series[] }[] {
  const seen = new Set<string>();
  return (['agriculture', 'food_security', 'trade', 'climate'] as const).map((module) => ({
    module,
    series: moduleSeries(series, module).filter((s) => !seen.has(s.series_id) && seen.add(s.series_id)),
  }));
}

export function splitMapComparison(left: Series, right: Series): SeriesComparison {
  const result = compareSeries(left, right);
  if (result.kind === 'blocked') return result;
  return left.series_id === right.series_id && result.kind === 'shared_scale'
    ? result
    : { kind: 'independent_legends' };
}

/** Match the actual period IDs, including the calendar and reference interval they identify. */
export function commonMapPeriods(left: readonly Period[], right: readonly Period[]): Period[] {
  const ids = new Set(right.map((p) => p.period_id));
  return left.filter((p) => ids.has(p.period_id));
}

/** This explicit pairing is only for calendar-year yield beside meteorological-year ET. */
export function temperatureYieldPeriods(yieldPeriods: readonly Period[], temperaturePeriods: readonly Period[]) {
  const temperatureByYear = new Map(
    temperaturePeriods.filter((p) => p.frequency === 'annual' && p.calendar === 'meteorological_year')
      .map((p) => [p.end.slice(0, 4), p]),
  );
  return yieldPeriods.flatMap((yieldPeriod) => {
    if (yieldPeriod.frequency !== 'annual' || yieldPeriod.calendar !== 'gregorian') return [];
    const year = yieldPeriod.end.slice(0, 4);
    const temperaturePeriod = temperatureByYear.get(year);
    return temperaturePeriod ? [{ year, yieldPeriod, temperaturePeriod }] : [];
  }).sort((a, b) => a.year.localeCompare(b.year));
}

export function temperatureYieldRows(
  yieldObservations: readonly Observation[], temperatureObservations: readonly Observation[],
  geography: string, periods: ReadonlyMap<string, Period>,
) {
  const observationsByPeriod = (rows: readonly Observation[]) => new Map(
    rows.filter((o) => o.geo_id === geography).map((o) => [o.period_id, o]),
  );
  const y = observationsByPeriod(yieldObservations);
  const t = observationsByPeriod(temperatureObservations);
  const cataloguePeriods = (ids: Iterable<string>) => [...ids].flatMap((id) => {
    const period = periods.get(id);
    return period ? [period] : [];
  });
  return temperatureYieldPeriods(cataloguePeriods(y.keys()), cataloguePeriods(t.keys())).map((row) => ({
    ...row,
    yieldObservation: y.get(row.yieldPeriod.period_id),
    temperatureObservation: t.get(row.temperaturePeriod.period_id),
  }));
}
