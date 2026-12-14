"""FAOSTAT bulk adapter (R-DATA-01, R-DATA-02, P-PL-01, P-PL-02).

Bulk downloads are the only FAOSTAT route: no API, no credentials. Two modes produce one on-disk
contract, so later steps do not care how an archive arrived:

    <data>/raw/faostat/<DOMAIN>/<version>/<file>           the official archive, byte for byte
    <data>/raw/faostat/<DOMAIN>/<version>/receipt.json     fetch receipt
    <data>/raw/faostat/<DOMAIN>/latest.json                pointer to the newest accepted version
    <data>/quarantine/faostat/<DOMAIN>/<version>/...        archives whose layout changed or is unreviewed

``version`` is ``<catalogue DateUpdate>_<sha256[:12]>`` (``local`` replaces the date when unknown),
so each distinct archive is cached exactly once.

Ported from AgriClimate Explorer ``pipeline/pipeline/adapters/faostat.py`` (91c7983) and AgriWorld
``pipelines/agriworld_pipeline/acquisition/catalogue.py`` and ``bulk.py`` (ee36c4a).
"""

from __future__ import annotations

import codecs
import csv
import io
import json
import logging
import os
import shutil
from dataclasses import asdict, dataclass, field
from datetime import UTC, datetime
from pathlib import Path, PurePosixPath
from typing import Any
from urllib.parse import urlsplit

import polars as pl

from agrinexus import __version__
from agrinexus.archive import ArchiveLimits, UnsafeArchiveError, inspect, open_member
from agrinexus.net import DownloadError, Http, redact, sha256_file
from agrinexus.parse import FLAG_STATUS, clean_code
from agrinexus.registry import FaostatDomain, FaostatSource

log = logging.getLogger(__name__)

MAX_CATALOGUE_BYTES = 5 * 1024 * 1024
CATALOGUE_KEYS = ("DatasetCode", "DatasetName", "FileLocation", "DateUpdate")


class SourceChanged(RuntimeError):
    """The publisher's catalogue or archive no longer matches the register. Needs human review."""


class Quarantined(RuntimeError):
    """An archive was kept aside, not accepted. ``path`` holds the archive and its report."""

    def __init__(self, message: str, path: Path) -> None:
        super().__init__(message)
        self.path = path


# -- catalogue ---------------------------------------------------------------------------------------


@dataclass(frozen=True)
class CatalogueEntry:
    code: str
    name: str
    url: str
    date_update: str | None
    file_size: str | None
    file_rows: int | None
    topic: str = ""


def parse_catalogue(payload: Any, allowed_hosts: tuple[str, ...]) -> dict[str, CatalogueEntry]:
    """Parse ``datasets_E.json``. Any structural change raises :class:`SourceChanged`."""
    try:
        entries = payload["Datasets"]["Dataset"]
    except (KeyError, TypeError) as exc:
        raise SourceChanged("FAOSTAT catalogue structure changed: Datasets.Dataset is missing") from exc
    if not isinstance(entries, list) or not entries:
        raise SourceChanged("FAOSTAT catalogue lists no datasets")
    out: dict[str, CatalogueEntry] = {}
    for e in entries:
        if not isinstance(e, dict) or any(k not in e for k in CATALOGUE_KEYS):
            raise SourceChanged(f"catalogue entry lacks one of {CATALOGUE_KEYS}")
        url = str(e["FileLocation"]).strip()
        parts = urlsplit(url)
        if parts.scheme != "https" or parts.hostname not in allowed_hosts:
            raise SourceChanged(f"catalogue points {e['DatasetCode']} at an unexpected host: {redact(url)}")
        rows = e.get("FileRows")
        code = str(e["DatasetCode"]).strip()
        out[code] = CatalogueEntry(
            code=code,
            name=str(e["DatasetName"]).strip(),
            url=url,
            date_update=(str(e["DateUpdate"]).strip() or None) if e["DateUpdate"] is not None else None,
            file_size=e.get("FileSize"),
            file_rows=int(rows) if isinstance(rows, (int, str)) and str(rows).isdigit() else None,
            topic=str(e.get("Topic") or "").strip(),
        )
    return out


def entry_for(catalogue: dict[str, CatalogueEntry], domain: FaostatDomain) -> CatalogueEntry:
    entry = catalogue.get(domain.code)
    if entry is None:
        raise SourceChanged(f"{domain.code} is no longer listed in the FAOSTAT bulk catalogue")
    if PurePosixPath(urlsplit(entry.url).path).name != domain.file:
        raise SourceChanged(
            f"catalogue file for {domain.code} changed to {PurePosixPath(urlsplit(entry.url).path).name!r} "
            f"(register expects {domain.file!r}); review before updating config/sources.yaml"
        )
    return entry


# -- receipts ----------------------------------------------------------------------------------------


@dataclass
class Receipt:
    """Fetch receipt (R-DATA-02). Real retrieval time only; ``None`` when it is not known."""

    source_id: str
    domain: str
    dataset_name: str
    licence: str
    mode: str  # "bulk" | "local"
    url: str
    url_inferred: bool
    file: str
    version: str
    catalogue_date_update: str | None
    retrieved_at_utc: str | None
    registered_at_utc: str
    etag: str | None
    last_modified: str | None
    sha256: str
    bytes: int
    expected_format: str
    encoding: str
    members: list[str]
    columns: list[str]
    flags: dict[str, str]
    pipeline_version: str = __version__
    catalogue_file_rows: int | None = None
    notes: list[str] = field(default_factory=list)

    def write(self, path: Path) -> None:
        path.write_text(json.dumps(asdict(self), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    @classmethod
    def read(cls, path: Path) -> Receipt:
        return cls(**json.loads(path.read_text(encoding="utf-8")))


def _now() -> str:
    return datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def domain_dir(data_dir: Path, domain: str) -> Path:
    return data_dir / "raw" / "faostat" / domain


def catalogue_dir(data_dir: Path) -> Path:
    return data_dir / "raw" / "faostat" / "catalogue"


@dataclass(frozen=True)
class CachedCatalogue:
    """Pinned local copy of FAOSTAT's ``datasets_E.json`` (M5-06, R-FAO-01)."""

    path: Path
    catalogue_date: str
    catalogue_url: str
    sha256: str
    retrieved_at_utc: str
    entries: dict[str, CatalogueEntry]


def cache_catalogue_bytes(
    data_dir: Path,
    body: bytes,
    source: FaostatSource,
    *,
    retrieved_at_utc: str | None = None,
) -> CachedCatalogue:
    """Validate and cache ``datasets_E.json`` under ``<data>/raw/faostat/catalogue/``."""
    import hashlib

    try:
        payload = json.loads(body)
    except json.JSONDecodeError as exc:
        raise SourceChanged("FAOSTAT catalogue is not valid JSON") from exc
    entries = parse_catalogue(payload, source.allowed_hosts)
    sha = hashlib.sha256(body).hexdigest()
    now_utc = retrieved_at_utc or _now()
    cat_date = now_utc[:10]
    version = f"{cat_date}_{sha[:12]}"
    vdir = catalogue_dir(data_dir) / version
    cat_path = vdir / "datasets_E.json"
    receipt_path = vdir / "receipt.json"
    if not receipt_path.is_file() or not cat_path.is_file() or sha256_file(cat_path) != sha:
        vdir.mkdir(parents=True, exist_ok=True)
        cat_path.write_bytes(body)
        receipt_path.write_text(
            json.dumps(
                {
                    "catalogue_date": cat_date,
                    "catalogue_url": source.catalogue_url,
                    "retrieved_at_utc": now_utc,
                    "sha256": sha,
                    "bytes": len(body),
                    "datasets": len(entries),
                    "version": version,
                    "pipeline_version": __version__,
                },
                indent=2,
                ensure_ascii=False,
            )
            + "\n",
            encoding="utf-8",
        )
    else:
        existing = json.loads(receipt_path.read_text(encoding="utf-8"))
        cat_date = str(existing.get("catalogue_date") or cat_date)
        now_utc = str(existing.get("retrieved_at_utc") or now_utc)
    pointer = catalogue_dir(data_dir) / "latest.json"
    pointer.write_text(json.dumps({"version": version}) + "\n", encoding="utf-8")
    return CachedCatalogue(
        path=cat_path,
        catalogue_date=cat_date,
        catalogue_url=source.catalogue_url,
        sha256=sha,
        retrieved_at_utc=now_utc,
        entries=entries,
    )


def fetch_and_cache_catalogue(http: Http, source: FaostatSource, data_dir: Path) -> CachedCatalogue:
    """Download ``datasets_E.json`` and persist it under ``<data>/raw/faostat/catalogue/``."""
    body = http.get_bytes(source.catalogue_url, max_bytes=MAX_CATALOGUE_BYTES)
    return cache_catalogue_bytes(data_dir, body, source)


def cached_catalogue(data_dir: Path, allowed_hosts: tuple[str, ...]) -> CachedCatalogue | None:
    """Return the latest intact cached ``datasets_E.json``, or ``None`` if absent or damaged."""
    pointer = catalogue_dir(data_dir) / "latest.json"
    if not pointer.is_file():
        return None
    version = json.loads(pointer.read_text(encoding="utf-8"))["version"]
    vdir = catalogue_dir(data_dir) / _safe_segment(version)
    receipt_path = vdir / "receipt.json"
    cat_path = vdir / "datasets_E.json"
    if not receipt_path.is_file() or not cat_path.is_file():
        return None
    receipt = json.loads(receipt_path.read_text(encoding="utf-8"))
    if sha256_file(cat_path) != receipt.get("sha256"):
        log.warning(
            "cached FAOSTAT catalogue fails its checksum; re-fetch with `agrinexus fetch faostat --catalogue`"
        )
        return None
    payload = json.loads(cat_path.read_text(encoding="utf-8"))
    entries = parse_catalogue(payload, allowed_hosts)
    return CachedCatalogue(
        path=cat_path,
        catalogue_date=str(receipt["catalogue_date"]),
        catalogue_url=str(receipt["catalogue_url"]),
        sha256=str(receipt["sha256"]),
        retrieved_at_utc=str(receipt["retrieved_at_utc"]),
        entries=entries,
    )


def latest_receipt(data_dir: Path, domain: str) -> tuple[Receipt, Path] | None:
    """The newest accepted receipt and archive path, if its archive is present and intact."""
    pointer = domain_dir(data_dir, domain) / "latest.json"
    if not pointer.is_file():
        return None
    version = json.loads(pointer.read_text(encoding="utf-8"))["version"]
    vdir = domain_dir(data_dir, domain) / _safe_segment(version)
    receipt = Receipt.read(vdir / "receipt.json")
    archive = vdir / receipt.file
    if not archive.is_file() or sha256_file(archive) != receipt.sha256:
        log.warning("cached %s archive is missing or fails its checksum; it will be fetched again", domain)
        return None
    return receipt, archive


def _safe_segment(name: str) -> str:
    if not name or "/" in name or "\\" in name or name in {".", ".."}:
        raise ValueError(f"unsafe path segment {name!r}")
    return name


# -- archive layout check ----------------------------------------------------------------------------


@dataclass
class Layout:
    members: list[str]
    columns: list[str]
    encoding_ok: bool
    flags: dict[str, str]


def read_layout(archive: Path, domain: FaostatDomain, limits: ArchiveLimits) -> Layout:
    """Members, data header, UTF-8 validity of the data file, and the archive's flag table."""
    files = inspect(archive, limits)
    members = sorted(i.filename for i in files)
    data_member = next((m for m in members if m.endswith("All_Data_(Normalized).csv")), None)
    if data_member is None:
        return Layout(members, [], False, {})
    encoding_ok = True
    decoder = codecs.getincrementaldecoder("utf-8")(errors="strict")
    header_text = ""
    with open_member(archive, data_member, limits) as fh:
        try:
            while chunk := fh.read(1 << 20):
                text = decoder.decode(chunk)
                if not header_text or "\n" not in header_text:
                    header_text += text[:4096]
            decoder.decode(b"", final=True)
        except UnicodeDecodeError:
            encoding_ok = False
    header = next(csv.reader(io.StringIO(header_text.lstrip("﻿").splitlines()[0]))) if header_text else []
    flags: dict[str, str] = {}
    flag_member = next((m for m in members if m.endswith("_Flags.csv")), None)
    if flag_member:
        with open_member(archive, flag_member, limits) as fh:
            text = fh.read().decode("utf-8", errors="replace").lstrip("﻿")
        rows = list(csv.reader(io.StringIO(text)))
        for row in rows[1:]:
            if row and row[0].strip():
                flags[row[0].strip()] = row[1].strip() if len(row) > 1 else ""
    return Layout(members, [c.strip() for c in header], encoding_ok, flags)


def layout_problems(layout: Layout, domain: FaostatDomain) -> list[str]:
    problems: list[str] = []
    if not domain.reviewed:
        problems.append(
            f"{domain.code} has no reviewed layout in config/sources.yaml; record its members and columns "
            "from this report after checking them"
        )
        return problems
    expected_members = sorted(domain.expected_members or ())
    if layout.members != expected_members:
        added = sorted(set(layout.members) - set(expected_members))
        removed = sorted(set(expected_members) - set(layout.members))
        problems.append(f"members changed: added {added}, removed {removed}")
    if domain.columns is not None and layout.columns != list(domain.columns):
        problems.append(f"data columns changed: expected {list(domain.columns)}, found {layout.columns}")
    if not layout.encoding_ok:
        problems.append("data file is not valid UTF-8")
    unmapped = sorted(set(layout.flags) - set(FLAG_STATUS))
    if unmapped:
        problems.append(f"flags without a status mapping: {unmapped}")
    return problems


# -- accept or quarantine ----------------------------------------------------------------------------


def _accept_or_quarantine(
    *,
    incoming: Path,
    data_dir: Path,
    source: FaostatSource,
    domain: FaostatDomain,
    receipt_base: dict[str, Any],
    sha: str,
) -> tuple[Receipt, Path]:
    limits = archive_limits(source)
    date = (receipt_base.get("catalogue_date_update") or "")[:10] or "local"
    version = f"{date}_{sha[:12]}"
    try:
        layout = read_layout(incoming, domain, limits)
        problems = layout_problems(layout, domain)
    except UnsafeArchiveError as exc:
        layout = Layout([], [], False, {})
        problems = [f"unsafe or unreadable archive: {exc}"]

    receipt = Receipt(
        **receipt_base,
        version=version,
        registered_at_utc=_now(),
        sha256=sha,
        bytes=incoming.stat().st_size,
        expected_format=source.expected_format,
        encoding="utf-8" if layout.encoding_ok else "invalid",
        members=layout.members,
        columns=layout.columns,
        flags=layout.flags,
    )
    if problems:
        qdir = data_dir / "quarantine" / "faostat" / domain.code / version
        qdir.mkdir(parents=True, exist_ok=True)
        shutil.move(str(incoming), qdir / domain.file)
        receipt.notes = problems
        receipt.write(qdir / "receipt.json")
        raise Quarantined(f"{domain.code} archive quarantined: " + "; ".join(problems), qdir)

    vdir = domain_dir(data_dir, domain.code) / version
    cached_archive = vdir / domain.file
    if (vdir / "receipt.json").is_file():
        # Identical bytes already cached: one archive per version. Repair a damaged copy in place.
        if cached_archive.is_file() and sha256_file(cached_archive) == sha:
            incoming.unlink()
        else:
            shutil.move(str(incoming), cached_archive)
        receipt = Receipt.read(vdir / "receipt.json")
    else:
        vdir.mkdir(parents=True, exist_ok=True)
        shutil.move(str(incoming), vdir / domain.file)
        receipt.write(vdir / "receipt.json")
    pointer = domain_dir(data_dir, domain.code) / "latest.json"
    pointer.write_text(json.dumps({"version": version}) + "\n", encoding="utf-8")
    return receipt, vdir / domain.file


def archive_limits(source: FaostatSource) -> ArchiveLimits:
    return ArchiveLimits(
        max_members=source.limits.max_members,
        max_member_bytes=source.limits.max_member_bytes,
        max_uncompressed_bytes=source.limits.max_uncompressed_bytes,
        max_compression_ratio=source.limits.max_compression_ratio,
    )


# -- modes -------------------------------------------------------------------------------------------


@dataclass
class FetchResult:
    status: str  # "downloaded" | "not_modified" | "cached" | "registered"
    receipt: Receipt
    archive: Path


def fetch_catalogue(http: Http, source: FaostatSource) -> dict[str, CatalogueEntry]:
    body = http.get_bytes(source.catalogue_url, max_bytes=MAX_CATALOGUE_BYTES)
    try:
        payload = json.loads(body)
    except json.JSONDecodeError as exc:
        raise SourceChanged("FAOSTAT catalogue is not valid JSON") from exc
    return parse_catalogue(payload, source.allowed_hosts)


def fetch_bulk(
    source: FaostatSource,
    code: str,
    data_dir: Path,
    http: Http,
    *,
    catalogue: dict[str, CatalogueEntry] | None = None,
) -> FetchResult:
    """Fetch one domain's official bulk archive, conditionally, and accept or quarantine it."""
    domain = source.domain(code)
    catalogue = catalogue if catalogue is not None else fetch_catalogue(http, source)
    entry = entry_for(catalogue, domain)
    cached = latest_receipt(data_dir, code)

    incoming = domain_dir(data_dir, code) / ".incoming" / domain.file
    validators = {}
    if cached and cached[0].url == entry.url and cached[0].mode == "bulk":
        validators = {"etag": cached[0].etag, "last_modified": cached[0].last_modified}
    got = http.download(entry.url, incoming, max_bytes=source.limits.max_download_bytes, **validators)
    if got.status == "not_modified":
        if cached is None:  # validators are only sent for an intact cached archive
            raise DownloadError("server answered 304 to a request without validators")
        return FetchResult("not_modified", cached[0], cached[1])

    base = {
        "source_id": source.source_id,
        "domain": code,
        "dataset_name": entry.name,
        "licence": domain.licence,
        "mode": "bulk",
        "url": redact(entry.url),
        "url_inferred": False,
        "file": domain.file,
        "catalogue_date_update": entry.date_update,
        "catalogue_file_rows": entry.file_rows,
        "retrieved_at_utc": _now(),
        "etag": got.etag,
        "last_modified": got.last_modified,
    }
    receipt, archive = _accept_or_quarantine(
        incoming=incoming,
        data_dir=data_dir,
        source=source,
        domain=domain,
        receipt_base=base,
        sha=got.sha256 or "",
    )
    status = "cached" if cached and cached[0].sha256 == receipt.sha256 else "downloaded"
    return FetchResult(status, receipt, archive)


def import_local(source: FaostatSource, code: str, input_dir: Path, data_dir: Path) -> FetchResult:
    """Offline mode: register an official archive supplied by a maintainer.

    The file must sit directly in ``input_dir`` under its official name. A ``datasets_E.json`` saved
    next to it, if present, supplies the catalogue date; otherwise the version is ``local_<sha>``.
    The real retrieval time is unknown, so ``retrieved_at_utc`` is left empty.
    """
    domain = source.domain(code)
    src = input_dir / domain.file
    if src.is_symlink() or not src.is_file():
        raise FileNotFoundError(f"{domain.file} not found as a regular file in {input_dir}")
    date_update = None
    dataset_name = domain.title
    rows = None
    notes = ["registered from a local file; retrieval time unknown"]
    saved = input_dir / "datasets_E.json"
    if saved.is_file():
        catalogue = parse_catalogue(json.loads(saved.read_text(encoding="utf-8")), source.allowed_hosts)
        entry = entry_for(catalogue, domain)
        date_update, dataset_name, rows = entry.date_update, entry.name, entry.file_rows
        notes.append("catalogue date from a saved datasets_E.json")

    incoming = domain_dir(data_dir, code) / ".incoming" / domain.file
    incoming.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, incoming)
    host = source.allowed_hosts[0]
    base = {
        "source_id": source.source_id,
        "domain": code,
        "dataset_name": dataset_name,
        "licence": domain.licence,
        "mode": "local",
        "url": f"https://{host}/production/{domain.file}",
        "url_inferred": True,
        "file": domain.file,
        "catalogue_date_update": date_update,
        "catalogue_file_rows": rows,
        "retrieved_at_utc": None,
        "etag": None,
        "last_modified": None,
    }
    receipt, archive = _accept_or_quarantine(
        incoming=incoming,
        data_dir=data_dir,
        source=source,
        domain=domain,
        receipt_base=base,
        sha=sha256_file(incoming),
    )
    if not receipt.notes:
        receipt.notes = notes
        receipt.write(archive.parent / "receipt.json")
    return FetchResult("registered", receipt, archive)


def read_data(archive: Path, domain: FaostatDomain, limits: ArchiveLimits | None = None) -> pl.DataFrame:
    """The normalised data file as strings only, so ``<2.5``, ``'004``, and empty cells survive intact."""
    with open_member(archive, domain.data_member, limits or ArchiveLimits()) as fh:
        body = fh.read()
    return pl.read_csv(
        io.BytesIO(body), infer_schema=False, encoding="utf8", empty_string_is_null=False, null_values=[]
    )


@dataclass(frozen=True)
class ItemSelection:
    """The rows of chosen items, with what was left out (:func:`read_data_for_items`)."""

    df: pl.DataFrame
    label_pairs: dict[str, set[tuple[str, str]]]  # "areas"/"items" -> (code, label) over every row
    rows_read: int
    rows_dropped: int
    items_dropped: int


def read_data_for_items(
    archive: Path, domain: FaostatDomain, items: set[str], limits: ArchiveLimits | None = None
) -> ItemSelection:
    """The rows of ``items`` only, read row by row so a large data file is never held whole.

    The kept rows are the cells of :func:`read_data`, byte for byte as strings. The area and item labels
    of every row, kept or not, are collected so the code-list check still covers the whole file.
    """
    keep = {clean_code(i) for i in items}
    out = io.StringIO()
    writer = csv.writer(out, lineterminator="\n")
    pairs: dict[str, set[tuple[str, str]]] = {"areas": set(), "items": set()}
    read = dropped = 0
    dropped_items: set[str] = set()
    with open_member(archive, domain.data_member, limits or ArchiveLimits()) as fh:
        text = io.TextIOWrapper(io.BufferedReader(fh, 1 << 20), encoding="utf-8", newline="")
        reader = csv.reader(text)
        header = next(reader)
        writer.writerow(header)
        item_code = domain.item_column or "Item Code"
        item_label = item_code.removesuffix(" Code")
        ac, a, ic, i = (header.index(c) for c in ("Area Code", "Area", item_code, item_label))
        width = len(header)
        for row in reader:
            if len(row) != width:
                raise ValueError(f"{domain.code}: a data row has {len(row)} cells, the header {width}")
            read += 1
            pairs["areas"].add((row[ac], row[a]))
            pairs["items"].add((row[ic], row[i]))
            if clean_code(row[ic]) in keep:
                writer.writerow(row)
            else:
                dropped += 1
                dropped_items.add(row[ic])
    df = pl.read_csv(
        io.BytesIO(out.getvalue().encode("utf-8")),
        infer_schema=False,
        encoding="utf8",
        empty_string_is_null=False,
        null_values=[],
    )
    return ItemSelection(df, pairs, read, dropped, len(dropped_items))


def default_data_dir() -> Path:
    env = os.environ.get("AGRINEXUS_DATA_DIR")
    return Path(env) if env else Path(__file__).resolve().parents[3] / "data"
