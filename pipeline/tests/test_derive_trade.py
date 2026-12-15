"""Trade balance and unit value (M3-06): Food Trade Navigator's ``balance`` and ``unitValue``, derived.

Vectors from Food Trade Navigator tests/metrics.test.ts at bc39137 ("balance and annual growth handle
missing and ineligible observations": balance(20, 100) = -80, balance(-1, 20) = -21, balance(null, 20) =
null; "matched unit values require a positive quantity and a nonnegative value": unitValue(50, 2.5) =
20000, unitValue(0, 2.5) = 0, unitValue(50, 0) = null, unitValue(-1, 3) = null, unitValue(null, 3) =
null), here as TCL observations. All values are synthetic.
"""

from __future__ import annotations

from typing import Any

import pytest
from test_derive import disp, harmonised, ob, sdef

from agrinexus import contracts, derive, units
from agrinexus.harmonise import Harmonised, Issues
from agrinexus.reconcile import reconcile_derived

TCL = "faostat:TCL:2026-07-24"
UNITS = units.load()
BF, CI = "m49:854", "m49:384"
XV, MV, XQ, MQ = (f"faostat.tcl.15.{e}" for e in ("5922", "5622", "5910", "5610"))
BALANCE_V, BALANCE_Q = "derived.trade_balance.tcl.15.value", "derived.trade_balance.tcl.15.quantity"
UV_M, UV_X = "derived.unit_value.tcl.15.import", "derived.unit_value.tcl.15.export"


@pytest.fixture(scope="module")
def reg() -> derive.Register:
    return derive.load()


def t(sid: str, geo: str, period: str, value: float | None, status: str = "observed") -> dict[str, Any]:
    return ob(sid, geo, period, value, status, rel=TCL)


def tcl_series() -> list[Any]:
    return [sdef(XV, "1000 USD"), sdef(MV, "1000 USD"), sdef(XQ, "t"), sdef(MQ, "t")]


def run(reg: derive.Register, sids: list[str], h: Harmonised) -> tuple[derive.Derived, Issues]:
    issues = Issues()
    return derive.derive(reg.select(sids), h, None, UNITS, disp, issues), issues


def values(d: derive.Derived, sid: str) -> dict[tuple[str, str], float]:
    return {
        (o["geo_id"], o["period_id"]): o["numeric_value"] for o in d.observations if o["series_id"] == sid
    }


def test_register_has_four_series_per_item_from_tcl(reg: derive.Register) -> None:
    trade = [s for s in reg.specs.values() if s.method.method_id in ("trade_balance", "unit_value")]
    assert len(trade) == 44  # eleven items x (value and quantity balance, import and export unit value)
    s = reg.specs[BALANCE_V]
    assert s.inputs == {"exports": XV, "imports": MV}
    assert reg.specs[BALANCE_Q].inputs == {"exports": XQ, "imports": MQ}
    assert reg.specs[UV_M].inputs == {"value": MV, "quantity": MQ}
    assert reg.specs[UV_X].inputs == {"value": XV, "quantity": XQ}
    assert s.label == {"en": "Trade balance (value), wheat", "fr": "Solde commercial (valeur)\u202f: blé"}
    assert reg.specs[UV_M].label["en"] == "Unit value of imports, wheat"
    assert not any(f".tcl.{agg}." in sid for sid in reg.specs for agg in ("1882", "1944"))


def test_ftn_balance_vectors(reg: derive.Register) -> None:
    h = harmonised(
        tcl_series(),
        [
            t(XV, BF, "2023", 20.0), t(MV, BF, "2023", 100.0),  # 20 - 100
            t(XV, BF, "2024", 0.0), t(MV, BF, "2024", 0.0),  # zero is a value
            t(XV, CI, "2024", 50.0),  # no imports that year: no value, never 50
            t(MV, CI, "2023", 20.0),  # no exports: no value
        ],
    )  # fmt: skip
    d, issues = run(reg, [BALANCE_V], h)
    assert values(d, BALANCE_V) == {(BF, "2023"): -80.0, (BF, "2024"): 0.0}
    assert issues.skipped["derived_input_missing"].count == 2


def test_balance_keeps_a_negative_input_as_ftn_does(reg: derive.Register) -> None:
    h = harmonised(tcl_series(), [t(XV, BF, "2024", -1.0), t(MV, BF, "2024", 20.0)])
    d, _ = run(reg, [BALANCE_V], h)
    assert values(d, BALANCE_V) == {(BF, "2024"): -21.0}


@pytest.mark.parametrize("status", ["censored", "suppressed", "not_applicable", "modelled", "missing"])
def test_balance_refuses_an_unusable_input(reg: derive.Register, status: str) -> None:
    h = harmonised(tcl_series(), [t(XV, BF, "2024", 10.0), t(MV, BF, "2024", None, status)])
    d, issues = run(reg, [BALANCE_V], h)
    assert not d.observations and issues.skipped["derived_input_unusable"].count == 1


def test_ftn_unit_value_vectors(reg: derive.Register) -> None:
    h = harmonised(
        tcl_series(),
        [
            t(MV, BF, "2020", 50.0), t(MQ, BF, "2020", 2.5),  # 1000 * 50 / 2.5 = 20,000 USD/t
            t(MV, BF, "2021", 0.0), t(MQ, BF, "2021", 2.5),  # 0
            t(MV, BF, "2022", 50.0), t(MQ, BF, "2022", 0.0),  # zero quantity: no value
            t(MV, BF, "2023", -1.0), t(MQ, BF, "2023", 3.0),  # negative value: no value
            t(MV, BF, "2024", None, "missing"), t(MQ, BF, "2024", 3.0),  # missing value: no value
        ],
    )  # fmt: skip
    d, issues = run(reg, [UV_M], h)
    assert values(d, UV_M) == {(BF, "2020"): 20000.0, (BF, "2021"): 0.0}
    assert issues.skipped["derived_zero_denominator"].count == 1
    assert issues.skipped["derived_input_unusable"].count == 2


def test_status_is_the_weakest_input(reg: derive.Register) -> None:
    h = harmonised(tcl_series(), [t(XV, BF, "2024", 10.0), t(MV, BF, "2024", 4.0, "imputed")])
    d, _ = run(reg, [BALANCE_V], h)
    (o,) = d.observations
    assert o["status"] == "imputed" and o["flags"] == [] and o["source_row_ref"] is None
    assert o["transformation_id"] == "trade_balance@1.0.0"


def test_records_validate_with_units_and_themes(reg: derive.Register) -> None:
    h = harmonised(
        tcl_series(),
        [t(XV, BF, "2024", 10.0), t(MV, BF, "2024", 4.0), t(MQ, BF, "2024", 2.0)],
    )
    d, _ = run(reg, [BALANCE_V, UV_M], h)
    recs = {r["series_id"]: r for r in d.series}
    for r in recs.values():
        contracts.validate(
            "series", {**r, "citation": "x", "licence_id": "L-01", "permission_status": "cleared"}
        )
        assert r["provenance_class"] == "derived" and r["aggregation_rule"] == "none"
    for ind in d.indicators:
        contracts.validate("derived-indicator", ind)
    assert recs[BALANCE_V]["unit"]["code"] == "1000 USD"
    assert recs[UV_M]["unit"]["code"] == "USD/t"
    assert "nominal" in recs[UV_M]["definition"]["en"]
    assert reg.specs[BALANCE_V].method.theme == "trade.balance"
    assert reg.specs[UV_M].method.theme == "trade.unit_value"


def test_a_balance_of_two_units_is_an_error(reg: derive.Register) -> None:
    h = harmonised([sdef(XV, "1000 USD"), sdef(MV, "t")], [t(XV, BF, "2024", 1.0), t(MV, BF, "2024", 1.0)])
    _, issues = run(reg, [BALANCE_V], h)
    assert "derived_unit_mismatch" in issues.errors


def test_unit_value_inputs_must_be_1000_usd_and_tonnes(reg: derive.Register) -> None:
    h = harmonised([sdef(MV, "USD"), sdef(MQ, "t")], [t(MV, BF, "2024", 1.0), t(MQ, BF, "2024", 1.0)])
    _, issues = run(reg, [UV_M], h)
    assert "derived_unit_mismatch" in issues.errors


def check(reg: derive.Register) -> tuple[Harmonised, derive.Derived]:
    h = harmonised(
        tcl_series(),
        [
            t(XV, BF, "2024", 30.0), t(MV, BF, "2024", 100.0), t(MQ, BF, "2024", 40.0),
            t(XQ, BF, "2024", 12.0), t(XV, CI, "2024", 7.0), t(MQ, CI, "2024", 0.0), t(MV, CI, "2024", 5.0),
        ],
    )  # fmt: skip
    d, _ = run(reg, [BALANCE_V, BALANCE_Q, UV_M, UV_X], h)
    return h, d


def test_independent_check_agrees_on_trade_methods(reg: derive.Register) -> None:
    h, d = check(reg)
    out = reconcile_derived(h.observations, d.observations, d.indicators, {})
    # Value balance: BF and CI; quantity balance: BF; unit value of imports: BF (CI's quantity is zero);
    # unit value of exports: BF.
    assert (out["checked"], out["mismatches"]) == (5, 0), out["examples"]


@pytest.mark.parametrize(
    "tamper",
    [
        lambda obs: obs[0].update(numeric_value=obs[0]["numeric_value"] + 1.0),
        lambda obs: obs.pop(),
    ],
)
def test_independent_check_catches_a_changed_trade_value(reg: derive.Register, tamper: Any) -> None:
    h, d = check(reg)
    tamper(d.observations)
    assert reconcile_derived(h.observations, d.observations, d.indicators, {})["mismatches"] == 1
