"""Licence register reader: permission status comes from docs/LICENCE_REGISTER.md only (R-DATA-04)."""

from __future__ import annotations

from pathlib import Path

import pytest

from agrinexus import licences
from agrinexus.licences import LicenceError, require_publishable


def test_reads_the_real_register() -> None:
    table = licences.read_register()
    assert table["L-01"] == ("cleared", False)
    assert table["L-14"] == ("cleared", True)
    assert len(table) >= 14


def test_every_named_licence_is_in_the_register() -> None:
    loaded = licences.load()
    assert {"L-01", "L-02", "L-05", "L-06", "L-12", "L-14"} <= set(loaded)
    assert "UNSD (UN Comtrade) and Eurostat" in loaded["L-02"].citation
    assert "not yet verified" in loaded["L-02"].licence  # owner action 12
    assert loaded["L-01"].licence == "CC BY 4.0"
    # Owner action 19 (D-140): OA carries the licence FAO's metadata and UN DESA give, CC BY 3.0 IGO.
    assert loaded["L-03"].licence == "CC BY 3.0 IGO"
    assert "Licence: CC BY 3.0 IGO." in loaded["L-03"].citation and "CC BY 4.0" not in loaded["L-03"].citation
    assert "MODIS" in loaded["L-06"].citation and "not yet verified" in loaded["L-06"].licence
    assert loaded["L-14"].citation == "Synthetic test data — not real statistics."


def _register(tmp_path: Path, status: str) -> Path:
    path = tmp_path / "REGISTER.md"
    path.write_text(
        "| ID | Dataset | Publisher | Claimed | Attribution | Status | Evidence |\n"
        "|---|---|---|---|---|---|---|\n"
        f"| L-01 | Thing | FAO | CC BY 4.0 | — | {status} | x |\n"
        "| L-02 | Trade matrix | FAO | CC BY 4.0 | — | `cleared` | x |\n"
        "| L-03 | Third party | FAO | CC BY 4.0 | — | `cleared` | x |\n"
        "| L-07 | JME | UNICEF | — | — | `cleared` | x |\n"
        "| L-05 | Other | FAO | CC BY 4.0 | — | `pending` | x |\n"
        "| L-06 | Land cover | FAO | — | — | `cleared` | x |\n"
        "| L-12 | Boundaries | Natural Earth | Public domain | — | `cleared` | x |\n"
        "| L-14 | Fixtures | AgriNexus | Apache-2.0 | — | `cleared` for tests only | x |\n",
        encoding="utf-8",
    )
    return path


@pytest.mark.parametrize("status", ["`pending`", "`restricted`"])
def test_uncleared_licences_are_refused(tmp_path: Path, status: str) -> None:
    table = licences.load(_register(tmp_path, status))
    with pytest.raises(LicenceError, match=status.strip("`")):
        require_publishable(table, "L-01", synthetic=False)


def test_tests_only_licence_is_for_synthetic_releases_only(tmp_path: Path) -> None:
    table = licences.load(_register(tmp_path, "`cleared` (evidence)"))
    assert require_publishable(table, "L-01", synthetic=False).licence_id == "L-01"
    assert require_publishable(table, "L-14", synthetic=True).tests_only
    with pytest.raises(LicenceError, match="tests only"):
        require_publishable(table, "L-14", synthetic=False)
    with pytest.raises(LicenceError, match="synthetic release must cite"):
        require_publishable(table, "L-01", synthetic=True)


def test_unknown_or_unnamed_licences_are_refused(tmp_path: Path) -> None:
    table = licences.load(_register(tmp_path, "`cleared`"))
    with pytest.raises(LicenceError, match="no name"):
        require_publishable(table, "L-09", synthetic=False)


def test_a_row_without_status_is_an_error(tmp_path: Path) -> None:
    with pytest.raises(LicenceError, match="no status"):
        licences.read_register(_register(tmp_path, "cleared"))


def test_names_file_cannot_add_rows_missing_from_the_register(tmp_path: Path) -> None:
    names = tmp_path / "licences.yaml"
    names.write_text("licences:\n  L-77: {licence: X, citation: Y}\n", encoding="utf-8")
    with pytest.raises(LicenceError, match="not in the licence register"):
        licences.load(_register(tmp_path, "`cleared`"), names)
