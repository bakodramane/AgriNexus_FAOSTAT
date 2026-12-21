"""The rule that decides what a disagreement between the FAOSTAT API and the bulk archives means (ADR 0007).

The bulk archives are the reference input. The API samples (`scripts/api_vs_bulk.py`) are compared with them
row by row, and each sample's outcome depends on what has been declared about its mapping:

1. A **verified** entry whose sample disagrees (value string, flag, unit, or period) is a QA **error**: the
   build fails, because a mapping once declared correct now disagrees with a source and the owner must see it.
2. A **candidate** (unverified) entry whose sample disagrees is a QA **warning**: the entry stays unverified,
   and the change log lists it. An unconfirmed guess does not block a release.
3. With the API **unavailable** (sign-in failed, timeout, or no artefact) no comparison runs. That is recorded
   as ``api_status: unavailable`` with its reason and is not an error.
4. With the two **editions** of a domain differing (API catalogue date against bulk archive date), that
   domain's comparison is **skipped**, with both dates, and is neither an error nor a warning. When the API's
   edition date cannot be determined, nothing is skipped: the comparison runs, and a mismatch message says
   "API edition unknown" beside the bulk edition, so a possible timing difference can be told from a fault.

Messages carry the series, area, item, element, period, both values, and the API endpoint: never a credential.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any


@dataclass(frozen=True)
class GateResult:
    state: str  # "compared" | "unavailable"
    reason: str = ""
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    skipped: list[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not self.errors


def _describe(sample: Mapping[str, Any], mismatch: Mapping[str, Any]) -> str:
    area, item, element, period = [*mismatch["key"], "", "", "", ""][:4]
    return (
        f"{sample['domain']} area {area} item {item or '-'} element {element} period {period or '-'}: "
        f"{mismatch['field']} bulk {mismatch['bulk']!r}, API {mismatch['api']!r} "
        f"(endpoint {sample.get('query')})"
    )


def gate(
    samples: Sequence[Mapping[str, Any]],
    *,
    verified: Mapping[str, frozenset[str]],
    api_state: str = "available",
    api_reason: str = "",
    api_dates: Mapping[str, str] | None = None,
    bulk_dates: Mapping[str, str] | None = None,
) -> GateResult:
    """Classify the comparison report (one entry per ``probe_data_*.json``) under the four rules above.

    ``verified`` maps a domain to its verified bulk element codes (`CodeMapping.verified_elements`)."""
    if api_state != "available" or not samples:
        why = api_reason or ("no API data sample was fetched" if api_state == "available" else "")
        return GateResult("unavailable", why or "the FAOSTAT API inputs are unavailable")
    api_dates, bulk_dates = api_dates or {}, bulk_dates or {}
    errors: list[str] = []
    warnings: list[str] = []
    skipped: list[str] = []
    for sample in samples:
        domain = str(sample.get("domain", ""))
        a, b = api_dates.get(domain), bulk_dates.get(domain)
        if a and b and a[:10] != b[:10]:
            skipped.append(
                f"{domain}: comparison skipped, the API edition is {a[:10]} and the bulk archive {b[:10]}"
            )
            continue
        elements = {str(c[2]) for c in sample.get("codes_returned", [])}
        is_verified = bool(elements) and elements <= set(verified.get(domain, frozenset()))
        suffix = ""
        if not a:
            suffix = f" [API edition unknown; bulk edition {b[:10] if b else 'unknown'}]"
        problems = [_describe({**sample, "domain": domain}, m) for m in sample.get("mismatches", [])]
        extra = int(sample.get("mismatch_count", len(problems))) - len(problems)
        if extra > 0:
            problems.append(f"{domain}: {extra} more mismatches in {sample.get('file')}")
        for note in ("note",):
            if sample.get(note):
                problems.append(f"{domain}: {sample[note]} ({sample.get('file')})")
        if sample.get("api_periods_absent_from_bulk"):
            problems.append(
                f"{domain}: API periods absent from the bulk archive {sample['api_periods_absent_from_bulk']}"
            )
        (errors if is_verified else warnings).extend(p + suffix for p in problems)
    return GateResult("compared", errors=errors, warnings=warnings, skipped=skipped)
