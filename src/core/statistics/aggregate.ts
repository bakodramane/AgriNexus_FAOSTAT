// Aggregation guard (R-DATA-12, M2-03). Nothing in AgriNexus adds values across geographies unless the
// series allows it and every member can be counted once. Publisher aggregates are preferred: a series
// whose rule is publisher_aggregates_only or none is never aggregated here. Refusals carry reasons the
// interface can show; nothing is filled in (missing is not zero, R-DATA-10).
import type { Series, ValueFields } from "../contracts";
import { numericOrNull } from "../values";

export type AggregationRefusal =
  | "rule_forbids"
  | "aggregate_member"
  | "country_in_own_region"
  | "overlapping_members"
  | "duplicate_member"
  | "missing_value"
  | "missing_weight"
  | "no_members";

export interface AggregateMember {
  geo_id: string;
  geo_type: "country" | "territory" | "aggregate" | "historical" | "custom";
  value: ValueFields | null;
  /** Weight for a weighted mean (for example population), from its own published series. */
  weight?: number | null;
  /** Former areas this geography succeeds, or successors of a historical area. */
  successor_geo_ids?: readonly string[];
}

export type AggregateResult =
  | { ok: true; value: number; members: number }
  | { ok: false; reasons: { reason: AggregationRefusal; geo_ids: string[] }[] };

/**
 * Sum or weighted mean of members' values, by the series' aggregation rule. `regions` lists, for any
 * aggregate the caller knows, the geographies it contains, so that a country added to its own region
 * is named as such.
 */
export function aggregate(
  series: Pick<Series, "aggregation_rule">,
  members: readonly AggregateMember[],
  regions: ReadonlyMap<string, readonly string[]> = new Map(),
): AggregateResult {
  const reasons = new Map<AggregationRefusal, string[]>();
  const refuse = (reason: AggregationRefusal, geo: string) =>
    reasons.set(reason, [...(reasons.get(reason) ?? []), geo]);
  const rule = series.aggregation_rule;
  if (rule !== "sum" && rule !== "weighted_mean") refuse("rule_forbids", "*");
  if (members.length === 0) refuse("no_members", "*");
  const ids = new Set<string>();
  for (const m of members) {
    if (ids.has(m.geo_id)) refuse("duplicate_member", m.geo_id);
    ids.add(m.geo_id);
  }
  for (const m of members) {
    if (m.geo_type === "aggregate") {
      const inside = (regions.get(m.geo_id) ?? []).filter((g) => ids.has(g));
      refuse(
        inside.length ? "country_in_own_region" : "aggregate_member",
        m.geo_id,
      );
    }
    if ((m.successor_geo_ids ?? []).some((g) => ids.has(g)))
      refuse("overlapping_members", m.geo_id);
    if (numericOrNull(m.value) === null) refuse("missing_value", m.geo_id);
    if (
      rule === "weighted_mean" &&
      !(
        typeof m.weight === "number" &&
        Number.isFinite(m.weight) &&
        m.weight > 0
      )
    ) {
      refuse("missing_weight", m.geo_id);
    }
  }
  if (reasons.size) {
    return {
      ok: false,
      reasons: [...reasons].map(([reason, geo_ids]) => ({
        reason,
        geo_ids: [...new Set(geo_ids)].sort(),
      })),
    };
  }
  const nums = members.map((m) => numericOrNull(m.value) as number);
  if (rule === "sum")
    return {
      ok: true,
      value: nums.reduce((s, x) => s + x, 0),
      members: members.length,
    };
  const weights = members.map((m) => m.weight as number);
  const total = weights.reduce((s, w) => s + w, 0);
  return {
    ok: true,
    value: nums.reduce((s, x, i) => s + x * (weights[i] as number), 0) / total,
    members: members.length,
  };
}
