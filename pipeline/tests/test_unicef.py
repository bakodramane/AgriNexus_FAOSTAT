"""UNICEF SDMX adapter (M2-05): query, structure checks, receipts, offline registration, quarantine.

All on the synthetic fixture in fixtures/unicef/NUTRITION (labelled "Synthetic test data") and a fake
HTTP transport; nothing reaches the API.
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

import httpx
import pytest

from agrinexus import registry, unicef
from agrinexus.net import Http

FIX = Path(__file__).resolve().parents[2] / "fixtures" / "unicef" / "NUTRITION"


@pytest.fixture
def src() -> registry.SdmxSource:
    return registry.sdmx(source_id="unicef_jme")


def _http(files: dict[str, bytes], seen: list[str]) -> Http:
    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(str(request.url))
        path = request.url.path
        body = files["structure"] if "/dataflow/" in path else files["data"]
        return httpx.Response(200, content=body, headers={"Content-Length": str(len(body))})

    client = httpx.Client(transport=httpx.MockTransport(handler))
    return Http(["sdmx.data.unicef.org"], client=client, min_interval=0, sleep=lambda _s: None)


def _files() -> dict[str, bytes]:
    return {"data": (FIX / "NUTRITION.csv").read_bytes(), "structure": (FIX / "structure.json").read_bytes()}


def test_fetch_checks_and_records_both_files(tmp_path: Path, src: registry.SdmxSource) -> None:
    seen: list[str] = []
    status, receipt = unicef.fetch(src, tmp_path, _http(_files(), seen))
    assert status == "downloaded"
    assert receipt.rows == 12 and receipt.retrieved_at_utc and receipt.mode == "api"
    assert receipt.dimensions == list(src.dimensions)
    assert receipt.version.endswith(receipt.sha256[:12])
    assert seen[0] == src.structure_url and seen[1] == src.data_url
    found = unicef.latest(tmp_path, src)
    assert found is not None and found[0].sha256 == receipt.sha256
    # The same bytes again keep the first receipt and report a cache hit.
    status2, receipt2 = unicef.fetch(src, tmp_path, _http(_files(), []))
    assert status2 == "cached" and receipt2.registered_at_utc == receipt.registered_at_utc


def test_offline_registration_has_no_retrieval_time(tmp_path: Path, src: registry.SdmxSource) -> None:
    receipt = unicef.import_local(src, FIX, tmp_path / "data")
    assert receipt.retrieved_at_utc is None and receipt.mode == "local"
    assert receipt.version.startswith("local_")
    assert unicef.latest(tmp_path / "data", src) is not None


def _input(tmp_path: Path, data: bytes | None = None, structure: bytes | None = None) -> Path:
    d = tmp_path / "in"
    d.mkdir()
    (d / "NUTRITION.csv").write_bytes(data if data is not None else (FIX / "NUTRITION.csv").read_bytes())
    (d / "structure.json").write_bytes(
        structure if structure is not None else (FIX / "structure.json").read_bytes()
    )
    return d


def _quarantined(tmp_path: Path, src: registry.SdmxSource, d: Path, expect: str) -> None:
    with pytest.raises(unicef.Quarantined) as exc:
        unicef.import_local(src, d, tmp_path / "data")
    assert expect in str(exc.value), str(exc.value)
    assert (exc.value.path / "receipt.json").is_file()
    assert unicef.latest(tmp_path / "data", src) is None


def test_a_changed_header_is_quarantined(tmp_path: Path, src: registry.SdmxSource) -> None:
    text = (FIX / "NUTRITION.csv").read_text(encoding="utf-8").replace("OBS_VALUE", "VALUE", 1)
    _quarantined(tmp_path, src, _input(tmp_path, data=text.encode()), "columns differ")


def test_unrequested_codes_are_quarantined(tmp_path: Path, src: registry.SdmxSource) -> None:
    text = (FIX / "NUTRITION.csv").read_text(encoding="utf-8")
    text = text.replace("BFA,NT_ANT_HAZ_NE2_MOD,_T,", "BFA,NT_ANT_HAZ_NE2_MOD,F,", 1)
    _quarantined(tmp_path, src, _input(tmp_path, data=text.encode()), "SEX has codes that were not requested")


def test_a_different_dimension_order_is_quarantined(tmp_path: Path, src: registry.SdmxSource) -> None:
    payload = json.loads((FIX / "structure.json").read_text(encoding="utf-8"))
    dsd = payload["data"]["dataStructures"][0]["dataStructureComponents"]["dimensionList"]["dimensions"]
    first, second = (d for d in dsd if d["id"] in ("SEX", "AGE"))
    first["position"], second["position"] = second["position"], first["position"]
    _quarantined(
        tmp_path, src, _input(tmp_path, structure=json.dumps(payload).encode()), "key dimensions are"
    )


def test_a_requested_code_missing_from_its_codelist_is_quarantined(
    tmp_path: Path, src: registry.SdmxSource
) -> None:
    payload = json.loads((FIX / "structure.json").read_text(encoding="utf-8"))
    for cl in payload["data"]["codelists"]:
        cl["codes"] = [c for c in cl["codes"] if c["id"] != "NT_ANT_WHZ_NE2"]
    _quarantined(
        tmp_path, src, _input(tmp_path, structure=json.dumps(payload).encode()), "not in its codelist"
    )


def test_a_structure_for_another_dataflow_is_quarantined(tmp_path: Path, src: registry.SdmxSource) -> None:
    payload = json.loads((FIX / "structure.json").read_text(encoding="utf-8"))
    payload["data"]["dataflows"][0]["id"] = "OTHER"
    _quarantined(tmp_path, src, _input(tmp_path, structure=json.dumps(payload).encode()), "structure:")


def test_read_structure_gives_codelists_by_dimension_and_attribute(src: registry.SdmxSource) -> None:
    st = unicef.read_structure(json.loads((FIX / "structure.json").read_text(encoding="utf-8")), src)
    assert st.dimensions == src.dimensions
    assert "NT_ANT_HAZ_NE2_MOD" in st.codes["INDICATOR"]
    assert "PCNT" in st.attribute_codes["UNIT_MEASURE"]
    assert {"RA", "RP"} <= set(st.attribute_codes["OBS_STATUS"])


def test_a_partial_query_result_is_not_resumed(tmp_path: Path, src: registry.SdmxSource) -> None:
    part = unicef.source_dir(tmp_path, src) / ".incoming" / "NUTRITION.csv.part"
    part.parent.mkdir(parents=True)
    part.write_bytes(b"stale bytes from an earlier attempt")
    _status, receipt = unicef.fetch(src, tmp_path, _http(_files(), []))
    assert receipt.rows == 12 and not part.exists()


def test_a_missing_input_file_is_refused(tmp_path: Path, src: registry.SdmxSource) -> None:
    d = _input(tmp_path)
    (d / "structure.json").unlink()
    with pytest.raises(FileNotFoundError):
        unicef.import_local(src, d, tmp_path / "data")


def test_a_tampered_accepted_file_is_not_latest(tmp_path: Path, src: registry.SdmxSource) -> None:
    receipt = unicef.import_local(src, FIX, tmp_path / "data")
    path = unicef.source_dir(tmp_path / "data", src) / receipt.version / receipt.file
    shutil.copyfile(path, tmp_path / "copy.csv")
    path.write_text("tampered", encoding="utf-8")
    assert unicef.latest(tmp_path / "data", src) is None
