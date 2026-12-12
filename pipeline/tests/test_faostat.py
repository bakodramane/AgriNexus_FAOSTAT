"""FAOSTAT bulk adapter end to end on synthetic archives (R-DATA-01, R-DATA-02, P-PL-01, P-PL-02).

Catalogue vectors are ported from AgriWorld tests/python/test_acquisition.py (parse_catalogue) at ee36c4a;
the expected-file check follows AgriClimate Explorer pipeline/pipeline/adapters/faostat.py at 91c7983.
"""

from __future__ import annotations

import dataclasses
import json
import shutil
from pathlib import Path

import httpx
import polars as pl
import pytest
from conftest import BULK, FakeServer, catalogue_json, fixture_zip

from agrinexus import faostat, registry
from agrinexus.registry import FaostatSource

QCL_FILE = "Production_Crops_Livestock_E_All_Data_(Normalized).zip"
HOSTS = ("bulks-faostat.fao.org",)


# -- catalogue ---------------------------------------------------------------------------------------


def test_parse_catalogue_valid() -> None:
    cat = faostat.parse_catalogue(catalogue_json(), HOSTS)
    assert cat["QCL"].file_rows == 8 and cat["QCL"].date_update == "2025-12-31T00:00:00"


@pytest.mark.parametrize(
    "payload", [{}, {"Datasets": {}}, {"Datasets": {"Dataset": []}}, [], {"Datasets": None}]
)
def test_parse_catalogue_schema_change(payload) -> None:
    with pytest.raises(faostat.SourceChanged):
        faostat.parse_catalogue(payload, HOSTS)


def test_parse_catalogue_rejects_missing_keys_and_foreign_hosts() -> None:
    data = catalogue_json()
    del data["Datasets"]["Dataset"][0]["DateUpdate"]
    with pytest.raises(faostat.SourceChanged, match="lacks"):
        faostat.parse_catalogue(data, HOSTS)
    data = catalogue_json()
    data["Datasets"]["Dataset"][0]["FileLocation"] = "https://evil.example/x.zip"
    with pytest.raises(faostat.SourceChanged, match="unexpected host"):
        faostat.parse_catalogue(data, HOSTS)


def test_renamed_file_in_catalogue_needs_review(source: FaostatSource) -> None:
    data = catalogue_json()
    data["Datasets"]["Dataset"][0]["FileLocation"] = (
        BULK + "Production_Crops_Livestock_E_All_Data_(Normalized)_v2.zip"
    )
    cat = faostat.parse_catalogue(data, HOSTS)
    with pytest.raises(faostat.SourceChanged, match="changed"):
        faostat.entry_for(cat, source.domain("QCL"))
    with pytest.raises(faostat.SourceChanged, match="no longer listed"):
        faostat.entry_for(cat, source.domain("CAHD"))


# -- bulk fetch --------------------------------------------------------------------------------------


def test_fetch_writes_a_complete_receipt(tmp_path: Path, server: FakeServer, source: FaostatSource) -> None:
    data = tmp_path / "data"
    result = faostat.fetch_bulk(source, "QCL", data, server.http())
    r = result.receipt
    assert result.status == "downloaded"
    assert result.archive == data / "raw/faostat/QCL" / r.version / QCL_FILE
    assert r.version == f"2025-12-31_{r.sha256[:12]}"
    assert (r.url, r.mode, r.url_inferred, r.licence) == (BULK + QCL_FILE, "bulk", False, "L-01")
    assert r.retrieved_at_utc and r.retrieved_at_utc.endswith("Z")
    assert (r.etag, r.encoding, r.catalogue_date_update) == ('"v1"', "utf-8", "2025-12-31T00:00:00")
    assert r.columns[:3] == ["Area Code", "Area Code (M49)", "Area"] and r.flags["M"].startswith(
        "Missing value"
    )
    assert r.expected_format.startswith("zip/csv")
    on_disk = json.loads((result.archive.parent / "receipt.json").read_text(encoding="utf-8"))
    assert on_disk["sha256"] == r.sha256 and on_disk["bytes"] == result.archive.stat().st_size
    assert json.loads((data / "raw/faostat/QCL/latest.json").read_text())["version"] == r.version
    assert not (data / "raw/faostat/QCL/.incoming" / QCL_FILE).exists()


def test_second_fetch_is_conditional_and_downloads_nothing(
    tmp_path: Path, server: FakeServer, source: FaostatSource
) -> None:
    data = tmp_path / "data"
    first = faostat.fetch_bulk(source, "QCL", data, server.http())
    second = faostat.fetch_bulk(source, "QCL", data, server.http())
    assert second.status == "not_modified" and second.receipt.sha256 == first.receipt.sha256
    assert server.requests[-1].headers["If-None-Match"] == '"v1"'
    assert len(list((data / "raw/faostat/QCL").glob("*/receipt.json"))) == 1


def test_damaged_cache_is_fetched_again_without_validators(
    tmp_path: Path, server: FakeServer, source: FaostatSource
) -> None:
    data = tmp_path / "data"
    first = faostat.fetch_bulk(source, "QCL", data, server.http())
    first.archive.write_bytes(b"tampered")
    again = faostat.fetch_bulk(source, "QCL", data, server.http())
    assert "If-None-Match" not in server.requests[-1].headers
    assert again.archive.read_bytes() != b"tampered" and again.receipt.sha256 == first.receipt.sha256


def test_a_new_archive_gets_a_new_version_and_the_old_one_is_kept(
    tmp_path: Path, server: FakeServer, source: FaostatSource
) -> None:
    data = tmp_path / "data"
    first = faostat.fetch_bulk(source, "QCL", data, server.http())

    def add_row(m: dict[str, bytes]) -> None:
        key = "Production_Crops_Livestock_E_All_Data_(Normalized).csv"
        m[key] += b"233,'854,Burkina Faso,79,'0118,Millet,5510,Production,2023,2023,t,10.000000,E,\r\n"

    server.files[QCL_FILE] = fixture_zip(tmp_path / "v2", "QCL", add_row).read_bytes()
    server.etags[QCL_FILE] = '"v2"'
    second = faostat.fetch_bulk(source, "QCL", data, server.http())
    assert second.status == "downloaded" and second.receipt.version != first.receipt.version
    assert first.archive.is_file() and second.archive.is_file()


@pytest.mark.parametrize(
    "edit,reason",
    [
        (
            lambda m: m.update(
                {k: m[k].replace(b",Note\r\n", b",Notes\r\n", 1) for k in m if "All_Data" in k}
            ),
            "columns changed",
        ),
        (
            lambda m: m.update({"Production_Crops_Livestock_E_Releases.csv": b"Release Code,Release\r\n"}),
            "members changed",
        ),
        (
            lambda m: m.update({k: m[k] + b"Z,Brand-new flag\r\n" for k in m if k.endswith("Flags.csv")}),
            "flags without a status mapping",
        ),
        (
            lambda m: m.update(
                {k: m[k].replace("Côte".encode(), "C\xf4te".encode("latin-1")) for k in m if "All_Data" in k}
            ),
            "not valid UTF-8",
        ),
    ],
    ids=["header", "member", "flag", "encoding"],
)
def test_layout_changes_are_quarantined_not_accepted(
    tmp_path: Path, server: FakeServer, source: FaostatSource, edit, reason: str
) -> None:
    server.files[QCL_FILE] = fixture_zip(tmp_path / "changed", "QCL", edit).read_bytes()
    data = tmp_path / "data"
    with pytest.raises(faostat.Quarantined, match=reason) as info:
        faostat.fetch_bulk(source, "QCL", data, server.http())
    report = json.loads((info.value.path / "receipt.json").read_text(encoding="utf-8"))
    assert any(reason in n for n in report["notes"])
    assert (info.value.path / QCL_FILE).is_file()
    assert not (data / "raw/faostat/QCL/latest.json").exists()


def test_unreviewed_domain_is_quarantined_with_its_observed_layout(
    tmp_path: Path, server: FakeServer, source: FaostatSource
) -> None:
    # RL's layout was reviewed in M2-01; the test needs a domain without one, so it forgets it here.
    rl = dataclasses.replace(source.domain("RL"), members=None, columns=None, inspected=None)
    source = dataclasses.replace(source, domains={**source.domains, "RL": rl})
    members = {
        rl.prefix + "All_Data_(Normalized).csv": b"Area Code,Value,Flag\r\n1,2,A\r\n",
        rl.prefix + "Flags.csv": b"Flag, Description\r\nA,Official figure\r\n",
    }
    from conftest import build_zip

    server.files[rl.file] = build_zip(tmp_path / "rl" / rl.file, members).read_bytes()
    with pytest.raises(faostat.Quarantined, match="no reviewed layout") as info:
        faostat.fetch_bulk(source, "RL", tmp_path / "data", server.http())
    report = json.loads((info.value.path / "receipt.json").read_text(encoding="utf-8"))
    assert report["columns"] == ["Area Code", "Value", "Flag"]
    assert report["members"] == sorted(members)


def test_unsafe_archive_is_quarantined(tmp_path: Path, server: FakeServer, source: FaostatSource) -> None:
    server.files[QCL_FILE] = b"<html>maintenance</html>"
    with pytest.raises(faostat.Quarantined, match="unsafe or unreadable"):
        faostat.fetch_bulk(source, "QCL", tmp_path / "data", server.http())


def test_server_errors_surface_as_download_errors(
    tmp_path: Path, server: FakeServer, source: FaostatSource
) -> None:
    from agrinexus.net import DownloadError

    server.override = lambda r: httpx.Response(500) if r.url.path.endswith(".zip") else None
    with pytest.raises(DownloadError, match="HTTP 500"):
        faostat.fetch_bulk(source, "QCL", tmp_path / "data", server.http(retries=2))


# -- offline mode ------------------------------------------------------------------------------------


def test_offline_import_records_unknown_retrieval_time(tmp_path: Path, source: FaostatSource) -> None:
    inbox = tmp_path / "inbox"
    shutil.copy(fixture_zip(tmp_path, "FS"), inbox.mkdir() or inbox)
    result = faostat.import_local(source, "FS", inbox, tmp_path / "data")
    r = result.receipt
    assert result.status == "registered"
    assert (r.mode, r.url_inferred, r.retrieved_at_utc, r.catalogue_date_update) == (
        "local",
        True,
        None,
        None,
    )
    assert r.version.startswith("local_") and r.licence == "L-01"
    assert "retrieval time unknown" in " ".join(r.notes)


def test_offline_import_uses_a_saved_catalogue(tmp_path: Path, source: FaostatSource) -> None:
    inbox = tmp_path / "inbox"
    inbox.mkdir()
    shutil.copy(fixture_zip(tmp_path, "FS"), inbox)
    (inbox / "datasets_E.json").write_text(json.dumps(catalogue_json()), encoding="utf-8")
    r = faostat.import_local(source, "FS", inbox, tmp_path / "data").receipt
    assert r.catalogue_date_update == "2026-11-23T00:00:00" and r.version.startswith("2026-11-23_")


def test_offline_import_refuses_symlinks_and_missing_files(tmp_path: Path, source: FaostatSource) -> None:
    inbox = tmp_path / "inbox"
    inbox.mkdir()
    with pytest.raises(FileNotFoundError):
        faostat.import_local(source, "FS", inbox, tmp_path / "data")
    real = fixture_zip(tmp_path, "FS")
    try:
        (inbox / real.name).symlink_to(real)
    except OSError as exc:
        if getattr(exc, "winerror", None) == 1314:
            pytest.skip("Windows symlink privilege unavailable")
        raise
    with pytest.raises(FileNotFoundError):
        faostat.import_local(source, "FS", inbox, tmp_path / "data")


def test_offline_and_online_copies_of_one_archive_share_a_version_directory(
    tmp_path: Path, server: FakeServer, source: FaostatSource
) -> None:
    data = tmp_path / "data"
    inbox = tmp_path / "inbox"
    inbox.mkdir()
    (inbox / QCL_FILE).write_bytes(server.files[QCL_FILE])
    (inbox / "datasets_E.json").write_text(json.dumps(catalogue_json()), encoding="utf-8")
    local = faostat.import_local(source, "QCL", inbox, data)
    online = faostat.fetch_bulk(source, "QCL", data, server.http())
    assert local.receipt.version == online.receipt.version
    assert len(list((data / "raw/faostat/QCL").glob("*/receipt.json"))) == 1


# -- reading -----------------------------------------------------------------------------------------


def test_read_data_keeps_published_strings(tmp_path: Path, server: FakeServer, source: FaostatSource) -> None:
    result = faostat.fetch_bulk(source, "FS", tmp_path / "data", server.http())
    df = faostat.read_data(result.archive, source.domain("FS"))
    assert df.columns == list(source.domain("FS").columns or ())
    assert set(df["Value"].to_list()) >= {"<2.5", "<0.1", "", "0", "-1.5", "12.5"}
    assert df["Area Code (M49)"][0] == "'854"
    assert df["Year Code"].to_list()[0] == "20222024"


def test_reading_chosen_items_keeps_their_rows_cell_for_cell(tmp_path: Path) -> None:
    """The streamed reader (large data files, M3-04) agrees with read_data on the rows it keeps."""
    domain = registry.faostat().domain("QCL")
    archive = fixture_zip(tmp_path, "QCL")
    whole = faostat.read_data(archive, domain)
    items = sorted({str(c) for c in whole["Item Code"]})
    assert len(items) > 1
    every = faostat.read_data_for_items(archive, domain, set(items))
    assert every.df.equals(whole) and every.rows_dropped == 0 and every.rows_read == whole.height

    one = items[0]
    some = faostat.read_data_for_items(archive, domain, {one.lstrip("'")})
    kept = whole.filter(pl.col("Item Code").str.strip_chars_start("'") == one.lstrip("'"))
    assert some.df.equals(kept) and some.df.height > 0
    assert some.rows_dropped == whole.height - kept.height and some.items_dropped == len(items) - 1
    # Labels are collected from every row, so the code-list check still covers the whole file.
    assert some.label_pairs["items"] == set(whole.select(["Item Code", "Item"]).unique().iter_rows())
    assert some.label_pairs["areas"] == set(whole.select(["Area Code", "Area"]).unique().iter_rows())
