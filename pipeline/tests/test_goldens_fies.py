"""Zero Hunger Explorer golden cases for FIES, with their bounds (M2-04 exit evidence; P-FS-02 to P-FS-04).

Values from docs/audit/zero-hunger-explorer.md §12 (ZHE release v2026.12.01, built from FAOSTAT FS
2026-11-23). They are compared with what the release pipeline publishes from the fetched FS archive of
the same edition, through the series register, so the check covers register, harmonisation, and bounds.

Needs the FS archive (`agrinexus fetch faostat --domain FS`), which is not in Git (ADR 0002): skipped
when it is absent or of another edition, so CI on a clean runner skips it. The run is recorded in
docs/PROJECT_STATUS.md.
"""

from __future__ import annotations

from typing import Any

import pytest

from agrinexus import faostat, registry, series
from agrinexus.harmonise import Issues, geography_table, harmonise, series_defs

EDITION = "2026-11-23"
FIES = [
    "faostat.fs.210091.6121",
    "faostat.fs.210081.6132",
    "faostat.fs.210401.6121",
    "faostat.fs.210071.6132",
    "faostat.fs.210091F.6121",
    "faostat.fs.210091M.6121",
    "faostat.fs.210401F.6121",
    "faostat.fs.210401M.6121",
]
AREAS = {  # FAOSTAT area code -> (geo_id, geo_type)
    "5000": ("fao:5000", "aggregate"),
    "233": ("m49:854", "country"),
    "226": ("m49:800", "country"),
    "106": ("m49:380", "country"),
    "21": ("m49:076", "country"),
    "100": ("m49:356", "country"),
}
# (geo_id, series, period) -> (raw value, status, flag, lower, upper). None bounds are not in §12.
GOLDEN: dict[tuple[str, str, str], tuple[str | None, str, str, float | None, float | None]] = {
    ("fao:5000", "faostat.fs.210091.6121", "2023-2025"): ("26.8", "estimated", "E", 26.3, 27.3),
    ("fao:5000", "faostat.fs.210081.6132", "2023-2025"): ("2185.7", "estimated", "E", None, None),
    ("m49:854", "faostat.fs.210091.6121", "2023-2025"): ("41.2", "estimated", "E", 38.7, 43.8),
    ("m49:800", "faostat.fs.210091.6121", "2023-2025"): ("51.6", "estimated", "E", None, None),
    ("m49:380", "faostat.fs.210091.6121", "2023-2025"): ("1.7", "observed", "A", None, None),
    ("m49:076", "faostat.fs.210091.6121", "2023-2025"): ("9.6", "observed", "A", None, None),
    ("m49:356", "faostat.fs.210091.6121", "2023-2025"): (None, "suppressed", "Q", None, None),
}


@pytest.fixture(scope="module")
def published() -> dict[tuple[str, str, str], dict[str, Any]]:
    found = faostat.latest_receipt(faostat.default_data_dir(), "FS")
    if found is None:
        pytest.skip("no fetched FS archive (run `agrinexus fetch faostat --domain FS`)")
    receipt, archive = found
    if not (receipt.catalogue_date_update or "").startswith(EDITION):
        pytest.skip(f"FS archive is edition {receipt.catalogue_date_update}, the goldens are {EDITION}")
    source = registry.faostat()
    df = faostat.read_data(archive, source.domain("FS"), faostat.archive_limits(source))
    raw = series.release_series(series.load(), FIES)
    for entry in raw["series"]:  # labels are filled from code lists by the builder; not needed here
        entry["item"]["label"] = entry["element"]["label"] = {"en": "x", "fr": "x"}
        entry["definition"] = {"en": "x", "fr": "x"}
    geos = geography_table(
        {
            "geographies": [
                {"faostat_area": a, "geo_id": g, "geo_type": t, "label": {"en": g, "fr": g}}
                for a, (g, t) in AREAS.items()
            ]
        }
    )
    issues = Issues()
    h = harmonise(df, "FS", f"faostat:FS:{receipt.version}", series_defs(raw), geos, issues)
    assert issues.ok, {k: (g.count, g.examples[:3]) for k, g in issues.errors.items()}
    assert set(issues.warnings) <= {"unmapped_area"}  # areas outside AREAS, dropped here on purpose
    return {(o["geo_id"], o["series_id"], o["period_id"]): o for o in h.observations}


@pytest.mark.parametrize("key", list(GOLDEN), ids=["/".join(k) for k in GOLDEN])
def test_zhe_fies_golden_case(published: dict, key: tuple[str, str, str]) -> None:
    raw, status, flag, lower, upper = GOLDEN[key]
    o = published[key]
    assert (o["raw_value"], o["status"], o["flags"]) == (raw, status, [flag])
    if lower is not None:
        assert (o["lower_bound"], o["upper_bound"]) == (lower, upper)
    if raw is None:  # a suppressed value carries no interval
        assert (o["lower_bound"], o["upper_bound"], o["uncertainty"]) == (None, None, None)
    else:
        assert o["uncertainty"] == {"type": "confidence_interval", "level": None}


def test_every_published_fies_value_is_inside_its_interval(published: dict) -> None:
    for o in published.values():
        lo, hi, x = o["lower_bound"], o["upper_bound"], o["numeric_value"]
        assert (lo is None or x is None or lo <= x) and (hi is None or x is None or x <= hi)
        assert (lo is None and hi is None and not o.get("bound_qualifiers")) == (o["uncertainty"] is None)
