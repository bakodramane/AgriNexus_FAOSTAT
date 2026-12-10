"""Release inputs: source records from fetch receipts, and the synthetic fixture build (R-DATA-02, R-ARCH-06).

A real release needs the real retrieval time from the fetch receipt; a receipt without one (an archive
registered from a local file) cannot enter a real release. The fixture release declares its own dates in
``fixtures/release/release.yaml`` so that its output is reproducible; they are not retrieval times.
"""

from __future__ import annotations

import json
import shutil
import tempfile
import zipfile
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any

import yaml

from agrinexus import faostat, licences, registry
from agrinexus.harmonise import geography_table, series_defs
from agrinexus.licences import Licence
from agrinexus.release import BuildResult, SourceInput, build_release, epoch_from_utc

FIXTURES_DIR = registry.REPO_ROOT / "fixtures"
FIXTURE_RELEASE_DIR = FIXTURES_DIR / "release"
FIXTURE_FAOSTAT_DIR = FIXTURES_DIR / "faostat"
METHODOLOGY_URL = "https://www.fao.org/faostat/en/#data/{code}"
ZIP_EPOCH = (1980, 1, 1, 0, 0, 0)  # fixed member timestamps: identical bytes on every build


class InputError(ValueError):
    """A receipt or input file cannot support a release."""


def _long_date(stamp: str) -> str:
    d = datetime.strptime(stamp[:10], "%Y-%m-%d")
    return f"{d.day} {d.strftime('%B')} {d.year}"


def source_record(
    receipt: faostat.Receipt,
    *,
    release_id: str,
    licence: Licence,
    synthetic: bool,
    retrieval_utc: str | None = None,
    publisher: str | None = None,
) -> dict[str, Any]:
    """Contract ``SourceRelease`` for one fetched FAOSTAT archive.

    ``retrieval_utc`` overrides the receipt only for synthetic releases (declared fixture date).
    """
    if retrieval_utc is not None and not synthetic:
        raise InputError("only a synthetic release may declare its retrieval time")
    retrieved = retrieval_utc or receipt.retrieved_at_utc
    if not retrieved:
        raise InputError(
            f"{receipt.domain} {receipt.version}: the receipt has no retrieval time "
            "(registered from a local file); fetch it from the publisher before a real release"
        )
    edition = (receipt.catalogue_date_update or "")[:10] or receipt.version
    if synthetic:
        citation = licence.citation
        methodology = None
    else:
        methodology = METHODOLOGY_URL.format(code=receipt.domain)
        citation = licence.citation.format(
            year=edition[:4] if edition[:4].isdigit() else "n.d",  # template adds the full stop
            dataset=receipt.dataset_name,
            accessed=_long_date(retrieved),
            url=methodology,
        )
    return {
        "source_release_id": f"{receipt.source_id}:{receipt.domain}:{receipt.version}",
        "source_id": receipt.source_id,
        "publisher": publisher or "FAO",
        "domain": receipt.domain,
        "source_url": receipt.url,
        "edition": edition,
        "retrieval_utc": retrieved,
        "checksum": {"algorithm": "sha256", "value": receipt.sha256},
        "bytes": receipt.bytes,
        "etag": receipt.etag,
        "licence_id": licence.licence_id,
        "licence": licence.licence,
        "citation": citation,
        "permission_status": licence.permission_status,
        "methodology_url": methodology,
        "release_id": release_id,
    }


def deterministic_zip(dest: Path, members: Mapping[str, bytes]) -> Path:
    """A ZIP whose bytes depend only on its members (fixed timestamps and permissions, sorted names)."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(dest, "w") as zf:
        for name in sorted(members):
            info = zipfile.ZipInfo(name, date_time=ZIP_EPOCH)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            info.create_system = 3
            zf.writestr(info, members[name], compresslevel=9)
    return dest


def _yaml(path: Path) -> Any:
    return yaml.safe_load(path.read_text(encoding="utf-8"))


@dataclass(frozen=True)
class FixtureConfig:
    release_id: str
    built_at: str
    retrieval_utc: str
    licence: str
    publisher: str
    title: dict[str, str]
    domains: list[str]


def fixture_config(path: Path = FIXTURE_RELEASE_DIR / "release.yaml") -> FixtureConfig:
    raw = _yaml(path)
    if raw.get("synthetic") is not True:
        raise InputError(f"{path} must declare synthetic: true")
    return FixtureConfig(
        release_id=str(raw["release_id"]),
        built_at=str(raw["built_at"]),
        retrieval_utc=str(raw["retrieval_utc"]),
        licence=str(raw["licence"]),
        publisher=str(raw["publisher"]),
        title=dict(raw["title"]),
        domains=[str(d) for d in raw["domains"]],
    )


def upstreams(path: Path = registry.CONFIG_DIR / "upstreams.yaml") -> list[dict[str, str]]:
    return [
        {"name": str(u["name"]), "repository": str(u["repository"]), "commit": str(u["commit"])}
        for u in _yaml(path)["upstreams"]
    ]


def build_fixture_release(out_dir: Path, *, repository_commit: str | None = None) -> BuildResult:
    """Build the synthetic fixture release from ``fixtures/`` into ``out_dir`` (R-REL-05: never published)."""
    cfg = fixture_config()
    source = registry.faostat()
    lic_table = licences.load()
    lic = licences.require_publishable(lic_table, cfg.licence, synthetic=True)
    with tempfile.TemporaryDirectory(prefix="agrinexus-fixture-") as tmp_name:
        tmp = Path(tmp_name)
        inbox, data_dir = tmp / "input", tmp / "data"
        inbox.mkdir()
        shutil.copyfile(FIXTURE_FAOSTAT_DIR / "catalogue.json", inbox / "datasets_E.json")
        inputs = []
        for code in cfg.domains:
            domain = source.domain(code)
            members = {p.name: p.read_bytes() for p in sorted((FIXTURE_FAOSTAT_DIR / code).glob("*.csv"))}
            deterministic_zip(inbox / domain.file, members)
            result = faostat.import_local(source, code, inbox, data_dir)
            record = source_record(
                result.receipt,
                release_id=cfg.release_id,
                licence=lic,
                synthetic=True,
                retrieval_utc=cfg.retrieval_utc,
                publisher=cfg.publisher,
            )
            inputs.append(SourceInput(record, faostat.read_data(result.archive, domain)))
        return build_release(
            release_id=cfg.release_id,
            synthetic=True,
            title=cfg.title,
            built_at=cfg.built_at,
            source_date_epoch=epoch_from_utc(cfg.built_at),
            repository_commit=repository_commit,
            sources=inputs,
            series=series_defs(_yaml(FIXTURE_RELEASE_DIR / "series.yaml")),
            geographies=geography_table(_yaml(FIXTURE_RELEASE_DIR / "geographies.yaml")),
            upstreams=upstreams(),
            licences=lic_table,
            out_dir=out_dir,
        )


def summary(result: BuildResult) -> str:
    counts = result.manifest["counts"] if result.manifest else None
    return json.dumps(
        {
            "release_id": result.release_id,
            "status": result.status,
            "path": str(result.path) if result.path else None,
            "counts": counts,
            "errors": result.report["errors"],
            "warnings": [{k: w[k] for k in ("code", "count")} for w in result.report["warnings"]],
        },
        ensure_ascii=False,
    )
