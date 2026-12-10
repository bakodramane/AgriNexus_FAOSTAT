"""Aggregation guard (R-DATA-12, M2-03): the one way the pipeline adds values across geographies.

Derived series (M2-06) call :func:`aggregate`; nothing else sums observations. A sum or weighted mean is
refused, with every reason listed, when:

- the series' rule is ``publisher_aggregates_only`` or ``none`` (prefer the publisher's own aggregate);
- the rule is ``sum`` but the unit is a rate, a share, an index, or a per-person value (rates are never
  summed; the units register says which units are rates);
- a member is itself an aggregate (a region), above all one that contains another member (a country
  added to its own region);
- two members overlap in time and territory (a historical area and its successor);
- a member is listed twice, or has no number (missing is not zero), or, for a weighted mean, no weight.

The same rules are in ``src/core/statistics/aggregate.ts`` for the app; the shared cases live in
``pipeline/tests/test_statistics.py`` and ``tests/unit/core/statistics-rules.test.ts``.
"""

from __future__ import annotations

import math
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any

from agrinexus.contracts import NUMERIC_STATUSES

ADDITIVE_KINDS = frozenset({"quantity", "count", "area", "currency"})


@dataclass(frozen=True)
class Member:
    geo_id: str
    geo_type: str
    value: Mapping[str, Any] | None  # contract ValueFields
    weight: float | None = None
    successor_geo_ids: tuple[str, ...] = ()


@dataclass
class Result:
    value: float | None = None
    members: int = 0
    refusals: dict[str, list[str]] = field(default_factory=dict)

    @property
    def ok(self) -> bool:
        return not self.refusals


def _number(v: Mapping[str, Any] | None) -> float | None:
    if not v or v.get("status") not in NUMERIC_STATUSES:
        return None
    x = v.get("numeric_value")
    return float(x) if isinstance(x, int | float) and math.isfinite(x) else None


def aggregate(
    rule: str,
    unit_kind: str,
    members: Sequence[Member],
    regions: Mapping[str, Sequence[str]] | None = None,
) -> Result:
    out = Result()

    def refuse(reason: str, geo: str = "*") -> None:
        out.refusals.setdefault(reason, [])
        if geo not in out.refusals[reason]:
            out.refusals[reason].append(geo)

    if rule not in ("sum", "weighted_mean"):
        refuse("rule_forbids")
    if rule == "sum" and unit_kind not in ADDITIVE_KINDS:
        refuse("rate_sum")
    if not members:
        refuse("no_members")
    ids: set[str] = set()
    for m in members:
        if m.geo_id in ids:
            refuse("duplicate_member", m.geo_id)
        ids.add(m.geo_id)
    for m in members:
        if m.geo_type == "aggregate":
            inside = [g for g in (regions or {}).get(m.geo_id, ()) if g in ids]
            refuse("country_in_own_region" if inside else "aggregate_member", m.geo_id)
        if any(g in ids for g in m.successor_geo_ids):
            refuse("overlapping_members", m.geo_id)
        if _number(m.value) is None:
            refuse("missing_value", m.geo_id)
        if rule == "weighted_mean" and not (
            isinstance(m.weight, int | float) and math.isfinite(m.weight) and m.weight > 0
        ):
            refuse("missing_weight", m.geo_id)
    if out.refusals:
        return out
    nums = [_number(m.value) or 0.0 for m in members]  # all present: checked above
    out.members = len(members)
    if rule == "sum":
        out.value = math.fsum(nums)
    else:
        weights = [float(m.weight or 0.0) for m in members]
        out.value = math.fsum(x * w for x, w in zip(nums, weights, strict=True)) / math.fsum(weights)
    return out
