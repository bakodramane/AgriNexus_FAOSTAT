"""Fixed-scale legend classes from the release builder (M3-01).

The vectors in tests/vectors/breaks.json are also checked by the TypeScript suite
(tests/unit/core/breaks-vectors.test.ts), so both implementations give the same breaks bit for bit.
"""

import json
import math
from pathlib import Path

from agrinexus import breaks

VECTORS = json.loads(
    (Path(__file__).resolve().parents[2] / "tests" / "vectors" / "breaks.json").read_text(encoding="utf-8")
)


def same(a: float, b: float) -> bool:
    return a == b and math.copysign(1, a) == math.copysign(1, b)


def test_nice_round_vectors():
    differ = [v for v in VECTORS["nice_round"] if not same(breaks.nice_round(v["x"], v["sig"]), v["out"])]
    assert differ == []


def test_break_vectors():
    for s in VECTORS["sets"]:
        for classes, out in s["sequential"].items():
            assert breaks.sequential_breaks(s["values"], int(classes)) == out, s["name"]
        for arm, out in s["diverging"].items():
            assert breaks.diverging_breaks(s["values"], int(arm)) == out, s["name"]


def test_js_rounding():
    assert breaks.js_round(2.5) == 3 and breaks.js_round(-2.5) == -2
    assert breaks.js_round(0.49999999999999994) == 0
    assert breaks.to_fixed(0.00048828125, 10) == 0.0004882813  # an exact half rounds up, as toFixed does


def test_nice_round_is_exact_for_large_values():
    assert breaks.nice_round(987654) == 990000
    assert breaks.nice_round(45678.9, 1) == 50000


GEO = {"m49:1": "country", "m49:2": "territory", "m49:3": "historical", "fao:5000": "aggregate"}


def obs(geo, value, status="observed"):
    return {"geo_id": geo, "numeric_value": value, "status": status}


def test_fixed_classes_use_mapped_areas_with_numbers_only():
    rows = [
        obs("m49:1", 10),
        obs("m49:2", 20),
        obs("m49:3", 30),
        obs("fao:5000", 1e9),  # aggregates never set the scale
        obs("m49:1", 5000, "censored"),  # a censored value has no number for arithmetic
        obs("m49:1", None, "missing"),
        obs("m49:9", 4000),  # not in the geography table
    ]
    c = breaks.fixed_classes(rows, GEO)
    assert c is not None
    assert (c["min"], c["max"], c["values"], c["diverging"]) == (10, 30, 3, False)
    assert c["breaks"] == breaks.sequential_breaks([10, 20, 30], breaks.MAX_CLASSES)
    assert c["method"] == breaks.METHOD and c["max_classes"] == 5 and c["diverging_arm_classes"] == 2


def test_fixed_classes_diverge_across_zero_and_are_absent_without_numbers():
    c = breaks.fixed_classes([obs("m49:1", -4), obs("m49:2", 6)], GEO)
    assert c is not None and c["diverging"] and c["breaks"] == breaks.diverging_breaks([-4, 6], 2)
    assert breaks.fixed_classes([obs("m49:1", None, "missing"), obs("fao:5000", 3)], GEO) is None


def test_fixture_release_publishes_fixed_classes(tmp_path):
    from agrinexus.inputs import build_fixture_release

    assert build_fixture_release(tmp_path).status == "written"
    base = tmp_path / "fixture-0001"
    records = json.loads((base / "catalogue" / "series.json").read_text(encoding="utf-8"))
    by_id = {r["series_id"]: r for r in records}
    maize = by_id["faostat.qcl.56.5510"]["fixed_classes"]
    # Burkina Faso and Côte d'Ivoire in 2023 and 2024; the World row (fao:5000) never sets the scale.
    assert (maize["min"], maize["max"], maize["values"]) == (700, 1100, 4)
    assert maize["breaks"] == breaks.sequential_breaks([1000, 1100, 700, 750.5], breaks.MAX_CLASSES)
    # A series with no number on a mapped area has no classes rather than empty ones.
    assert "fixed_classes" not in by_id["faostat.qcl.79.5510"]
