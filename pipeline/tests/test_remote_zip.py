"""Ranged reads of remote ZIP members and the French code lists (R-DATA-02, R-SEC-01).

Ported in spirit from AgriWorld ``acquisition/remote_zip.py`` (ee36c4a), which had no tests; the cases
here add ETag pinning, size caps, and CRC checks."""

from __future__ import annotations

import json
import re
import zipfile
from pathlib import Path

import httpx
import polars as pl
import pytest
from conftest import FIXTURES, catalogue_json

from agrinexus import labels
from agrinexus.archive import UnsafeArchiveError
from agrinexus.net import DownloadError, Http
from agrinexus.remote_zip import read_members

FR_DIR = FIXTURES / "QCL-fr"
FR_FILE = "Production_Cultures_ProduitsAnimaux_F_Toutes_les_Données_(Normalisé).zip"
FR_URL = "https://bulks-faostat.fao.org/production/" + FR_FILE
BIG = "Production_Cultures_ProduitsAnimaux_F_Toutes_les_Données_(Normalisé).csv"
RANGE = re.compile(r"^bytes=(\d+)-(\d+)$")


class RangeServer:
    """Serves one archive by ranges; the ETag can change mid-read to simulate a replaced file."""

    def __init__(self, body: bytes, etag: str = '"a1"') -> None:
        self.body, self.etag = body, etag
        self.ranges: list[tuple[int, int]] = []
        self.change_after: int | None = None
        self.catalogue_fr: bytes = b""

    def handler(self, request: httpx.Request) -> httpx.Response:
        if str(request.url).endswith("datasets_F.json"):
            return httpx.Response(200, content=self.catalogue_fr)
        m = RANGE.match(request.headers.get("Range", ""))
        if not m:
            return httpx.Response(200, content=self.body)
        start, end = int(m[1]), min(int(m[2]), len(self.body) - 1)
        self.ranges.append((start, end))
        etag = self.etag
        if self.change_after is not None and len(self.ranges) > self.change_after:
            etag = '"b2"'
        return httpx.Response(
            206,
            content=self.body[start : end + 1],
            headers={"Content-Range": f"bytes {start}-{end}/{len(self.body)}", "ETag": etag},
        )

    def http(self) -> Http:
        return Http(
            ["bulks-faostat.fao.org"],
            client=httpx.Client(transport=httpx.MockTransport(self.handler)),
            min_interval=0,
            sleep=lambda _s: None,
        )


def french_zip(tmp: Path, big_bytes: int = 300_000) -> bytes:
    members = {p.name: p.read_bytes() for p in sorted(FR_DIR.glob("*.csv"))}
    # A large, incompressible data member, as in the real archive, that must never be transferred.
    members[BIG] = bytes((i * 7919) % 251 for i in range(big_bytes))
    with zipfile.ZipFile(tmp / "fr.zip", "w", compression=zipfile.ZIP_STORED) as zf:
        for name, body in members.items():
            zf.writestr(name, body)
    return (tmp / "fr.zip").read_bytes()


def test_reads_only_wanted_members_by_range(tmp_path: Path) -> None:
    body = french_zip(tmp_path)
    srv = RangeServer(body)
    got = read_members(srv.http(), FR_URL, lambda n: n.endswith("_Codezones.csv"))
    assert list(got.members) == ["Production_Cultures_ProduitsAnimaux_F_Codezones.csv"]
    assert got.members["Production_Cultures_ProduitsAnimaux_F_Codezones.csv"].startswith(b"Code zone")
    assert got.archive_bytes == len(body) and got.etag == '"a1"'
    assert got.bytes_fetched < len(body) / 2  # the data member was not read
    assert BIG in got.all_members


def test_a_file_replaced_mid_read_fails(tmp_path: Path) -> None:
    srv = RangeServer(french_zip(tmp_path))
    srv.change_after = 1
    with pytest.raises(DownloadError, match="changed during a ranged read"):
        read_members(srv.http(), FR_URL, lambda n: n.endswith(".csv") and "Toutes" not in n)


def test_transfer_and_member_caps(tmp_path: Path) -> None:
    srv = RangeServer(french_zip(tmp_path))
    with pytest.raises(UnsafeArchiveError, match="declares"):
        read_members(srv.http(), FR_URL, lambda n: n == BIG, max_member_bytes=1000)
    with pytest.raises(DownloadError, match="exceeded"):
        read_members(srv.http(), FR_URL, lambda n: n == BIG, max_member_bytes=10**6, max_fetch=100_000)


def test_corrupted_member_fails_its_crc(tmp_path: Path) -> None:
    body = bytearray(french_zip(tmp_path, big_bytes=10))
    target = b"Burkina Faso"
    at = body.index(target)
    body[at : at + len(target)] = b"Burkina Fasx"  # stored member: flip one byte of its data
    srv = RangeServer(bytes(body))
    with pytest.raises((UnsafeArchiveError, zipfile.BadZipFile)):
        read_members(srv.http(), FR_URL, lambda n: n.endswith("_Codezones.csv"))


def test_server_ignoring_ranges_is_refused(tmp_path: Path) -> None:
    body = french_zip(tmp_path, big_bytes=10)
    http = Http(
        ["bulks-faostat.fao.org"],
        client=httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(200, content=body))),
        min_interval=0,
        sleep=lambda _s: None,
    )
    with pytest.raises(DownloadError, match="HTTP 200 to a range request"):
        read_members(http, FR_URL, lambda n: True)


def test_range_must_match_content_range() -> None:
    http = Http(
        ["bulks-faostat.fao.org"],
        client=httpx.Client(
            transport=httpx.MockTransport(
                lambda r: httpx.Response(206, content=b"xx", headers={"Content-Range": "bytes 5-6/100"})
            )
        ),
        min_interval=0,
        sleep=lambda _s: None,
    )
    with pytest.raises(DownloadError, match="different range"):
        http.get_range(FR_URL, 0, 1)


# -- French labels -------------------------------------------------------------------------------------


def _french_catalogue() -> bytes:
    cat = catalogue_json()
    for entry in cat["Datasets"]["Dataset"]:
        if entry["DatasetCode"] == "QCL":
            entry["FileLocation"] = FR_URL
    return json.dumps(cat).encode()


def test_fetch_and_load_french_labels(tmp_path: Path, source) -> None:
    srv = RangeServer(french_zip(tmp_path))
    srv.catalogue_fr = _french_catalogue()
    receipt, vdir = labels.fetch_french(source, source.domain("QCL"), tmp_path / "data", srv.http())
    assert receipt.language == "fr" and receipt.etag == '"a1"' and receipt.retrieved_at_utc
    assert sorted(receipt.members) == sorted(labels.KINDS)
    assert receipt.members["elements"]["member"].endswith("_F_Éléments.csv")
    loaded_receipt, lists = labels.load_french(tmp_path / "data", "QCL")
    assert loaded_receipt.version == receipt.version
    assert lists["areas"].labels["5000"] == "Monde"
    assert lists["areas"].m49["107"] == "384"
    assert lists["items"].labels["56"] == "Maïs (grain)"
    # A tampered saved list is refused on load.
    (vdir / "areas.csv").write_bytes(b"Code zone,Code M49,Zone\n1,'001,X\n")
    with pytest.raises(labels.LabelError, match="checksum"):
        labels.load_french(tmp_path / "data", "QCL")


ET_FR_URL = "https://bulks-faostat.fao.org/production/Environnement_variation_temperature_F_Toutes_les_Donn%C3%A9es_(Normalis%C3%A9).zip"


def _et_french_zip(tmp: Path, *, rows: list[str]) -> bytes:
    """A French ET archive as FAO publishes it: no item list, months only in the data file (synthetic)."""
    prefix = "Environnement_variation_temperature_F_"
    members = {
        "Codezones.csv": "Code zone,Code M49,Zone\r\n233,'854,Burkina Faso\r\n",
        "Éléments.csv": "Code Élément,Élément\r\n7271,Variation de température\r\n",
        "Symboles.csv": "Symbole,Description\r\nE,Valeur estimée\r\n",
        "Toutes_les_Données_(Normalisé).csv": "Code zone,Code zone (M49),Zone,Code Mois,Mois,"
        "Code Élément,Élément,Code année,Année,Unité,Valeur,Symbole\r\n" + "".join(r + "\r\n" for r in rows),
    }
    path = tmp / "et_fr.zip"
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as zf:
        for name, text in members.items():
            zf.writestr(prefix + name, text.encode("utf-8"))
    return path.read_bytes()


def _et_catalogue() -> bytes:
    cat = catalogue_json()
    entry = dict(cat["Datasets"]["Dataset"][0], DatasetCode="ET", FileLocation=ET_FR_URL)
    cat["Datasets"]["Dataset"].append(entry)
    return json.dumps(cat).encode()


def test_french_items_of_an_archive_without_an_item_list_come_from_its_data(tmp_path: Path, source) -> None:
    row = "233,'854,Burkina Faso,{code},{label},7271,Variation de température,2023,2023,°C,1.0,E"
    srv = RangeServer(
        _et_french_zip(
            tmp_path,
            rows=[
                row.format(code=7020, label="Année météorologique"),
                row.format(code=7001, label="Janvier"),
            ],
        )
    )
    srv.catalogue_fr = _et_catalogue()
    receipt, _ = labels.fetch_french(source, source.domain("ET"), tmp_path / "data", srv.http())
    assert receipt.members["items"]["member"].endswith("_F_Toutes_les_Données_(Normalisé).csv")
    assert receipt.members["items"]["columns"] == ["Code Mois", "Mois"]
    _, lists = labels.load_french(tmp_path / "data", "ET")
    assert lists["items"].labels == {"7001": "Janvier", "7020": "Année météorologique"}
    assert lists["elements"].labels["7271"] == "Variation de température"


def test_a_code_with_two_labels_in_the_data_file_is_refused() -> None:
    header = ["Code Mois", "Mois"]
    year = ["7020", "Année météorologique"]
    with pytest.raises(labels.LabelError, match="two labels"):
        labels.item_list_from_rows([year, ["7020", "Année"]], header, *header)
    body = labels.item_list_from_rows([year, ["7001", "Janvier"]], header, *header)
    assert body.decode() == "Code Mois,Mois\n7001,Janvier\n7020,Année météorologique\n"


def test_missing_french_labels_are_reported(tmp_path: Path) -> None:
    with pytest.raises(labels.LabelError, match="--labels fr"):
        labels.load_french(tmp_path, "QCL")


def test_code_list_parsing_and_display_form() -> None:
    body = "\ufeffArea Code,M49 Code,Area\n41,'156,China; mainland\n96,'344,\"China;  Hong Kong SAR\"\n"
    cl = labels.parse_code_list(body.encode(), "areas")
    assert cl.labels == {"41": "China, mainland", "96": "China, Hong Kong SAR"}
    assert cl.m49 == {"41": "156", "96": "344"}
    with pytest.raises(labels.LabelError, match="twice"):
        labels.parse_code_list(b"Area Code,M49 Code,Area\n1,'004,A\n1,'004,B\n", "areas")
    with pytest.raises(labels.LabelError, match="M49"):
        labels.parse_code_list(b"Area Code,Area\n1,A\n", "areas")
    with pytest.raises(labels.LabelError, match="UTF-8"):
        labels.parse_code_list("Code,Zone\n1,é\n".encode("latin-1"), "areas")


def test_english_code_lists_agree_with_the_data_file(tmp_path: Path) -> None:
    from conftest import fixture_zip

    from agrinexus import faostat, registry

    archive = fixture_zip(tmp_path, "QCL")
    names = [i.filename for i in zipfile.ZipFile(archive).infolist()]
    en = labels.english_code_lists(archive, names, faostat.ArchiveLimits())
    df = faostat.read_data(archive, registry.faostat().domain("QCL"))
    assert labels.check_against_data(df, en) == []
    en["areas"].labels["233"] = "Burkina"
    assert labels.check_against_data(df, en) == ["areas:233: data 'Burkina Faso', code list 'Burkina'"]


def test_a_lossy_code_list_label_is_accepted_and_the_data_label_adopted() -> None:
    """TCL's code list writes every ',' as ';' and "'" as '"': a real ';' in a label cannot be read back."""
    data = "Other meat, salted, dried or smoked; edible flours of meat"
    lossy = "Other meat; salted; dried or smoked; edible flours of meat"
    df = pl.DataFrame({"Area Code": ["4"], "Area": ["Algeria"], "Item Code": ["1164"], "Item": [data]})
    en = {
        "areas": labels.CodeList({"4": "Algeria"}),
        "items": labels.parse_code_list(f'Item Code,CPC Code,Item\n1164,x,"{lossy}"\n'.encode(), "items"),
    }
    assert en["items"].labels["1164"] != data  # display_label reads every '; ' as ', '
    assert labels.check_against_data(df, en) == []
    fixed, adopted = labels.adopt_data_labels(df, en)
    assert fixed["items"].labels["1164"] == data and adopted == ["items:1164"]
    assert fixed["areas"] is not en["areas"] and fixed["areas"].labels == {"4": "Algeria"}
    assert en["items"].labels["1164"] != data  # the input lists are left as they were
    quoted = pl.DataFrame(
        {"Area Code": ["4"], "Area": ["Algeria"], "Item Code": ["831"], "Item": ["Tobacco; 'homogenized'"]}
    )
    en831 = {"areas": en["areas"], "items": labels.CodeList({"831": 'Tobacco; "homogenized"'})}
    assert labels.check_against_data(quoted, en831) == []
    assert labels.adopt_data_labels(quoted, en831)[0]["items"].labels["831"] == "Tobacco; 'homogenized'"
    en_other = {"areas": en["areas"], "items": labels.CodeList({"1164": "Other meat; salted"})}
    assert labels.check_against_data(df, en_other) == [
        f"items:1164: data {data!r}, code list 'Other meat; salted'"
    ]
    assert labels.adopt_data_labels(df, en_other)[1] == []


def test_downloads_ask_for_identity_encoding_and_tolerate_encoded_bodies(tmp_path: Path) -> None:
    import gzip

    payload = b'{"type":"FeatureCollection","features":[]}' * 50
    seen: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request.headers.get("Accept-Encoding", ""))
        packed = gzip.compress(payload)
        return httpx.Response(
            200,
            content=packed,
            headers={"Content-Encoding": "gzip", "Content-Length": str(len(packed))},
        )

    http = Http(
        ["bulks-faostat.fao.org"],
        client=httpx.Client(transport=httpx.MockTransport(handler)),
        min_interval=0,
        sleep=lambda _s: None,
    )
    got = http.download(FR_URL, tmp_path / "x.json", max_bytes=10**6)
    assert seen == ["identity"]
    assert got.bytes == len(payload) and (tmp_path / "x.json").read_bytes() == payload
