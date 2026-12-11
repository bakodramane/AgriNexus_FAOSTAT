// Change, ranks, and symbols in the indicator view (M2-09; R-CMP-04, R-STAT-05, R-DATA-10; P-SH-05,
// P-SH-20, P-SH-21). Pure functions over the loaded release, tested without a browser.
//
// Change: each area's value in the start period against its value in the shown period, by the series'
// change rule (core `changeRuleFor`): percentage points for a rate, relative change only from a positive
// start, absolute change for signed units. Nothing is filled: an area without a number in either period
// has no change, and says why. Change maps always use the zero-centred diverging classes.
//
// Ranks: competition ranks ("1, 2, 2, 4") of countries and territories with a number; aggregates and
// historical entities are never ranked, nor are censored, missing, suppressed, or not-applicable values.
//
// Symbols: circle area proportional to the value, for amounts only, no floor (core `symbolRadius`).
import {
  type ChangeRule,
  change,
  changeRuleFor,
  divergingBreaks,
  type Geography,
  hasNumber,
  isAmountUnit,
  numericOrNull,
  type Observation,
  rankObservations,
  type Series,
  symbolRadius,
} from "@/core";
import {
  type AreaFilter,
  type Classes,
  DIVERGING_ARM_CLASSES,
  isAreaType,
  showsLatestPerArea,
} from "./model";

/** Why an area has no change. */
export type ChangeReason =
  | "no_start"
  | "no_end"
  | "start_without_number"
  | "end_without_number"
  | "start_not_positive";

export interface ChangeRow {
  geography: Geography;
  start: Observation | null;
  end: Observation | null;
  value: number | null;
  reason: ChangeReason | null;
}

/** The series' change rule; change views are offered for series with one period per value. */
export function seriesChangeRule(series: Series): ChangeRule {
  return changeRuleFor(series.unit.code);
}

/** Change needs one period id across areas: not for survey series (each area its latest survey). */
export const offersChange = (series: Series): boolean =>
  !showsLatestPerArea(series);

function reasonFor(
  start: Observation | null,
  end: Observation | null,
  rule: ChangeRule,
): ChangeReason | null {
  if (!start) return "no_start";
  if (!end) return "no_end";
  if (!hasNumber(start)) return "start_without_number";
  if (!hasNumber(end)) return "end_without_number";
  if (rule === "percent" && (numericOrNull(start) ?? 0) <= 0)
    return "start_not_positive";
  return null;
}

/**
 * One row per geography reported in either period, for areas or aggregates. Rows with a change come
 * first, largest first; the others follow by name.
 */
export function changeRows(
  observations: readonly Observation[],
  from: string,
  to: string,
  rule: ChangeRule,
  filter: AreaFilter,
  geoById: ReadonlyMap<string, Geography>,
  compare: (a: string, b: string) => number,
  nameOf: (g: Geography) => string,
): ChangeRow[] {
  const start = new Map<string, Observation>();
  const end = new Map<string, Observation>();
  for (const o of observations) {
    if (o.period_id === from) start.set(o.geo_id, o);
    else if (o.period_id === to) end.set(o.geo_id, o);
  }
  const rows: ChangeRow[] = [];
  for (const geoId of new Set([...start.keys(), ...end.keys()])) {
    const g = geoById.get(geoId);
    if (!g || isAreaType(g) !== (filter === "areas")) continue;
    const s = start.get(geoId) ?? null;
    const e = end.get(geoId) ?? null;
    const reason = reasonFor(s, e, rule);
    const value =
      reason === null
        ? change(
            numericOrNull(s as Observation),
            numericOrNull(e as Observation),
            rule,
          )
        : null;
    rows.push({
      geography: g,
      start: s,
      end: e,
      value,
      reason:
        value === null && reason === null ? "start_without_number" : reason,
    });
  }
  return rows.sort((a, b) => {
    if (a.value !== null && b.value !== null)
      return (
        b.value - a.value || compare(nameOf(a.geography), nameOf(b.geography))
      );
    if (a.value !== null) return -1;
    if (b.value !== null) return 1;
    return compare(nameOf(a.geography), nameOf(b.geography));
  });
}

/** Change maps are always zero-centred (R-STAT-05): red for a fall, blue for a rise, grey near zero. */
export function changeClasses(rows: readonly ChangeRow[]): Classes {
  const values = rows
    .filter((r) => r.value !== null && isAreaType(r.geography))
    .map((r) => r.value as number);
  if (values.length === 0)
    return { breaks: [], count: 0, min: null, max: null, diverging: true };
  const breaks = divergingBreaks(values, DIVERGING_ARM_CLASSES);
  return {
    breaks,
    count: breaks.length + 1,
    min: Math.min(...values),
    max: Math.max(...values),
    diverging: true,
  };
}

/** Counts of areas without a change, by reason, for the legend and the table note. */
export function changeGaps(
  rows: readonly ChangeRow[],
): Partial<Record<ChangeReason, number>> {
  const out: Partial<Record<ChangeReason, number>> = {};
  for (const r of rows) if (r.reason) out[r.reason] = (out[r.reason] ?? 0) + 1;
  return out;
}

export interface RankInfo {
  /** Competition rank and whether it is shared, by geography. */
  ranks: Map<string, { rank: number; tied: boolean }>;
  /** Countries and territories shown but not ranked, because they have no number. */
  withoutNumber: number;
  /** Shown geographies that are never ranked: aggregates and historical entities. */
  notRankable: number;
}

/** Ranks of the shown observations (P-SH-20), largest first; none when the series is not rank eligible. */
export function rankInfo(
  series: Series,
  shown: readonly Observation[],
  geoById: ReadonlyMap<string, Geography>,
): RankInfo | null {
  if (!series.rank_eligible) return null;
  const { ranked, excluded } = rankObservations(shown, (id) => geoById.get(id));
  const ranks = new Map(
    ranked.map((r) => [r.row.geo_id, { rank: r.rank, tied: r.tied }]),
  );
  let withoutNumber = 0;
  let notRankable = 0;
  for (const e of excluded) {
    if (e.reason === "not_numeric") withoutNumber += 1;
    else notRankable += 1;
  }
  return { ranks, withoutNumber, notRankable };
}

/** Symbols are for amounts (tonnes, hectares, head, people), never for rates, ratios, or prices. */
export const offersSymbols = (series: Series): boolean =>
  isAmountUnit(series.unit.code);

/** Radius of each area's circle, the largest shown value at `maxRadius`; zero and no number draw none. */
export function symbolRadii(
  shown: readonly Observation[],
  geoById: ReadonlyMap<string, Geography>,
  maxRadius: number,
): Map<string, number> {
  const areas = shown.filter(
    (o) => isAreaType(geoById.get(o.geo_id)) && hasNumber(o),
  );
  const max = Math.max(0, ...areas.map((o) => o.numeric_value as number));
  const out = new Map<string, number>();
  for (const o of areas) {
    const r = symbolRadius(o.numeric_value, max, maxRadius);
    if (r !== null) out.set(o.geo_id, r);
  }
  return out;
}

/** Reference circles for the legend: the largest value, and a quarter of it (half the radius). */
export function symbolSizes(
  shown: readonly Observation[],
  geoById: ReadonlyMap<string, Geography>,
  maxRadius: number,
): { value: number; radius: number }[] {
  const values = shown
    .filter((o) => isAreaType(geoById.get(o.geo_id)) && hasNumber(o))
    .map((o) => o.numeric_value as number);
  const max = Math.max(0, ...values);
  if (!(max > 0)) return [];
  return [max, max / 4, max / 16].map((value) => ({
    value,
    radius: symbolRadius(value, max, maxRadius) as number,
  }));
}
