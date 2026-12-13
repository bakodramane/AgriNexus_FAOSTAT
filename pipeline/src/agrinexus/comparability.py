"""Climate comparison gate (R-STAT-03, R-CMP-01), shared with src/core via test vectors."""

from typing import Literal, TypedDict

from agrinexus.contracts import Series

BlockReason = Literal[
    "baseline_mismatch", "emissions_scope_mismatch", "emissions_scope_unknown", "gwp_basis_mismatch"
]


class AllowedComparison(TypedDict):
    kind: Literal["shared_scale", "independent_legends"]


class BlockedComparison(TypedDict):
    kind: Literal["blocked"]
    reason: BlockReason


def compare_series(a: Series, b: Series) -> AllowedComparison | BlockedComparison:
    """Return a shared scale, independent legends, or a block with its reason code."""
    same_unit_code = a["unit"]["code"] == b["unit"]["code"]
    both_anomalies = a.get("baseline") is not None and b.get("baseline") is not None
    both_emissions = bool(
        (a.get("emissions_scope") or a.get("gwp_basis")) and (b.get("emissions_scope") or b.get("gwp_basis"))
    )
    if same_unit_code or both_anomalies or both_emissions:
        if a.get("baseline") != b.get("baseline"):
            return {"kind": "blocked", "reason": "baseline_mismatch"}
        if a.get("emissions_scope") != b.get("emissions_scope"):
            return {"kind": "blocked", "reason": "emissions_scope_mismatch"}
        if a.get("gwp_basis") != b.get("gwp_basis"):
            return {"kind": "blocked", "reason": "gwp_basis_mismatch"}
        if both_emissions and not a.get("emissions_scope") and a["series_id"] != b["series_id"]:
            return {"kind": "blocked", "reason": "emissions_scope_unknown"}
    if same_unit_code and a["unit"]["multiplier"] == b["unit"]["multiplier"]:
        return {"kind": "shared_scale"}
    return {"kind": "independent_legends"}
