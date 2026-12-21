"""What the data-release workflow adds to a build (M6-06, D-138): refusals, the package, and the source lock.

The builder and ``scripts/check-dist.mjs`` keep their own rules. This module stops a config that could never
be published before an hour is spent building it, packages exactly the files the production gate passed,
and records what was read. Nothing here uploads anything.
"""

from __future__ import annotations

import hashlib
import io
import json
import re
import tarfile
import time
from collections.abc import Mapping
from pathlib import Path
from typing import Any

import pyarrow as pa
import yaml
from jsonschema import Draft202012Validator

from agrinexus import boundaries, faostat, geography, labels, licences, registry, unicef
from agrinexus.release import utc_from_epoch

RELEASE_ID = re.compile(r"\d{4}-\d{2}-[a-z0-9]+(-[a-z0-9]+)*")
CONFIG_PATH = re.compile(r"config/releases/[A-Za-z0-9._-]+\.yaml")
LOCK_SCHEMA = registry.REPO_ROOT / "schemas" / "pipeline" / "source-lock.schema.json"
# Domains that may not enter a public release, whatever their register status.
HELD_DOMAINS = {
    "TM": "bilateral trade is local-only while owner action 12 is open (D-123)",
    "OEA": "OEA is held until its projection start year is verified (owner action 8)",
}
CHUNK = 8 * 1024 * 1024
ZSTD_LEVEL = 10


class Refused(RuntimeError):
    """A release that may not be packaged."""


def sha256_of(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        while block := f.read(1 << 20):
            h.update(block)
    return h.hexdigest()


def config_problems(config: Path, release_id: str, *, register: Path | None = None) -> list[str]:
    """Why this config may not be built for publication; empty when it may."""
    if not RELEASE_ID.fullmatch(release_id):
        return [f"release id {release_id!r} is not of the form YYYY-MM-name"]
    cfg = yaml.safe_load(config.read_text(encoding="utf-8"))
    out: list[str] = []
    if cfg.get("release_id") != release_id:
        out.append(f"the config builds {cfg.get('release_id')!r}, not {release_id!r}")
    if cfg.get("synthetic") is not False:
        out.append("the config does not declare synthetic: false")
    if "trade" in cfg:
        matrix = (cfg["trade"] or {}).get("matrix")
        out.append(f"trade matrix {matrix} adds bilateral flows and regional shares: {HELD_DOMAINS['TM']}")
    listed = {str(d).upper() for d in cfg.get("domains") or []}
    named = {str(s).split(".")[1].upper() for s in cfg.get("series") or [] if str(s).startswith("faostat.")}
    out += [f"domain {d}: {why}" for d, why in HELD_DOMAINS.items() if d in listed | named]

    # Every dataset the config names must be cleared in the licence register (R-DATA-04).
    table = licences.load(register) if register else licences.load()
    source = registry.faostat()
    wanted: list[tuple[str, str]] = []
    for code in sorted((listed | named) - set(HELD_DOMAINS)):
        if code in source.domains:
            wanted.append((code, source.domain(code).licence))
        elif code in listed:
            out.append(f"domain {code} is not in the source register")
    wanted += [(str(sid), registry.sdmx(source_id=str(sid)).licence) for sid in cfg.get("sdmx_sources") or []]
    if cfg.get("boundaries"):
        wanted.append(("boundaries", str(geography.load_config().boundary["licence_id"])))
    for name, licence_id in wanted:
        try:
            licences.require_publishable(table, licence_id, synthetic=False)
        except licences.LicenceError as exc:
            out.append(f"{name}: {exc}")
    return out


class _Frames(io.RawIOBase):
    """Writes a stream as independent zstd frames, which any zstd reader joins."""

    def __init__(self, sink: Any) -> None:
        self.sink = sink
        self.codec = pa.Codec("zstd", compression_level=ZSTD_LEVEL)
        self.pending = bytearray()

    def writable(self) -> bool:
        return True

    def write(self, block: Any) -> int:
        self.pending.extend(block)
        while len(self.pending) >= CHUNK:
            self._frame(CHUNK)
        return len(block)

    def _frame(self, size: int) -> None:
        self.sink.write(self.codec.compress(bytes(self.pending[:size]), asbytes=True))
        del self.pending[:size]

    def finish(self) -> None:
        if self.pending:
            self._frame(len(self.pending))


def write_package(data_dir: Path, out: Path, *, mtime: int) -> dict[str, Any]:
    """``data-<id>.tar.zst`` of a staged ``dist/data/`` (current.json and one release), byte-reproducible."""
    files = sorted((p.relative_to(data_dir).as_posix(), p) for p in data_dir.rglob("*") if p.is_file())
    if not files:
        raise Refused(f"nothing to package in {data_dir}")
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("wb") as sink:
        frames = _Frames(sink)
        with tarfile.open(fileobj=frames, mode="w|", format=tarfile.PAX_FORMAT) as tar:
            for name, path in files:
                info = tarfile.TarInfo(name)
                info.size, info.mtime, info.mode = path.stat().st_size, mtime, 0o644
                with path.open("rb") as body:
                    tar.addfile(info, body)
        frames.finish()
    return {"name": out.name, "bytes": out.stat().st_size, "sha256": sha256_of(out), "files": len(files)}


def unpack_package(package: Path, into: Path) -> None:
    """Extract a package this module wrote (for comparing with a published release)."""
    into.mkdir(parents=True, exist_ok=True)
    plain = into / ".package.tar"
    with (
        pa.OSFile(str(package)) as raw,
        pa.CompressedInputStream(raw, "zstd") as src,
        plain.open("wb") as dst,
    ):
        while block := src.read(CHUNK):
            dst.write(block)
    with tarfile.open(plain) as tar:
        tar.extractall(into, filter="data")
    plain.unlink()


def _entry(
    source_release_id: str,
    kind: str,
    url: str,
    vintage: str | None,
    retrieved: str | None,
    path: Path,
    expected_sha256: str,
    name: str | None = None,
) -> dict[str, Any]:
    if not path.is_file() or sha256_of(path) != expected_sha256:
        raise Refused(f"{source_release_id}: {path.name} is missing or differs from its fetch receipt")
    return {
        "source_release_id": source_release_id,
        "kind": kind,
        "url": url,
        "vintage": vintage,
        "retrieved_at_utc": retrieved,
        "file": name or path.name,
        "bytes": path.stat().st_size,
        "sha256": expected_sha256,
        "retrieval": "bulk",
    }


def _date(stamp: str | None) -> str | None:
    return (stamp or "")[:10] or None


def _faostat_entries(rid: str, code: str, version: str, data_dir: Path) -> list[dict[str, Any]]:
    folder = faostat.domain_dir(data_dir, code) / version
    receipt = faostat.Receipt.read(folder / "receipt.json")
    out = [
        _entry(rid, "data", receipt.url, _date(receipt.catalogue_date_update), receipt.retrieved_at_utc,
               folder / receipt.file, receipt.sha256)
    ]  # fmt: skip
    found = labels.labels_dir(data_dir, code, "fr")
    pointer = json.loads((found / "latest.json").read_text(encoding="utf-8"))["version"]
    french = labels.LabelReceipt.read(found / pointer / "receipt.json")
    for member in french.members.values():
        out.append(
            _entry(rid, "labels_fr", french.url, _date(french.catalogue_date_update), french.retrieved_at_utc,
                   found / pointer / str(member["file"]), str(member["sha256"]), str(member["member"]))
        )  # fmt: skip
    return out


def lock_sources(manifest: Mapping[str, Any], data_dir: Path) -> list[dict[str, Any]]:
    """One entry per file the build read, from the fetch receipts of the versions the manifest names."""
    out: list[dict[str, Any]] = []
    geo_cfg = geography.load_config()
    boundary: tuple[boundaries.BoundaryReceipt, Path] | None = None
    for source in manifest["sources"]:
        rid = str(source["source_release_id"])
        kind, code, version = rid.split(":", 2)
        if kind == "faostat":
            out += _faostat_entries(rid, code, version, data_dir)
        elif kind == "natural_earth":
            # The manifest summarises each source with its id and digest. The receipt supplies the URL.
            if boundary is None:
                boundary = boundaries.load(geo_cfg, data_dir)
            receipt, folder = boundary
            f = next((f for name, f in receipt.files.items() if receipt.source_release_id(name) == rid), None)
            if f is None:
                raise Refused(f"{rid}: the boundary file the release was built from is not the cached one")
            if f["sha256"] != source["checksum"]:
                raise Refused(
                    f"{rid}: the cached boundary file differs from the one the release was built from"
                )
            out.append(
                _entry(rid, "boundary", str(f["url"]), receipt.vintage, receipt.retrieved_at_utc,
                       folder / str(f["file"]), str(f["sha256"]))
            )  # fmt: skip
        else:
            found = unicef.latest(data_dir, registry.sdmx(source_id=kind))
            if found is None or found[0].version != version:
                raise Refused(f"{rid}: the download the release was built from is not the cached one")
            receipt, data = found
            # The API states no vintage, so none is written (D-47).
            out.append(_entry(rid, "data", receipt.url, None, receipt.retrieved_at_utc, data, receipt.sha256))
            out.append(
                _entry(rid, "structure", receipt.structure_url, None, receipt.retrieved_at_utc,
                       data.parent / receipt.structure_file, receipt.structure_sha256)
            )  # fmt: skip
    return out


def lock_catalogue(data_dir: Path) -> dict[str, Any] | None:
    cached = faostat.cached_catalogue(data_dir, registry.faostat().allowed_hosts)
    if cached is None:
        return None
    folder = faostat.catalogue_dir(data_dir)
    version = json.loads((folder / "latest.json").read_text(encoding="utf-8"))["version"]
    return {
        "date": cached.catalogue_date,
        "url": cached.catalogue_url,
        "retrieved_at_utc": cached.retrieved_at_utc,
        "bytes": (folder / version / "datasets_E.json").stat().st_size,
        "sha256": cached.sha256,
    }


def _api_inputs(data_dir: Path) -> dict[str, Any]:
    """The files fetched through the FAOSTAT API, each re-hashed: endpoint, query, time, size, SHA-256."""
    from agrinexus import faostat_api

    status = faostat_api.read_status(data_dir)
    receipts = faostat_api.read_receipts(data_dir)
    if not receipts:
        # A visible absence, never a silent fallback: the lock says the API inputs are unavailable, and why.
        return {
            "api_status": {"state": "unavailable", "reason": status["reason"] or "no API input was fetched"}
        }
    entries = []
    for r in receipts:
        path = faostat_api.cache_dir(data_dir) / r.file
        if not path.is_file() or sha256_of(path) != r.sha256:
            raise Refused(f"API input {r.file} is missing or differs from its receipt")
        entries.append(
            {
                "retrieval": "api",
                "endpoint": r.endpoint,
                "query": r.query,
                "retrieved_at_utc": r.retrieved_at_utc,
                "bytes": r.bytes,
                "sha256": r.sha256,
                "file": r.file,
            }
        )
    return {"api_inputs": entries, "api_status": status}


def write_lock(
    out: Path,
    *,
    release_dir: Path,
    data_dir: Path,
    config: Path,
    package: Mapping[str, Any],
    git_commit: str | None,
) -> dict[str, Any]:
    manifest_path = release_dir / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    lock = {
        "lock_version": 1,
        "release_id": manifest["release_id"],
        "generated_at_utc": utc_from_epoch(int(time.time())),
        "git_commit": git_commit,
        "config": {
            "path": config.resolve().relative_to(registry.REPO_ROOT).as_posix(),
            "sha256": sha256_of(config),
        },
        "catalogue": lock_catalogue(data_dir),
        "sources": lock_sources(manifest, data_dir),
        **_api_inputs(data_dir),
        "manifest_sha256": sha256_of(manifest_path),
        "package": {k: package[k] for k in ("name", "bytes", "sha256")},
    }
    validate_lock(lock)
    out.write_text(json.dumps(lock, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return lock


def validate_lock(lock: Mapping[str, Any]) -> None:
    schema = json.loads(LOCK_SCHEMA.read_text(encoding="utf-8"))
    errors = sorted(Draft202012Validator(schema).iter_errors(lock), key=lambda e: list(map(str, e.path)))
    if errors:
        where = "/".join(map(str, errors[0].path))
        raise Refused(f"the source lock does not match its schema at {where!r}: {errors[0].message[:200]}")
