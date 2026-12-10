// Statistical integrity rules (M2-03; R-DATA-10 to R-DATA-12, R-STAT-01). The value-status cases are the
// shared synthetic fixture fixtures/statistics/value-status-cases.json, also read by
// pipeline/tests/test_statistics.py, so the pipeline and the app treat each status the same way.
import { describe, expect, it } from "vitest";
import type { ObservationStatus, Period, ValueFields } from "@/core/contracts";
import { aggregate, type AggregateMember } from "@/core/statistics/aggregate";
import { pairByPeriod, periodMismatch } from "@/core/statistics/periods";
import { rankObservations } from "@/core/statistics/rank";
import { fromDisplayUnit, shownUnits, toDisplayUnit } from "@/core/units";
import { censoredText, numericOrNull, valueKind } from "@/core/values";
import fixtureJson from "../../../fixtures/statistics/value-status-cases.json";
import { v } from "./helpers";

interface Case {
  name: string;
  flag: string;
  status: ObservationStatus;
  raw_value: string | null;
  numeric_value: number | null;
  kind: string;
  rankable: boolean;
}
const fixture = fixtureJson as { synthetic: boolean; cases: Case[] };

function asValue(c: Case): ValueFields {
  return {
    raw_value: c.raw_value,
    numeric_value: c.numeric_value,
    status: c.status,
    qualifier: c.status === "censored" ? { comparator: "<", bound: 2.5 } : null,
    flags: [c.flag],
  };
}

describe("each value status (shared cases)", () => {
  it("is synthetic and names every status the plan lists", () => {
    expect(fixture.synthetic).toBe(true);
    const names = fixture.cases.map((c) => c.name);
    for (const n of [
      "zero",
      "missing",
      "suppressed",
      "censored",
      "estimated",
      "provisional",
      "not_applicable",
    ]) {
      expect(names).toContain(n);
    }
  });

  it.each(fixture.cases.map((c) => [c.name, c] as const))("%s", (_name, c) => {
    const value = asValue(c);
    expect(valueKind(value)).toBe(c.kind);
    expect(numericOrNull(value)).toBe(c.numeric_value);
    const ranked = rankObservations([{ ...value, geo_id: "m49:854" }], () => ({
      geo_type: "country",
    }));
    expect(ranked.ranked.length === 1).toBe(c.rankable);
    if (c.status === "censored") expect(censoredText(value)).toBe("<2.5");
  });
});

const member = (
  geo_id: string,
  value: number | null,
  extra: Partial<AggregateMember> = {},
): AggregateMember => ({
  geo_id,
  geo_type: "country",
  value: value === null ? v("missing", null) : v("observed", value),
  ...extra,
});

describe("aggregation guard (R-DATA-12)", () => {
  it("sums a quantity over countries, zero included", () => {
    expect(
      aggregate({ aggregation_rule: "sum" }, [member("a", 10), member("b", 0)]),
    ).toEqual({ ok: true, value: 10, members: 2 });
  });

  it("refuses a planted country-plus-region sum", () => {
    const r = aggregate(
      { aggregation_rule: "sum" },
      [
        member("m49:854", 10),
        member("fao:5101", 99, { geo_type: "aggregate" }),
      ],
      new Map([["fao:5101", ["m49:854", "m49:231"]]]),
    );
    expect(r).toEqual({
      ok: false,
      reasons: [{ reason: "country_in_own_region", geo_ids: ["fao:5101"] }],
    });
  });

  it("refuses a rate aggregation: rates only ever take a weighted mean, with every weight", () => {
    expect(
      aggregate({ aggregation_rule: "publisher_aggregates_only" }, [
        member("a", 12.5),
      ]).ok,
    ).toBe(false);
    const r = aggregate({ aggregation_rule: "weighted_mean" }, [
      member("a", 10, { weight: 1 }),
      member("b", 40, { weight: null }),
    ]);
    expect(r).toEqual({
      ok: false,
      reasons: [{ reason: "missing_weight", geo_ids: ["b"] }],
    });
    const ok = aggregate({ aggregation_rule: "weighted_mean" }, [
      member("a", 10, { weight: 1 }),
      member("b", 40, { weight: 3 }),
    ]);
    expect(ok).toEqual({ ok: true, value: 32.5, members: 2 });
  });

  it("never counts a missing value as zero, a member twice, or a former area with its successor", () => {
    const r = aggregate({ aggregation_rule: "sum" }, [
      member("fao:228", 5, {
        geo_type: "historical",
        successor_geo_ids: ["m49:643"],
      }),
      member("m49:643", null),
      member("m49:643", 3),
    ]);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.reasons.map((x) => x.reason).sort()).toEqual([
        "duplicate_member",
        "missing_value",
        "overlapping_members",
      ]);
    }
  });
});

const period = (id: string, over: Partial<Period> = {}): Period => ({
  period_id: id,
  start: `${id.slice(0, 4)}-01-01`,
  end: `${id.slice(-4)}-12-31`,
  frequency: "annual",
  label: { en: id, fr: id },
  reference_year_policy: "calendar_year",
  window_years: null,
  calendar: "gregorian",
  season: null,
  ...over,
});

describe("period identity (R-STAT-01)", () => {
  const y2001 = period("2001");
  const w = period("2000-2002", {
    frequency: "multi_year",
    window_years: 3,
    reference_year_policy: "mid_year",
  });
  const census = period("census-2001", {
    start: "2001-01-01",
    end: "2001-12-31",
    frequency: "census_round",
    reference_year_policy: "not_applicable",
  });

  it("never matches a three-year window with its middle year, or a census with the calendar year", () => {
    expect(periodMismatch(w, y2001)).toBe("different_kind");
    expect(periodMismatch(census, y2001)).toBe("different_kind");
    expect(periodMismatch(y2001, period("2001"))).toBeNull();
    expect(periodMismatch(y2001, period("2002"))).toBe("different_period");
  });

  it("pairs rows only on the same period and reports the rest", () => {
    const periods = new Map([
      ["2001", y2001],
      ["2000-2002", w],
    ]);
    const a = [
      { geo_id: "x", period_id: "2001" },
      { geo_id: "y", period_id: "2001" },
    ];
    const b = [
      { geo_id: "x", period_id: "2001" },
      { geo_id: "y", period_id: "2000-2002" },
    ];
    const r = pairByPeriod(a, b, periods);
    expect(r.pairs).toEqual([[a[0], b[0]]]);
    expect(r.unmatched).toEqual([{ geo_id: "y", reason: "different_kind" }]);
  });
});

describe("display units (R-DATA-11)", () => {
  const series = {
    unit: {
      code: "1000 ha",
      label: { en: "thousand hectares", fr: "milliers d’hectares" },
      multiplier: 1000,
    },
    display_units: [
      { code: "ha", label: { en: "hectares", fr: "hectares" }, factor: 1000 },
    ],
  };

  it("converts for display, reversibly, and only into units the release offers", () => {
    expect(shownUnits(series).map((u) => u.code)).toEqual(["1000 ha", "ha"]);
    expect(toDisplayUnit(series, 12.5, "ha")).toBe(12500);
    expect(fromDisplayUnit(series, 12500, "ha")).toBe(12.5);
    expect(toDisplayUnit(series, 12.5, "1000 ha")).toBe(12.5);
    expect(toDisplayUnit(series, 12.5, "t")).toBeNull();
    expect(toDisplayUnit(series, null, "ha")).toBeNull();
  });
});
