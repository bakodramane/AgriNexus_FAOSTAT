"""UNICEF SDMX adapter: Joint Malnutrition Estimates (JME), dataflow ``UNICEF:NUTRITION(1.0)`` (M2-05).

Fetch (R-DATA-02, R-SEC-01):

- one data query, built from ``config/sources.yaml`` (dataflow, key dimensions in the structure's order,
  requested codes), and the dataflow's structure message (SDMX-JSON, codelists included);
- both are checked before they are accepted: the structure's dimension order must equal the register's
  (the server pads a short key without error, so a wrong key would silently select other rows), every
  requested code must be in its dimension's codelist, the CSV header must equal the registered columns,
  and every row must carry a requested indicator and sex. Anything else is quarantined with its reasons;
- a receipt records the URLs, retrieval time, SHA-256 of both files, and the columns. A file registered
  offline (``--input``) has no retrieval time and cannot enter a real release, as for FAOSTAT.

Harmonisation (:func:`harmonise`) is in :mod:`agrinexus.jme`.
"""

from __future__ import annotations

import csv
import hashlib
import io
import json
import shutil
from collections.abc import Iterator, Mapping
from dataclasses import asdict, dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from agrinexus import __version__
from agrinexus.net import Http, sha256_file
from agrinexus.registry import SdmxSource

MAX_STRUCTURE_BYTES = 16 * 1024 * 1024
DATA_FILE = "{flow}.csv"
STRUCTURE_FILE = "structure.json"


class SdmxError(RuntimeError):
    """The API answered with something this adapter cannot accept."""


class Quarantined(RuntimeError):
    """A download failed its checks; it was kept for review, not used."""

    def __init__(self, message: str, path: Path) -> None:
        super().__init__(message)
        self.path = path


@dataclass
class SdmxReceipt:
    """Fetch receipt (R-DATA-02). ``retrieved_at_utc`` is ``None`` for a file registered offline."""

    source_id: str
    dataflow: str  # UNICEF,NUTRITION,1.0
    licence: str
    mode: str  # "api" | "local"
    url: str
    structure_url: str
    file: str
    structure_file: str
    version: str
    retrieved_at_utc: str | None
    registered_at_utc: str
    sha256: str
    bytes: int
    structure_sha256: str
    rows: int
    columns: list[str]
    dimensions: list[str]
    expected_format: str
    etag: str | None = None
    last_modified: str | None = None
    pipeline_version: str = __version__
    notes: list[str] = field(default_factory=list)

    def write(self, path: Path) -> None:
        path.write_text(json.dumps(asdict(self), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    @classmethod
    def read(cls, path: Path) -> SdmxReceipt:
        return cls(**json.loads(path.read_text(encoding="utf-8")))


def _now() -> str:
    return datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def source_dir(data_dir: Path, source: SdmxSource) -> Path:
    return data_dir / "raw" / source.source_id / source.dataflow


def data_file_name(source: SdmxSource) -> str:
    return DATA_FILE.format(flow=source.dataflow)


# -- structure ---------------------------------------------------------------------------------------


@dataclass(frozen=True)
class Structure:
    """What the adapter uses from the structure message: dimension order and codelists by dimension."""

    dimensions: tuple[str, ...]
    codes: dict[str, dict[str, dict[str, str]]]  # dimension -> code -> {lang: name}
    attribute_codes: dict[str, dict[str, dict[str, str]]]  # attribute -> code -> {lang: name}


def _codelist_id(urn: str | None) -> str | None:
    # urn:sdmx:org.sdmx.infomodel.codelist.Codelist=UNICEF:CL_COUNTRY(1.0) -> CL_COUNTRY
    if not urn or "=" not in urn:
        return None
    return urn.split("=", 1)[1].split(":", 1)[-1].split("(", 1)[0]


def read_structure(payload: Mapping[str, Any], source: SdmxSource) -> Structure:
    """Parse the SDMX-JSON structure message for the source's dataflow; raise if it is not there."""
    try:
        data = payload["data"]
        flows = [
            f
            for f in data["dataflows"]
            if f.get("id") == source.dataflow and str(f.get("version")) == source.version
        ]
        if len(flows) != 1:
            raise SdmxError(f"structure names {len(flows)} dataflows {source.flow_ref}, not one")
        dsd_ref = str(flows[0]["structure"])
        dsd_id = dsd_ref.split("=", 1)[1].split(":", 1)[-1].split("(", 1)[0]
        dsds = [d for d in data["dataStructures"] if d.get("id") == dsd_id]
        if len(dsds) != 1:
            raise SdmxError(f"structure does not hold the data structure {dsd_id}")
        comps = dsds[0]["dataStructureComponents"]
        dims = sorted(comps["dimensionList"]["dimensions"], key=lambda d: int(d["position"]))
        lists = {
            c["id"]: {
                str(code["id"]): dict(code.get("names") or {"en": code.get("name", "")})
                for code in c["codes"]
            }
            for c in data.get("codelists") or []
        }
    except (KeyError, TypeError, ValueError, IndexError) as exc:
        raise SdmxError(f"structure message is not SDMX-JSON for {source.flow_ref}: {exc!r}") from exc

    def enumerated(component: Mapping[str, Any]) -> dict[str, dict[str, str]]:
        cid = _codelist_id((component.get("localRepresentation") or {}).get("enumeration"))
        return lists.get(cid or "", {})

    return Structure(
        dimensions=tuple(str(d["id"]) for d in dims),
        codes={str(d["id"]): enumerated(d) for d in dims},
        attribute_codes={
            str(a["id"]): enumerated(a) for a in (comps.get("attributeList") or {}).get("attributes") or []
        },
    )


def structure_problems(structure: Structure, source: SdmxSource) -> list[str]:
    problems = []
    if structure.dimensions != source.dimensions:
        problems.append(
            f"key dimensions are {list(structure.dimensions)}, the register has {list(source.dimensions)}"
        )
    for dim, codes in source.key.items():
        known = structure.codes.get(dim, {})
        missing = [c for c in codes if c not in known]
        if missing:
            problems.append(f"{dim}: {missing} not in its codelist")
    return problems


# -- data file ---------------------------------------------------------------------------------------


def iter_rows(path: Path) -> Iterator[dict[str, str]]:
    """Rows of the data CSV as published strings (empty cells stay empty strings)."""
    with path.open(encoding="utf-8", newline="") as fh:
        yield from csv.DictReader(fh)


def data_problems(path: Path, source: SdmxSource) -> tuple[list[str], list[str], int]:
    """Problems with the data file, its header, and its row count."""
    try:
        with path.open(encoding="utf-8", newline="") as fh:
            reader = csv.reader(fh)
            header = next(reader, [])
            problems = []
            if tuple(header) != source.columns:
                problems.append(f"columns differ from the register: {header}")
                return problems, header, 0
            col = {name: i for i, name in enumerate(header)}
            rows = 0
            off: dict[str, set[str]] = {}
            for row in reader:
                rows += 1
                if len(row) != len(header):
                    problems.append(f"row {rows} has {len(row)} cells, not {len(header)}")
                    break
                for dim, codes in source.key.items():
                    if row[col[dim]] not in codes:
                        off.setdefault(dim, set()).add(row[col[dim]])
    except UnicodeDecodeError as exc:
        return [f"not UTF-8: {exc}"], [], 0
    for dim, values in sorted(off.items()):
        problems.append(f"{dim} has codes that were not requested: {sorted(values)[:5]}")
    if rows == 0:
        problems.append("no data rows")
    return problems, header, rows


# -- accept or quarantine ----------------------------------------------------------------------------


def _accept_or_quarantine(
    source: SdmxSource, data_dir: Path, incoming: Path, structure_bytes: bytes, base: dict[str, Any]
) -> SdmxReceipt:
    problems: list[str] = []
    try:
        structure = read_structure(json.loads(structure_bytes), source)
        problems += structure_problems(structure, source)
        dims = list(structure.dimensions)
    except (json.JSONDecodeError, SdmxError) as exc:
        problems.append(f"structure: {exc}")
        dims = []
    data_issues, header, rows = data_problems(incoming, source)
    problems += data_issues
    sha = sha256_file(incoming)
    date = (base["retrieved_at_utc"] or "")[:10] or "local"
    version = f"{date}_{sha[:12]}"
    receipt = SdmxReceipt(
        **base,
        version=version,
        registered_at_utc=_now(),
        sha256=sha,
        bytes=incoming.stat().st_size,
        structure_sha256=_sha_bytes(structure_bytes),
        rows=rows,
        columns=header,
        dimensions=dims,
        expected_format=source.expected_format,
    )
    if problems:
        qdir = data_dir / "quarantine" / source.source_id / source.dataflow / version
        qdir.mkdir(parents=True, exist_ok=True)
        shutil.move(str(incoming), qdir / receipt.file)
        (qdir / STRUCTURE_FILE).write_bytes(structure_bytes)
        receipt.notes = [*receipt.notes, *problems]
        receipt.write(qdir / "receipt.json")
        raise Quarantined(f"{source.source_id} download quarantined: " + "; ".join(problems), qdir)
    vdir = source_dir(data_dir, source) / version
    if (vdir / "receipt.json").is_file() and sha256_file(vdir / receipt.file) == sha:
        incoming.unlink()  # identical bytes already accepted: keep the first receipt
        receipt = SdmxReceipt.read(vdir / "receipt.json")
    else:
        vdir.mkdir(parents=True, exist_ok=True)
        shutil.move(str(incoming), vdir / receipt.file)
        (vdir / STRUCTURE_FILE).write_bytes(structure_bytes)
        receipt.write(vdir / "receipt.json")
    (source_dir(data_dir, source) / "latest.json").write_text(
        json.dumps({"version": receipt.version}) + "\n", encoding="utf-8"
    )
    return receipt


def _sha_bytes(body: bytes) -> str:
    return hashlib.sha256(body).hexdigest()


def fetch(source: SdmxSource, data_dir: Path, http: Http) -> tuple[str, SdmxReceipt]:
    """Fetch the structure and the data query; return ``downloaded`` or ``cached`` and the receipt."""
    cached = latest(data_dir, source)
    structure_bytes = http.get_bytes(source.structure_url, max_bytes=MAX_STRUCTURE_BYTES)
    incoming = source_dir(data_dir, source) / ".incoming" / data_file_name(source)
    # A query result is generated on request: a partial file from an earlier attempt is not resumed.
    incoming.with_name(incoming.name + ".part").unlink(missing_ok=True)
    got = http.download(source.data_url, incoming, max_bytes=source.max_download_bytes)
    base = {
        "source_id": source.source_id,
        "dataflow": source.flow_ref,
        "licence": source.licence,
        "mode": "api",
        "url": source.data_url,
        "structure_url": source.structure_url,
        "file": data_file_name(source),
        "structure_file": STRUCTURE_FILE,
        "retrieved_at_utc": _now(),
        "etag": got.etag,
        "last_modified": got.last_modified,
    }
    receipt = _accept_or_quarantine(source, data_dir, incoming, structure_bytes, base)
    status = "cached" if cached and cached[0].sha256 == receipt.sha256 else "downloaded"
    return status, receipt


def import_local(source: SdmxSource, input_dir: Path, data_dir: Path) -> SdmxReceipt:
    """Offline mode: register a data file and structure message saved from the API by a maintainer.

    ``input_dir`` must hold ``<DATAFLOW>.csv`` (the data query above) and ``structure.json`` (the
    structure query above) as regular files. The retrieval time is unknown, so the file cannot enter a
    real release.
    """
    src, struct = input_dir / data_file_name(source), input_dir / STRUCTURE_FILE
    for path in (src, struct):
        if path.is_symlink() or not path.is_file():
            raise FileNotFoundError(f"{path.name} not found as a regular file in {input_dir}")
    incoming = source_dir(data_dir, source) / ".incoming" / data_file_name(source)
    incoming.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, incoming)
    base = {
        "source_id": source.source_id,
        "dataflow": source.flow_ref,
        "licence": source.licence,
        "mode": "local",
        "url": source.data_url,
        "structure_url": source.structure_url,
        "file": data_file_name(source),
        "structure_file": STRUCTURE_FILE,
        "retrieved_at_utc": None,
        "notes": ["registered from a local file; retrieval time unknown"],
    }
    return _accept_or_quarantine(source, data_dir, incoming, struct.read_bytes(), base)


def latest(data_dir: Path, source: SdmxSource) -> tuple[SdmxReceipt, Path] | None:
    """The newest accepted receipt and data file, if the file is present and intact."""
    pointer = source_dir(data_dir, source) / "latest.json"
    if not pointer.is_file():
        return None
    version = str(json.loads(pointer.read_text(encoding="utf-8"))["version"])
    if "/" in version or "\\" in version or version.startswith("."):
        raise SdmxError(f"unsafe version in {pointer}")
    vdir = source_dir(data_dir, source) / version
    receipt = SdmxReceipt.read(vdir / "receipt.json")
    path = vdir / receipt.file
    if not path.is_file() or sha256_file(path) != receipt.sha256:
        return None
    if _sha_bytes((vdir / receipt.structure_file).read_bytes()) != receipt.structure_sha256:
        return None
    return receipt, path


def load_structure(receipt_path: Path, source: SdmxSource) -> Structure:
    """The accepted structure message next to a data file."""
    return read_structure(json.loads((receipt_path.parent / STRUCTURE_FILE).read_bytes()), source)


def csv_text(rows: list[dict[str, str]], columns: tuple[str, ...]) -> str:
    """A data CSV in the API's layout (for tests and fixtures)."""
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=list(columns), lineterminator="\n")
    w.writeheader()
    for r in rows:
        w.writerow({c: r.get(c, "") for c in columns})
    return buf.getvalue()
