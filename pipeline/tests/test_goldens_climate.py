"""ACE audit section 12 versus the release and its current FAOSTAT receipts (M4-03)."""

from __future__ import annotations

import csv
import io
import json
import os
from decimal import Decimal
from pathlib import Path

import pytest

from agrinexus import faostat, registry, release
from agrinexus.archive import open_member
from agrinexus.parse import clean_code, clean_m49

# The final column records ACE's historical result for comparison only. The current archive is the
# expected value for the release, so a revision by FAOSTAT is recorded without overwriting it.
CASES = [
    pytest.param("ET", "7020", "7271", None, "276", "2021", "°C", "1.319", id="germany-temperature"),
    pytest.param("SDGB", "24027-_T", "6121", None, "818", "2021", "%", "112.93", id="egypt-water-stress"),
    pytest.param(
        "SDGB", "24028-_T", "6178", None, "470", "2012", "USD/m3", "199.41", id="malta-water-efficiency"
    ),
    pytest.param(
        "GT", "6518", "723113", "3050", "076", "2022", "kt", "2306998.6217", id="brazil-agrifood-emissions"
    ),
]


@pytest.fixture(scope="module")
def climate_release() -> Path:
    path = os.environ.get("AGRINEXUS_CLIMATE_RELEASE")
    if not path:
        pytest.skip("set AGRINEXUS_CLIMATE_RELEASE to a built real M4 release")
    return Path(path)


def test_real_climate_reconciliation_covers_every_new_domain(climate_release: Path) -> None:
    report = json.loads((climate_release / "validation.json").read_text(encoding="utf-8"))
    assert not report["synthetic"]
    assert report["errors"] == []
    assert report["reconciliation"]["mismatches"] == 0
    strata = {row["stratum"]: row["sampled"] for row in report["reconciliation"]["strata"]}
    assert all(strata[f"domain_{domain}"] > 0 for domain in ("et", "gt", "sdgb", "lc"))


@pytest.mark.parametrize(("domain", "item", "element", "source_code", "m49", "year", "unit", "ace"), CASES)
def test_climate_golden(climate_release, domain, item, element, source_code, m49, year, unit, ace) -> None:
    manifest = json.loads((climate_release / "manifest.json").read_text(encoding="utf-8"))
    assert not manifest["synthetic"]
    receipt_and_archive = faostat.latest_receipt(faostat.default_data_dir(), domain)
    assert receipt_and_archive is not None, f"no intact {domain} archive for golden comparison"
    receipt, archive = receipt_and_archive
    source_release = next(r for r in manifest["sources"] if r["domain"] == domain)
    assert source_release["checksum"] == receipt.sha256

    source = registry.faostat()
    config = source.domain(domain)
    with (
        open_member(archive, config.data_member, faostat.archive_limits(source)) as member,
        io.TextIOWrapper(member, encoding="utf-8-sig", newline="") as text,
    ):
        (source_row,) = (
            row
            for row in csv.DictReader(text)
            if clean_m49(row["Area Code (M49)"]) == m49
            and clean_code(row[config.item_column or "Item Code"]) == item
            and clean_code(row["Element Code"]) == element
            and row["Year"].strip() == year
            and clean_code(row.get("Source Code")) == source_code
        )
    suffix = f".source-{source_code}" if source_code else ""
    series_id = f"faostat.{domain.lower()}.{item}.{element}{suffix}"
    period_id = f"met-{year}" if domain == "ET" else year
    date = f"{int(year) - 1}-12-01" if domain == "ET" else f"{year}-01-01"
    (shard,) = (
        entry
        for entry in manifest["shards"]
        if entry["series_id"] == series_id and entry["period_start"] <= date <= entry["period_end"]
    )
    (obs,) = (
        row
        for row in release.expand_shard(
            json.loads((climate_release / shard["path"]).read_text(encoding="utf-8"))
        )
        if row["geo_id"] == f"m49:{m49}" and row["period_id"] == period_id
    )
    value = source_row["Value"].strip()
    assert obs["source_release_id"] == source_release["source_release_id"]
    assert obs["raw_value"] == value
    assert obs["numeric_value"] == float(value)
    assert obs["flags"] == [source_row["Flag"].strip()]
    assert source_row["Unit"].strip() == unit
    print(
        json.dumps(
            {
                "series": series_id,
                "geo": m49,
                "year": year,
                "edition": source_release["edition"],
                "unit": unit,
                "archive": value,
                "ace_audit": ace,
                "difference": str(Decimal(value) - Decimal(ace)),
            }
        )
    )
