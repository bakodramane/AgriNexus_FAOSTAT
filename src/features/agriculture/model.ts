// Agriculture module model (R-MOD-01, R-STAT-05): which series and year to show, legend classes, map
// fills, table rows, and the trend of one area. Pure functions over the loaded release, so they are
// tested without a browser. Breaks come from core sequentialBreaks. A fixed scale takes them from
// every year, so a colour means the same amount in each year; the quantile scale uses the shown year
// only. Aggregates are never mapped and never shape the breaks.
import {
  classify,
  type Geography,
  hasNumber,
  type Observation,
  type Period,
  type Scale,
  sequentialBreaks,
  type Series,
} from '@/core';
import type { MapFill } from '@/geo';

/** Cereals, primary: production. The release's headline series when it has it. */
export const DEFAULT_SERIES = 'faostat.qcl.1717.5510';

/** Methods of config/derived.yaml with a name in the interface (R-BRAND-06). */
export const DERIVED_METHODS = ['share_of_world', 'per_capita', 'yield_recomputed', 'annual_mean_of_months'] as const;
export type DerivedMethod = (typeof DERIVED_METHODS)[number];

/** The method of a derived series, when the interface names it; null for published series. */
export function derivedMethod(series: Series): DerivedMethod | null {
  const id = series.derived_method_id;
  return (DERIVED_METHODS as readonly (string | null)[]).includes(id) ? (id as DerivedMethod) : null;
}

export const AGRICULTURE_DOMAINS: ReadonlySet<string> = new Set(['QCL']);

/** Geography types drawn on the map and used for breaks. */
const MAP_TYPES: ReadonlySet<Geography['geo_type']> = new Set(['country', 'territory', 'historical']);

export const isAreaType = (g: Geography | undefined): boolean => g !== undefined && MAP_TYPES.has(g.geo_type);

/** Series this module shows: crop and livestock production series that may be mapped. */
export function agricultureSeries(series: readonly Series[]): Series[] {
  return series.filter((s) => s.domain !== null && AGRICULTURE_DOMAINS.has(s.domain) && s.map_eligible);
}

/** The requested series if this module shows it; otherwise the default, otherwise the first. */
export function chooseSeries(requested: string | null, available: readonly Series[]): Series | null {
  return (
    available.find((s) => s.series_id === requested) ??
    available.find((s) => s.series_id === DEFAULT_SERIES) ??
    available[0] ??
    null
  );
}

/** Periods with at least one number for an area (not an aggregate), latest first. */
export function periodsWithValues(
  observations: readonly Observation[],
  geoById: ReadonlyMap<string, Geography>,
  periodById: ReadonlyMap<string, Period>,
): Period[] {
  const ids = new Set<string>();
  for (const o of observations) if (hasNumber(o) && isAreaType(geoById.get(o.geo_id))) ids.add(o.period_id);
  return [...ids]
    .map((id) => periodById.get(id))
    .filter((p): p is Period => p !== undefined)
    .sort((a, b) => b.start.localeCompare(a.start) || b.end.localeCompare(a.end));
}

export interface PeriodChoice {
  period: Period | null;
  /** The requested period, when it was set but has no values for this series. */
  unavailable: string | null;
}

export function choosePeriod(requested: string | null, available: readonly Period[]): PeriodChoice {
  const match = requested ? available.find((p) => p.period_id === requested) : undefined;
  if (match) return { period: match, unavailable: null };
  return { period: available[0] ?? null, unavailable: requested };
}

export interface Classes {
  /** Ascending thresholds; class i holds values from breaks[i-1] (included) to breaks[i] (excluded). */
  breaks: number[];
  /** Number of classes, 0 when there is nothing to colour. */
  count: number;
  min: number | null;
  max: number | null;
}

/** Legend classes for the shown year; see the file header for the two scales. */
export function mapClasses(
  observations: readonly Observation[],
  period: string,
  scale: Scale,
  geoById: ReadonlyMap<string, Geography>,
  maxClasses: number,
): Classes {
  const values: number[] = [];
  for (const o of observations) {
    if (!hasNumber(o) || !isAreaType(geoById.get(o.geo_id))) continue;
    if (scale === 'quantile' && o.period_id !== period) continue;
    values.push(o.numeric_value);
  }
  if (values.length === 0) return { breaks: [], count: 0, min: null, max: null };
  const breaks = sequentialBreaks(values, maxClasses);
  return { breaks, count: breaks.length + 1, min: Math.min(...values), max: Math.max(...values) };
}

/**
 * Fill of each area with an observation in the period. A number gets its class; an observation
 * without one (missing, suppressed, not applicable, censored) is "reported" and hatched. Areas with
 * no observation get no entry and show as "No data".
 */
export function mapFills(
  observations: readonly Observation[],
  period: string,
  classes: Classes,
  geoById: ReadonlyMap<string, Geography>,
): Map<string, MapFill> {
  const fills = new Map<string, MapFill>();
  for (const o of observations) {
    if (o.period_id !== period || !isAreaType(geoById.get(o.geo_id))) continue;
    fills.set(o.geo_id, hasNumber(o) ? { kind: 'class', index: classify(o.numeric_value, classes.breaks) } : { kind: 'reported' });
  }
  return fills;
}

export type AreaFilter = 'areas' | 'aggregates';

export interface TableRow {
  observation: Observation;
  geography: Geography;
}

/**
 * Rows of the table for one period: numbers from largest to smallest, then observations without a
 * number, by name. Missing values are never ranked as zero.
 */
export function tableRows(
  observations: readonly Observation[],
  period: string,
  filter: AreaFilter,
  geoById: ReadonlyMap<string, Geography>,
  compare: (a: string, b: string) => number,
  nameOf: (g: Geography) => string,
): TableRow[] {
  const rows: TableRow[] = [];
  for (const o of observations) {
    const g = geoById.get(o.geo_id);
    if (o.period_id !== period || !g) continue;
    if ((filter === 'areas') !== isAreaType(g)) continue;
    rows.push({ observation: o, geography: g });
  }
  return rows.sort((a, b) => {
    const an = hasNumber(a.observation);
    const bn = hasNumber(b.observation);
    if (an && bn) return (b.observation.numeric_value as number) - (a.observation.numeric_value as number) || compare(nameOf(a.geography), nameOf(b.geography));
    if (an !== bn) return an ? -1 : 1;
    return compare(nameOf(a.geography), nameOf(b.geography));
  });
}

/** Areas with an observation in the period that the boundary file cannot show. */
export function unmappedAreas(
  observations: readonly Observation[],
  period: string,
  mapped: ReadonlySet<string>,
  geoById: ReadonlyMap<string, Geography>,
): Geography[] {
  const out = new Map<string, Geography>();
  for (const o of observations) {
    const g = geoById.get(o.geo_id);
    if (o.period_id === period && isAreaType(g) && !mapped.has(o.geo_id) && g) out.set(g.geo_id, g);
  }
  return [...out.values()];
}

/** Observations of one geography in period order (oldest first). */
export function trend(observations: readonly Observation[], geoId: string, periodById: ReadonlyMap<string, Period>): { observation: Observation; period: Period }[] {
  return observations
    .filter((o) => o.geo_id === geoId)
    .map((o) => ({ observation: o, period: periodById.get(o.period_id) }))
    .filter((r): r is { observation: Observation; period: Period } => r.period !== undefined)
    .sort((a, b) => a.period.start.localeCompare(b.period.start) || a.period.end.localeCompare(b.period.end));
}
