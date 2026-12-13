"""Shared synthetic comparison vectors for R-STAT-03 and R-CMP-01."""

import json

import pytest
from conftest import REPO

from agrinexus.comparability import compare_series

FIXTURES = REPO / "fixtures"
VECTORS = json.loads((FIXTURES / "comparability/climate.json").read_text(encoding="utf-8"))


def _series(name):
    fixture = json.loads((FIXTURES / f"contracts/valid/series--{name}.json").read_text(encoding="utf-8"))
    assert fixture["synthetic"]
    return fixture["instance"]


@pytest.mark.parametrize("case", VECTORS["cases"], ids=lambda case: case["name"])
def test_climate_comparability(case):
    assert VECTORS["synthetic"]
    a = _series(case["left"])
    b = {**_series(case["right"]), **case.get("overrides", {})}
    if case.get("omitScope"):
        del a["emissions_scope"]
        del b["emissions_scope"]
    assert compare_series(a, b) == case["expected"]
    assert compare_series(b, a) == case["expected"]
