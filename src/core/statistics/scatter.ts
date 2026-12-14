// Cross-sectional scatter pairing and correlation (M5-03; R-CMP-01, R-CMP-02, R-CMP-03, R-STAT-03, R-DATA-10).
// Pure TypeScript: pairs two series over one matched period, one point per country, applying climate
// comparability rules, strict native-period alignment (with the sole documented D-117 opt-in for crop yield
// year N against December–November temperature year ending in N), explicit exclusion reasons, and Pearson +
// Spearman correlation gated at n >= 10. Never draws or fits a trend line.
import type { Geography, Observation, Period, Series } from '../contracts';
import { hasNumber } from '../values';
import { compareSeries, type SeriesComparison } from './comparability';
import { type ExclusionReason, MIN_PAIRS_FOR_CORRELATION, pearson, spearman } from './correlation';
import { fixedDimensions, matchesFixedDimensions } from './latest';
import { periodMismatch } from './periods';

export type ScatterAlignment = 'strict' | 'yield_temperature';

export type ScatterPeriodRejection =
  | 'annual_vs_rolling'
  | 'calendar_vs_meteorological'
  | 'incompatible_frequency'
  | 'no_common_period'
  | 'alignment_not_eligible';

export type WithheldReason = 'too_few_pairs' | 'constant_series';

export interface MatchedPeriodPair {
  /** Canonical period selector key stored in the URL `p` parameter. */
  id: string;
  xPeriod: Period;
  yPeriod: Period;
}

export interface ScatterPoint {
  geography: Geography;
  x: Observation;
  y: Observation;
  xValue: number;
  yValue: number;
}

export interface ScatterExclusion {
  geo_id: string;
  geography: Geography | null;
  reason: ExclusionReason;
  x: Observation | null;
  y: Observation | null;
}

export interface ScatterStats {
  n: number;
  pearson: number | null;
  spearman: number | null;
  withheldReason: WithheldReason | null;
}

export type ScatterResult =
  | {
      kind: 'blocked';
      reason: Extract<SeriesComparison, { kind: 'blocked' }>['reason'];
    }
  | {
      kind: 'period_rejected';
      reason: ScatterPeriodRejection;
      canOptInYieldTemperature: boolean;
    }
  | {
      kind: 'ready';
      alignment: ScatterAlignment;
      period: MatchedPeriodPair;
      availablePeriods: MatchedPeriodPair[];
      points: ScatterPoint[];
      excluded: ScatterExclusion[];
      stats: ScatterStats;
      experimental: { x: boolean; y: boolean };
    };

export interface BuildScatterInput {
  xSeries: Series;
  ySeries: Series;
  xObservations: readonly Observation[];
  yObservations: readonly Observation[];
  geographies: ReadonlyMap<string, Geography>;
  periods: ReadonlyMap<string, Period>;
  /** Requested canonical period key (`MatchedPeriodPair.id`); defaults to the latest available matched pair. */
  periodId?: string | null;
  /** Strict native-period matching by default; D-117 opt-in allows crop yield N with temperature met-N. */
  alignment?: ScatterAlignment;
}

/** True when a series is an annual calendar-year crop yield series (QCL element 5412 or derived recomputed yield). */
export function isYieldSeries(series: Pick<Series, 'series_id' | 'domain' | 'element'>): boolean {
  return (series.domain === 'QCL' && series.element?.code === '5412') || series.series_id.startsWith('derived.yield_recomputed.');
}

/** True when a series is FAOSTAT meteorological-year temperature change (ET item 7020). */
export function isTemperatureSeries(series: Pick<Series, 'domain' | 'item'>): boolean {
  return series.domain === 'ET' && series.item.code === '7020';
}

/** True when the pair is eligible for the documented D-117 alignment (crop yield year N with Dec–Nov temperature ending in N). */
export function isYieldTemperaturePair(x: Pick<Series, 'series_id' | 'domain' | 'element' | 'item'>, y: Pick<Series, 'series_id' | 'domain' | 'element' | 'item'>): boolean {
  return (isYieldSeries(x) && isTemperatureSeries(y)) || (isTemperatureSeries(x) && isYieldSeries(y));
}

function isCalendarAnnual(p: Period): boolean {
  return p.frequency === 'annual' && p.calendar === 'gregorian';
}

function isMeteorologicalAnnual(p: Period): boolean {
  return p.frequency === 'annual' && p.calendar === 'meteorological_year';
}

/** Classify why two period kinds cannot be matched strictly. */
export function classifyIncompatiblePeriods(x: Period, y: Period): Exclude<ScatterPeriodRejection, 'no_common_period' | 'alignment_not_eligible'> | null {
  if (periodMismatch(x, y) !== 'different_kind') return null;
  if ((x.frequency === 'annual' && y.frequency === 'multi_year') || (x.frequency === 'multi_year' && y.frequency === 'annual')) {
    return 'annual_vs_rolling';
  }
  if ((isCalendarAnnual(x) && isMeteorologicalAnnual(y)) || (isMeteorologicalAnnual(x) && isCalendarAnnual(y))) {
    return 'calendar_vs_meteorological';
  }
  return 'incompatible_frequency';
}

/**
 * Check whether two specific period records may be paired under the chosen alignment rule.
 * Returns null when valid, or the explicit rejection reason otherwise.
 */
export function checkScatterPeriodPair(
  xPeriod: Period,
  yPeriod: Period,
  xSeries: Pick<Series, 'series_id' | 'domain' | 'element' | 'item'>,
  ySeries: Pick<Series, 'series_id' | 'domain' | 'element' | 'item'>,
  alignment: ScatterAlignment = 'strict',
): ScatterPeriodRejection | null {
  if (alignment === 'yield_temperature') {
    if (!isYieldTemperaturePair(xSeries, ySeries)) return 'alignment_not_eligible';
    const xIsYield = isYieldSeries(xSeries);
    const yieldP = xIsYield ? xPeriod : yPeriod;
    const tempP = xIsYield ? yPeriod : xPeriod;
    if (!isCalendarAnnual(yieldP) || !isMeteorologicalAnnual(tempP)) {
      return classifyIncompatiblePeriods(xPeriod, yPeriod) ?? 'incompatible_frequency';
    }
    return yieldP.end.slice(0, 4) === tempP.end.slice(0, 4) ? null : 'no_common_period';
  }
  const mismatch = periodMismatch(xPeriod, yPeriod);
  if (mismatch === null) return null;
  if (mismatch === 'different_kind') {
    return classifyIncompatiblePeriods(xPeriod, yPeriod) ?? 'incompatible_frequency';
  }
  return 'no_common_period';
}

function sortPeriods(list: readonly Period[]): Period[] {
  return [...list].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end) || a.period_id.localeCompare(b.period_id));
}

function collectPeriods(observations: readonly Observation[], periods: ReadonlyMap<string, Period>): Period[] {
  const seen = new Map<string, Period>();
  for (const o of observations) {
    const p = periods.get(o.period_id);
    if (p) seen.set(p.period_id, p);
  }
  return sortPeriods([...seen.values()]);
}

function isOutsideValidity(geo: Geography, xPeriod: Period, yPeriod: Period): boolean {
  if (geo.valid_from && (xPeriod.end < geo.valid_from || yPeriod.end < geo.valid_from)) return true;
  if (geo.valid_to && (xPeriod.start > geo.valid_to || yPeriod.start > geo.valid_to)) return true;
  return false;
}

function periodsOverlap(a: Period, b: Period): boolean {
  return a.start <= b.end && b.start <= a.end;
}

function valueExclusion(obs: Observation, axis: 'x' | 'y'): ExclusionReason | null {
  if (obs.status === 'censored') return axis === 'x' ? 'x_censored' : 'y_censored';
  if (obs.status === 'missing') return axis === 'x' ? 'x_missing' : 'y_missing';
  if (!hasNumber(obs)) return axis === 'x' ? 'x_not_numeric' : 'y_not_numeric';
  return null;
}

/**
 * Find all matched period pairs between two series under `alignment`, or report why none exist.
 */
export function matchScatterPeriods(
  xSeries: Pick<Series, 'series_id' | 'domain' | 'element' | 'item' | 'dimensions'>,
  ySeries: Pick<Series, 'series_id' | 'domain' | 'element' | 'item' | 'dimensions'>,
  xObservations: readonly Observation[],
  yObservations: readonly Observation[],
  periods: ReadonlyMap<string, Period>,
  alignment: ScatterAlignment = 'strict',
): { ok: true; pairs: MatchedPeriodPair[] } | { ok: false; reason: ScatterPeriodRejection; canOptInYieldTemperature: boolean } {
  const xFixed = fixedDimensions(xSeries);
  const yFixed = fixedDimensions(ySeries);
  const xFiltered = xObservations.filter((o) => matchesFixedDimensions(o, xFixed));
  const yFiltered = yObservations.filter((o) => matchesFixedDimensions(o, yFixed));
  const xPeriods = collectPeriods(xFiltered, periods);
  const yPeriods = collectPeriods(yFiltered, periods);

  const eligibleYT = isYieldTemperaturePair(xSeries, ySeries);

  if (alignment === 'yield_temperature') {
    if (!eligibleYT) return { ok: false, reason: 'alignment_not_eligible', canOptInYieldTemperature: false };
    const xIsYield = isYieldSeries(xSeries);
    const yieldPeriods = xIsYield ? xPeriods : yPeriods;
    const tempPeriods = xIsYield ? yPeriods : xPeriods;
    const tempByYear = new Map(tempPeriods.filter(isMeteorologicalAnnual).map((p) => [p.end.slice(0, 4), p]));
    const pairs: MatchedPeriodPair[] = [];
    for (const yp of yieldPeriods) {
      if (!isCalendarAnnual(yp)) continue;
      const year = yp.end.slice(0, 4);
      const tp = tempByYear.get(year);
      if (!tp) continue;
      pairs.push(xIsYield ? { id: year, xPeriod: yp, yPeriod: tp } : { id: year, xPeriod: tp, yPeriod: yp });
    }
    if (pairs.length > 0) return { ok: true, pairs };
    return { ok: false, reason: 'no_common_period', canOptInYieldTemperature: false };
  }

  // Strict matching: period records must be identical (frequency, window_years, calendar, start, end, id).
  const yById = new Map(yPeriods.map((p) => [p.period_id, p]));
  const pairs: MatchedPeriodPair[] = [];
  for (const xp of xPeriods) {
    const yp = yById.get(xp.period_id);
    if (yp && periodMismatch(xp, yp) === null) {
      pairs.push({ id: xp.period_id, xPeriod: xp, yPeriod: yp });
    }
  }
  if (pairs.length > 0) return { ok: true, pairs };

  // Classify why no strict pair matched.
  let rejection: ScatterPeriodRejection = 'no_common_period';
  for (const xp of xPeriods) {
    for (const yp of yPeriods) {
      const kind = classifyIncompatiblePeriods(xp, yp);
      if (kind === 'annual_vs_rolling' || kind === 'calendar_vs_meteorological') {
        rejection = kind;
        break;
      }
      if (kind === 'incompatible_frequency') rejection = kind;
    }
    if (rejection === 'annual_vs_rolling' || rejection === 'calendar_vs_meteorological') break;
  }

  return {
    ok: false,
    reason: rejection,
    canOptInYieldTemperature: rejection === 'calendar_vs_meteorological' && eligibleYT,
  };
}

export interface PreparedScatter {
  readonly xSeries: Series;
  readonly ySeries: Series;
  readonly alignment: ScatterAlignment;
  readonly geographies: ReadonlyMap<string, Geography>;
  readonly periods: ReadonlyMap<string, Period>;
  readonly blocked: Extract<SeriesComparison, { kind: 'blocked' }>['reason'] | null;
  readonly matched:
    | { ok: true; pairs: MatchedPeriodPair[] }
    | { ok: false; reason: ScatterPeriodRejection; canOptInYieldTemperature: boolean }
    | null;
  readonly xByPeriod: ReadonlyMap<string, ReadonlyMap<string, Observation>>;
  readonly yByPeriod: ReadonlyMap<string, ReadonlyMap<string, Observation>>;
  readonly xDifferentKind: readonly { period: Period; rows: ReadonlyMap<string, Observation> }[];
  readonly yDifferentKind: readonly { period: Period; rows: ReadonlyMap<string, Observation> }[];
}

function groupByPeriod(
  observations: readonly Observation[],
  fixed: Readonly<Record<string, string>>,
): Map<string, Map<string, Observation>> {
  const byPeriod = new Map<string, Map<string, Observation>>();
  for (const o of observations) {
    if (!matchesFixedDimensions(o, fixed)) continue;
    let bucket = byPeriod.get(o.period_id);
    if (!bucket) {
      bucket = new Map();
      byPeriod.set(o.period_id, bucket);
    }
    if (!bucket.has(o.geo_id)) bucket.set(o.geo_id, o);
  }
  return byPeriod;
}

/**
 * Pre-index two series for fast period switching: runs climate comparability, fixed-dimension
 * filtering, and period matching once per series pair so changing `periodId` is O(areas in period).
 */
export function prepareScatter(input: Omit<BuildScatterInput, 'periodId'>): PreparedScatter {
  const { xSeries, ySeries, xObservations, yObservations, geographies, periods } = input;
  const alignment: ScatterAlignment = input.alignment ?? 'strict';
  const comparison = compareSeries(xSeries, ySeries);
  if (comparison.kind === 'blocked') {
    return {
      xSeries,
      ySeries,
      alignment,
      geographies,
      periods,
      blocked: comparison.reason,
      matched: null,
      xByPeriod: new Map(),
      yByPeriod: new Map(),
      xDifferentKind: [],
      yDifferentKind: [],
    };
  }
  const xByPeriod = groupByPeriod(xObservations, fixedDimensions(xSeries));
  const yByPeriod = groupByPeriod(yObservations, fixedDimensions(ySeries));

  const xPeriods = sortPeriods([...xByPeriod.keys()].flatMap((id) => {
    const p = periods.get(id);
    return p ? [p] : [];
  }));
  const yPeriods = sortPeriods([...yByPeriod.keys()].flatMap((id) => {
    const p = periods.get(id);
    return p ? [p] : [];
  }));
  const eligibleYT = isYieldTemperaturePair(xSeries, ySeries);

  let matched: PreparedScatter['matched'];
  if (alignment === 'yield_temperature') {
    if (!eligibleYT) {
      matched = { ok: false, reason: 'alignment_not_eligible', canOptInYieldTemperature: false };
    } else {
      const xIsYield = isYieldSeries(xSeries);
      const yieldPeriods = xIsYield ? xPeriods : yPeriods;
      const tempPeriods = xIsYield ? yPeriods : xPeriods;
      const tempByYear = new Map(tempPeriods.filter(isMeteorologicalAnnual).map((p) => [p.end.slice(0, 4), p]));
      const pairs: MatchedPeriodPair[] = [];
      for (const yp of yieldPeriods) {
        if (!isCalendarAnnual(yp)) continue;
        const year = yp.end.slice(0, 4);
        const tp = tempByYear.get(year);
        if (!tp) continue;
        pairs.push(xIsYield ? { id: year, xPeriod: yp, yPeriod: tp } : { id: year, xPeriod: tp, yPeriod: yp });
      }
      matched = pairs.length > 0
        ? { ok: true, pairs }
        : { ok: false, reason: 'no_common_period', canOptInYieldTemperature: false };
    }
  } else {
    const yById = new Map(yPeriods.map((p) => [p.period_id, p]));
    const pairs: MatchedPeriodPair[] = [];
    for (const xp of xPeriods) {
      const yp = yById.get(xp.period_id);
      if (yp && periodMismatch(xp, yp) === null) {
        pairs.push({ id: xp.period_id, xPeriod: xp, yPeriod: yp });
      }
    }
    if (pairs.length > 0) {
      matched = { ok: true, pairs };
    } else {
      let rejection: ScatterPeriodRejection = 'no_common_period';
      for (const xp of xPeriods) {
        for (const yp of yPeriods) {
          const kind = classifyIncompatiblePeriods(xp, yp);
          if (kind === 'annual_vs_rolling' || kind === 'calendar_vs_meteorological') {
            rejection = kind;
            break;
          }
          if (kind === 'incompatible_frequency') rejection = kind;
        }
        if (rejection === 'annual_vs_rolling' || rejection === 'calendar_vs_meteorological') break;
      }
      matched = {
        ok: false,
        reason: rejection,
        canOptInYieldTemperature: rejection === 'calendar_vs_meteorological' && eligibleYT,
      };
    }
  }

  const xDifferentKind = xPeriods.map((period) => ({ period, rows: xByPeriod.get(period.period_id) as ReadonlyMap<string, Observation> }));
  const yDifferentKind = yPeriods.map((period) => ({ period, rows: yByPeriod.get(period.period_id) as ReadonlyMap<string, Observation> }));

  return {
    xSeries,
    ySeries,
    alignment,
    geographies,
    periods,
    blocked: null,
    matched,
    xByPeriod,
    yByPeriod,
    xDifferentKind,
    yDifferentKind,
  };
}

/** Build the scatter result for one matched period from a pre-indexed `PreparedScatter`. */
export function buildScatterForPeriod(prepared: PreparedScatter, periodId?: string | null): ScatterResult {
  if (prepared.blocked) return { kind: 'blocked', reason: prepared.blocked };
  if (!prepared.matched || !prepared.matched.ok) {
    return {
      kind: 'period_rejected',
      reason: prepared.matched?.reason ?? 'no_common_period',
      canOptInYieldTemperature: prepared.matched?.canOptInYieldTemperature ?? false,
    };
  }

  const period = (periodId ? prepared.matched.pairs.find((p) => p.id === periodId) : undefined)
    ?? (prepared.matched.pairs[prepared.matched.pairs.length - 1] as MatchedPeriodPair);

  const xAtPeriod = prepared.xByPeriod.get(period.xPeriod.period_id) ?? new Map<string, Observation>();
  const yAtPeriod = prepared.yByPeriod.get(period.yPeriod.period_id) ?? new Map<string, Observation>();

  const xOverlapMismatch = new Map<string, Observation>();
  for (const { period: p, rows } of prepared.xDifferentKind) {
    if (p.period_id !== period.xPeriod.period_id && periodsOverlap(p, period.xPeriod) && periodMismatch(p, period.xPeriod) === 'different_kind') {
      for (const [geoId, obs] of rows) {
        if (!xOverlapMismatch.has(geoId)) xOverlapMismatch.set(geoId, obs);
      }
    }
  }
  const yOverlapMismatch = new Map<string, Observation>();
  for (const { period: p, rows } of prepared.yDifferentKind) {
    if (p.period_id !== period.yPeriod.period_id && periodsOverlap(p, period.yPeriod) && periodMismatch(p, period.yPeriod) === 'different_kind') {
      for (const [geoId, obs] of rows) {
        if (!yOverlapMismatch.has(geoId)) yOverlapMismatch.set(geoId, obs);
      }
    }
  }

  const candidateGeos = new Set<string>([
    ...xAtPeriod.keys(),
    ...yAtPeriod.keys(),
    ...xOverlapMismatch.keys(),
    ...yOverlapMismatch.keys(),
  ]);

  const points: ScatterPoint[] = [];
  const excluded: ScatterExclusion[] = [];

  for (const geoId of [...candidateGeos].sort()) {
    const geo = prepared.geographies.get(geoId) ?? null;
    const xObs = xAtPeriod.get(geoId) ?? null;
    const yObs = yAtPeriod.get(geoId) ?? null;
    const xAlt = xOverlapMismatch.get(geoId) ?? null;
    const yAlt = yOverlapMismatch.get(geoId) ?? null;

    if (geo && isOutsideValidity(geo, period.xPeriod, period.yPeriod)) {
      excluded.push({ geo_id: geoId, geography: geo, reason: 'historical_outside_validity', x: xObs, y: yObs });
      continue;
    }
    if (geo?.geo_type === 'aggregate') {
      excluded.push({ geo_id: geoId, geography: geo, reason: 'aggregate', x: xObs, y: yObs });
      continue;
    }
    if (!geo || geo.geo_type !== 'country') {
      excluded.push({ geo_id: geoId, geography: geo, reason: 'non_country', x: xObs, y: yObs });
      continue;
    }

    if (!xObs && !yObs) {
      excluded.push({ geo_id: geoId, geography: geo, reason: 'period_mismatch', x: xAlt, y: yAlt });
      continue;
    }
    if (!xObs) {
      excluded.push({
        geo_id: geoId,
        geography: geo,
        reason: xAlt ? 'period_mismatch' : 'x_missing',
        x: xAlt,
        y: yObs,
      });
      continue;
    }
    if (!yObs) {
      excluded.push({
        geo_id: geoId,
        geography: geo,
        reason: yAlt ? 'period_mismatch' : 'y_missing',
        x: xObs,
        y: yAlt,
      });
      continue;
    }

    const xReason = valueExclusion(xObs, 'x');
    if (xReason) {
      excluded.push({ geo_id: geoId, geography: geo, reason: xReason, x: xObs, y: yObs });
      continue;
    }
    const yReason = valueExclusion(yObs, 'y');
    if (yReason) {
      excluded.push({ geo_id: geoId, geography: geo, reason: yReason, x: xObs, y: yObs });
      continue;
    }

    points.push({
      geography: geo,
      x: xObs,
      y: yObs,
      xValue: xObs.numeric_value as number,
      yValue: yObs.numeric_value as number,
    });
  }

  const n = points.length;
  let stats: ScatterStats;
  if (n < MIN_PAIRS_FOR_CORRELATION) {
    stats = { n, pearson: null, spearman: null, withheldReason: 'too_few_pairs' };
  } else {
    const xs = points.map((pt) => pt.xValue);
    const ys = points.map((pt) => pt.yValue);
    const p = pearson(xs, ys);
    const s = spearman(xs, ys);
    stats = {
      n,
      pearson: p,
      spearman: s,
      withheldReason: p === null && s === null ? 'constant_series' : null,
    };
  }

  return {
    kind: 'ready',
    alignment: prepared.alignment,
    period,
    availablePeriods: prepared.matched.pairs,
    points,
    excluded,
    stats,
    experimental: {
      x: prepared.xSeries.status === 'experimental',
      y: prepared.ySeries.status === 'experimental',
    },
  };
}

/**
 * Pair two series cross-sectionally over one matched period, applying climate comparability checks,
 * country-only filtering, validity-window checks, full exclusion reporting, and Pearson + Spearman
 * correlation gated at MIN_PAIRS_FOR_CORRELATION (10).
 */
export function buildScatter(input: BuildScatterInput): ScatterResult {
  return buildScatterForPeriod(prepareScatter(input), input.periodId);
}
