"""Natural Earth boundary files (R-DATA-02, R-STAT-05): fetched once per vintage, with a receipt.

The files and their URLs are in ``config/geography.yaml``; the host must be on the ``natural_earth``
allowlist in ``config/sources.yaml``. Saved under ``data/raw/natural_earth/<geometry_id>/``.
"""

from __future__ import annotations

import json
from dataclasses import asdict, dataclass
from datetime import UTC, datetime
from pathlib import Path

from agrinexus import __version__, registry
from agrinexus.faostat import _safe_segment
from agrinexus.geography import GeoConfig
from agrinexus.net import DownloadError, Http, redact, sha256_file

FILES = ("countries", "disputed")


@dataclass
class BoundaryReceipt:
    geometry_id: str
    vintage: str
    licence_id: str
    retrieved_at_utc: str
    files: dict[str, dict[str, object]]  # name -> {url, file, sha256, bytes, etag}
    pipeline_version: str = __version__

    @property
    def edition(self) -> str:
        return self.vintage.removeprefix("Natural Earth ").strip()

    def source_release_id(self, name: str) -> str:
        return f"natural_earth:admin0-{name}:{self.edition}"

    def write(self, path: Path) -> None:
        path.write_text(json.dumps(asdict(self), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    @classmethod
    def read(cls, path: Path) -> BoundaryReceipt:
        return cls(**json.loads(path.read_text(encoding="utf-8")))


def allowed_hosts() -> tuple[str, ...]:
    return tuple(registry.load_raw()["sources"]["natural_earth"]["allowed_hosts"])


def boundary_dir(data_dir: Path, cfg: GeoConfig) -> Path:
    return data_dir / "raw" / "natural_earth" / _safe_segment(cfg.geometry_id)


def fetch(cfg: GeoConfig, data_dir: Path, http: Http) -> tuple[BoundaryReceipt, Path]:
    """Download both files (again if a cached copy fails its checksum) and write the receipt."""
    vdir = boundary_dir(data_dir, cfg)
    receipt_path = vdir / "receipt.json"
    if receipt_path.is_file():
        receipt = BoundaryReceipt.read(receipt_path)
        if all(
            (vdir / str(f["file"])).is_file() and sha256_file(vdir / str(f["file"])) == f["sha256"]
            for f in receipt.files.values()
        ):
            return receipt, vdir
    files: dict[str, dict[str, object]] = {}
    max_bytes = int(cfg.boundary.get("max_bytes", 20_000_000))
    for name in FILES:
        url = str(cfg.boundary[f"{name}_url"])
        got = http.download(url, vdir / f"{name}.geojson", max_bytes=max_bytes)
        if got.status != "downloaded" or got.sha256 is None:
            raise DownloadError(f"unexpected answer for {redact(url)}")
        files[name] = {
            "url": redact(url),
            "file": f"{name}.geojson",
            "sha256": got.sha256,
            "bytes": got.bytes,
            "etag": got.etag,
        }
    receipt = BoundaryReceipt(
        geometry_id=cfg.geometry_id,
        vintage=str(cfg.boundary["vintage"]),
        licence_id=str(cfg.boundary["licence_id"]),
        retrieved_at_utc=datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
        files=files,
    )
    receipt.write(receipt_path)
    return receipt, vdir


def load(cfg: GeoConfig, data_dir: Path) -> tuple[BoundaryReceipt, Path]:
    vdir = boundary_dir(data_dir, cfg)
    if not (vdir / "receipt.json").is_file():
        raise FileNotFoundError("no boundary files; run `agrinexus fetch boundaries`")
    receipt = BoundaryReceipt.read(vdir / "receipt.json")
    for name, f in receipt.files.items():
        path = vdir / _safe_segment(str(f["file"]))
        if not path.is_file() or sha256_file(path) != f["sha256"]:
            raise DownloadError(f"saved boundary file {name} is missing or fails its checksum")
    return receipt, vdir
