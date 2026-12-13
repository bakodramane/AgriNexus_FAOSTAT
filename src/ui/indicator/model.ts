// Indicator view model (M2-07; R-UX-02, R-UX-05, R-STAT-05; P-SH-04, P-SH-08): which series a module
// offers and how the picker groups them, which period is shown, what the map colours, the legend's
// notes, the table rows, and the trend of one area with its bounds. Pure functions over the loaded
// release, so they are tested without a browser. Moved from the agriculture module so that every module
// shows its series the same way.
//
// Classes: sequential quantile breaks from core, or, when the values in scope lie on both sides of
// zero, symmetric diverging breaks with a neutral class around zero (zero-centred, R-STAT-05). A fixed
// scale takes the breaks from every period, so a colour means the same amount in each one; the quantile
// scale uses the shown period only. Aggregates are never mapped and never shape the breaks.
//
// Survey series (one period per survey, different in each area) cannot be mapped by one period id: the
// map shows each area's latest survey, and the legend says that the periods differ (mixed periods).
import {
  classify,
  type SeriesGrowth,
  seriesGrowth,
  divergingBreaks,
  type Geography,
  hasNumber,
  mixedPeriods,
  type Observation,
  type Period,
  type Scale,
  sequentialBreaks,
  type Series,
} from '@/core';
import type { MapFill } from '@/geo/palette';

/** Modules whose series this view shows; a series belongs to a module through its themes. */
export type IndicatorModule = 'agriculture' | 'food_security' | 'trade' | 'climate';

/** Cereals, primary: production. The agriculture module's headline series when the release has it. */
export const DEFAULT_SERIES: Partial<Record<IndicatorModule, string>> = {
  agriculture: 'faostat.qcl.1717.5510',
  food_security: 'faostat.fs.210041.6121',
  trade: 'faostat.tcl.15.5610',
  climate: 'faostat.et.7020.7271',
};

/** Methods of config/derived.yaml with a name in the interface (R-BRAND-06). */
export const DERIVED_METHODS = ['share_of_world', 'per_capita', 'yield_recomputed', 'annual_mean_of_months', 'trade_balance', 'unit_value'] as const;
export type DerivedMethod = (typeof DERIVED_METHODS)[number];

/** The method of a derived series, when the interface names it; null for published series. */
export function derivedMethod(series: Series): DerivedMethod | null {
  const id = series.derived_method_id;
  return (DERIVED_METHODS as readonly (string | null)[]).includes(id) ? (id as DerivedMethod) : null;
}

/** Geography types drawn on the map and used for breaks. */
const MAP_TYPES: ReadonlySet<Geography['geo_type']> = new Set(['country', 'territory', 'historical']);

export const isAreaType = (g: Geography | undefined): boolean => g !== undefined && MAP_TYPES.has(g.geo_type);

export type Theme = NonNullable<Series['themes']>[number];

/** Themes of a series in one module (theme ids start with the module). */
export function moduleThemes(series: Series, module: IndicatorModule): Theme[] {
  return (series.themes ?? []).filter((t) => t.id.startsWith(`${module}.`));
}

/** Series a module shows: mappable series with a theme in the module. */
export function moduleSeries(series: readonly Series[], module: IndicatorModule): Series[] {
  return series.filter((s) => s.map_eligible && moduleThemes(s, module).length > 0);
}

export interface ItemGroup {
  /** Item code, or the series id when a series has no item. */
  key: string;
  label: string;
  series: Series[];
}

export interface ThemeGroup {
  theme: Theme;
  items: ItemGroup[];
}

/**
 * The picker's groups: themes in register order, then items by name, then the series of each item by
 * name with published series before derived ones. A series in two themes of the module appears in both.
 */
export function themeGroups(
  series: readonly Series[],
  module: IndicatorModule,
  lang: 'en' | 'fr',
  compare: (a: string, b: string) => number,
): ThemeGroup[] {
  const byTheme = new Map<string, { theme: Theme; items: Map<string, ItemGroup> }>();
  for (const s of moduleSeries(series, module)) {
    for (const theme of moduleThemes(s, module)) {
      const entry = byTheme.get(theme.id) ?? { theme, items: new Map<string, ItemGroup>() };
      byTheme.set(theme.id, entry);
      const key = s.item.code;
      const item = entry.items.get(key) ?? { key, label: s.item.label[lang], series: [] };
      entry.items.set(key, item);
      item.series.push(s);
    }
  }
  const derivedLast = (a: Series, b: Series) => Number(a.provenance_class === 'derived') - Number(b.provenance_class === 'derived');
  return [...byTheme.values()]
    .sort((a, b) => a.theme.order - b.theme.order || a.theme.id.localeCompare(b.theme.id))
    .map(({ theme, items }) => ({
      theme,
      items: [...items.values()]
        .sort((a, b) => compare(a.label, b.label))
        .map((g) => ({ ...g, series: g.series.sort((a, b) => derivedLast(a, b) || compare(a.label[lang], b.label[lang])) })),
    }));
}

/** The theme a series is shown under: the requested one if the series has it, else its first. */
export function chooseTheme(series: Series, module: IndicatorModule, requested: string | null): Theme | null {
  const themes = moduleThemes(series, module);
  return themes.find((t) => t.id === requested) ?? themes[0] ?? null;
}

/** The requested series if this module shows it; otherwise the module's default, otherwise the first. */
export function chooseSeries(requested: string | null, available: readonly Series[], module: IndicatorModule): Series | null {
  const fallback = DEFAULT_SERIES[module];
  return (
    available.find((s) => s.series_id === requested) ??
    available.find((s) => s.series_id === fallback) ??
    available[0] ??
    null
  );
}

/** Each area's latest survey stands for the series: periods differ between areas. */
export const showsLatestPerArea = (series: Series): boolean => series.period_frequency === 'survey';

const byStart = (a: Period, b: Period) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end);

/** A published value with information: a number, or a censored value such as `<2.5`. */
export const isInformative = (o: Observation): boolean => hasNumber(o) || o.status === 'censored';

/**
 * Periods with at least one informative value for an area (not an aggregate), oldest first (the
 * slider's order). A period where every area is below a threshold (`<2.5`) is still a period to show.
 */
export function periodsWithValues(
  observations: readonly Observation[],
  geoById: ReadonlyMap<string, Geography>,
  periodById: ReadonlyMap<string, Period>,
): Period[] {
  const ids = new Set<string>();
  for (const o of observations) if (isInformative(o) && isAreaType(geoById.get(o.geo_id))) ids.add(o.period_id);
  return [...ids]
    .map((id) => periodById.get(id))
    .filter((p): p is Period => p !== undefined)
    .sort(byStart);
}

export interface PeriodChoice {
  period: Period | null;
  /** The requested period, when it was set but has no values for this series. */
  unavailable: string | null;
}

/** The requested period if it has values, else the latest; `available` is oldest first. */
export function choosePeriod(requested: string | null, available: readonly Period[]): PeriodChoice {
  const match = requested ? available.find((p) => p.period_id === requested) : undefined;
  if (match) return { period: match, unavailable: null };
  return { period: available[available.length - 1] ?? null, unavailable: requested };
}

/**
 * The observations the map, legend, and table show: those of the period, or for a survey series each
 * area's latest survey with a number (or its latest report when it has none). Aggregates follow the
 * same rule and are filtered later.
 */
export function shownObservations(
  observations: readonly Observation[],
  period: string,
  series: Series,
  periodById: ReadonlyMap<string, Period>,
): Observation[] {
  if (!showsLatestPerArea(series)) return observations.filter((o) => o.period_id === period);
  const best = new Map<string, Observation>();
  const rank = (o: Observation) => [hasNumber(o) ? 1 : 0, periodById.get(o.period_id)?.start ?? ''] as const;
  for (const o of observations) {
    const cur = best.get(o.geo_id);
    if (!cur) {
      best.set(o.geo_id, o);
      continue;
    }
    const [an, as] = rank(o);
    const [bn, bs] = rank(cur);
    if (an > bn || (an === bn && as > bs)) best.set(o.geo_id, o);
  }
  return [...best.values()];
}

export interface Classes {
  /** Ascending thresholds; class i holds values from breaks[i-1] (included) to breaks[i] (excluded). */
  breaks: number[];
  /** Number of classes, 0 when there is nothing to colour. */
  count: number;
  min: number | null;
  max: number | null;
  /** Zero-centred classes with a neutral class around zero. */
  diverging: boolean;
}

/** Arms of a diverging scale: two classes each side of the neutral one (five classes in all). */
export const DIVERGING_ARM_CLASSES = 2;

/** The rule of the release builder's fixed-scale classes that this app implements (pipeline breaks.py). */
export const FIXED_CLASSES_METHOD = 'agrinexus.fixed-classes/1';

export const isTemperatureAnomaly = (series: Series): boolean => series.domain === 'ET' && series.unit.code === '°C';

/**
 * The fixed-scale classes the release carries for a series (M3-01, ADR 0005), or null when it carries
 * none or made them with another rule or class count, in which case the app works them out itself.
 * They are the classes `mapClasses` gives for the fixed scale, worked out by the release builder from
 * every period, so the map needs only the shown period's shard.
 */
export function releaseFixedClasses(series: Series, maxClasses: number): Classes | null {
  const f = series.fixed_classes;
  if (!f || f.method !== FIXED_CLASSES_METHOD || f.max_classes !== maxClasses || f.diverging_arm_classes !== DIVERGING_ARM_CLASSES) return null;
  if (isTemperatureAnomaly(series) && !f.diverging) return null;
  return { breaks: [...f.breaks], count: f.breaks.length + 1, min: f.min, max: f.max, diverging: f.diverging };
}

/** Legend classes for what the map shows; see the file header for the scales. */
export function mapClasses(
  observations: readonly Observation[],
  shown: readonly Observation[],
  scale: Scale,
  geoById: ReadonlyMap<string, Geography>,
  maxClasses: number,
  zeroCentred = false,
): Classes {
  const values: number[] = [];
  for (const o of scale === 'quantile' ? shown : observations) {
    if (hasNumber(o) && isAreaType(geoById.get(o.geo_id))) values.push(o.numeric_value);
  }
  if (values.length === 0) return { breaks: [], count: 0, min: null, max: null, diverging: false };
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (zeroCentred || (min < 0 && max > 0)) {
    const breaks = divergingBreaks(values, DIVERGING_ARM_CLASSES);
    return { breaks, count: breaks.length + 1, min, max, diverging: true };
  }
  const breaks = sequentialBreaks(values, maxClasses);
  return { breaks, count: breaks.length + 1, min, max, diverging: false };
}

/**
 * Fill of each shown area. A number gets its class; an observation without one (missing, suppressed,
 * not applicable, censored) is "reported" and hatched. Areas with no observation get no entry and show
 * as "No data".
 */
export function mapFills(shown: readonly Observation[], classes: Classes, geoById: ReadonlyMap<string, Geography>): Map<string, MapFill> {
  const fills = new Map<string, MapFill>();
  for (const o of shown) {
    if (!isAreaType(geoById.get(o.geo_id))) continue;
    fills.set(o.geo_id, hasNumber(o) ? { kind: 'class', index: classify(o.numeric_value, classes.breaks) } : { kind: 'reported' });
  }
  return fills;
}

export interface LegendNotes {
  /** Areas whose value is published below or above a threshold (`<2.5`), hatched on the map. */
  censored: number;
  /** Shown areas have values from different periods (each area's latest survey). */
  mixed: { first: Period; last: Period } | null;
}

export function legendNotes(
  shown: readonly Observation[],
  geoById: ReadonlyMap<string, Geography>,
  periodById: ReadonlyMap<string, Period>,
): LegendNotes {
  const areas = shown.filter((o) => isAreaType(geoById.get(o.geo_id)));
  const censored = areas.filter((o) => o.status === 'censored').length;
  const { mixed, periods } = mixedPeriods(areas);
  const sorted = periods
    .map((id) => periodById.get(id))
    .filter((p): p is Period => p !== undefined)
    .sort(byStart);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  return { censored, mixed: mixed && first && last ? { first, last } : null };
}

export type AreaFilter = 'areas' | 'aggregates';

export interface TableRow {
  observation: Observation;
  geography: Geography;
}

/**
 * Rows of the table for what the map shows: numbers from largest to smallest, then observations
 * without a number, by name. Missing values are never ranked as zero.
 */
export function tableRows(
  shown: readonly Observation[],
  filter: AreaFilter,
  geoById: ReadonlyMap<string, Geography>,
  compare: (a: string, b: string) => number,
  nameOf: (g: Geography) => string,
): TableRow[] {
  const rows: TableRow[] = [];
  for (const o of shown) {
    const g = geoById.get(o.geo_id);
    if (!g) continue;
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

/** Areas shown that the boundary file cannot draw. */
export function unmappedAreas(shown: readonly Observation[], mapped: ReadonlySet<string>, geoById: ReadonlyMap<string, Geography>): Geography[] {
  const out = new Map<string, Geography>();
  for (const o of shown) {
    const g = geoById.get(o.geo_id);
    if (isAreaType(g) && !mapped.has(o.geo_id) && g) out.set(g.geo_id, g);
  }
  return [...out.values()];
}

/** Observations of one geography in period order (oldest first). */
export function trend(observations: readonly Observation[], geoId: string, periodById: ReadonlyMap<string, Period>): { observation: Observation; period: Period }[] {
  return observations
    .filter((o) => o.geo_id === geoId)
    .map((o) => ({ observation: o, period: periodById.get(o.period_id) }))
    .filter((r): r is { observation: Observation; period: Period } => r.period !== undefined)
    .sort((a, b) => byStart(a.period, b.period));
}

/**
 * The bounds band of a trend point: both bounds as numbers, or none. A censored bound (`<0.5`) has no
 * number, so its point has no band; the table shows its published text.
 */
export function band(o: Observation): { lower: number; upper: number } | null {
  return typeof o.lower_bound === 'number' && typeof o.upper_bound === 'number' ? { lower: o.lower_bound, upper: o.upper_bound } : null;
}

/** Whether any observation of the series carries a bound or a bound qualifier. */
export function hasBounds(observations: readonly Observation[]): boolean {
  return observations.some(
    (o) => o.lower_bound !== null || o.upper_bound !== null || Boolean(o.bound_qualifiers?.lower) || Boolean(o.bound_qualifiers?.upper),
  );
}

/**
 * Coverage of one indicator (P-FS-10, from Zero Hunger Explorer's per-indicator coverage counts): the
 * areas the series reports at all, and in the shown period how many have a number, a censored value, or
 * no value (missing, suppressed, or not applicable). Areas the series never reports are not counted as
 * missing: the denominator is what the publisher covers, never a list of countries assumed.
 */
export interface Coverage {
  /** Areas (not aggregates) with at least one row for the series, in any period. */
  covered: number;
  /** Of the shown rows for areas: with a number, censored, and without a value. */
  numeric: number;
  censored: number;
  noValue: number;
  /** Covered areas with no row in the shown period. */
  notReported: number;
}

export function coverage(
  observations: readonly Observation[],
  shown: readonly Observation[],
  geoById: ReadonlyMap<string, Geography>,
): Coverage {
  const covered = new Set<string>();
  for (const o of observations) if (isAreaType(geoById.get(o.geo_id))) covered.add(o.geo_id);
  const reported = new Set<string>();
  let numeric = 0;
  let censored = 0;
  let noValue = 0;
  for (const o of shown) {
    if (!isAreaType(geoById.get(o.geo_id)) || reported.has(o.geo_id)) continue;
    reported.add(o.geo_id);
    if (hasNumber(o)) numeric += 1;
    else if (o.status === 'censored') censored += 1;
    else noValue += 1;
  }
  return { covered: covered.size, numeric, censored, noValue, notReported: covered.size - reported.size };
}

/**
 * The confidence level the shown bounds state: one level when they all state the same, `null` when none
 * states one (the publisher does not give it), `'mixed'` otherwise. Never assumed to be 95 %.
 */
export function boundsLevel(shown: readonly Observation[]): number | null | 'mixed' {
  const levels = new Set<number | null>();
  for (const o of shown) if (o.uncertainty) levels.add(o.uncertainty.level);
  if (levels.size === 0) return null;
  if (levels.size > 1) return 'mixed';
  return [...levels][0] ?? null;
}

/**
 * Compound annual growth over one area's trend (M3-06, P-TR-08; FTN `seriesGrowth`): from the first to the
 * last year with a number, with the count of years in between that have none, so a rate spanning gaps is
 * never shown as a complete series. Annual periods only; null for any other frequency. A censored value has
 * no number and counts as missing; the rate is null unless both ends are positive.
 */
export function growthOf(rows: readonly { observation: Observation; period: Period }[]): SeriesGrowth | null {
  if (!rows.length || rows.some((r) => r.period.frequency !== 'annual')) return null;
  return seriesGrowth(
    rows.map((r) => ({
      period: Number((r.period.calendar === 'meteorological_year' ? r.period.end : r.period.start).slice(0, 4)),
      value: hasNumber(r.observation) ? r.observation.numeric_value : null,
    })),
  );
}
