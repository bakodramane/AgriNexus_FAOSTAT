"""Defensive ZIP inspection and extraction (R-SEC-01).

Rejects corrupted archives, path traversal, absolute paths, backslashes, drive letters, symlinks and
other special files, duplicate names, unexpected file types, too many members, oversized members or
totals, suspicious compression ratios, and members that inflate past their declared size.

Merged from AgriClimate Explorer ``pipeline/pipeline/archive.py`` (91c7983) and AgriWorld
``pipelines/agriworld_pipeline/acquisition/bulk.py`` (ee36c4a). AgriWorld flattened member paths on
extraction, so two members with the same base name could overwrite each other; here duplicates are
refused and paths are kept.
"""

from __future__ import annotations

import io
import stat
import zipfile
import zlib
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from typing import IO

ALLOWED_SUFFIXES = frozenset({".csv"})


class UnsafeArchiveError(ValueError):
    """The archive is unreadable or breaks a safety rule. Do not trust any of it."""


@dataclass(frozen=True)
class ArchiveLimits:
    max_members: int = 20
    max_member_bytes: int = 16 * 1024**3
    max_uncompressed_bytes: int = 16 * 1024**3
    max_compression_ratio: float = 200.0


def _check_name(name: str) -> PurePosixPath:
    if "\\" in name or "\x00" in name:
        raise UnsafeArchiveError(f"invalid character in member name: {name!r}")
    p = PurePosixPath(name)
    if p.is_absolute() or ".." in p.parts or (p.parts and ":" in p.parts[0]):
        raise UnsafeArchiveError(f"unsafe member path: {name!r}")
    return p


def inspect(
    path: Path,
    limits: ArchiveLimits = ArchiveLimits(),
    allowed: frozenset[str] = ALLOWED_SUFFIXES,
    verify_crc: bool = True,
) -> list[zipfile.ZipInfo]:
    """Validate every member and return the file members. ``verify_crc`` reads all data once."""
    try:
        with zipfile.ZipFile(path) as zf:
            infos = zf.infolist()
            if len(infos) > limits.max_members:
                raise UnsafeArchiveError(f"too many members ({len(infos)} > {limits.max_members})")
            seen: set[str] = set()
            files: list[zipfile.ZipInfo] = []
            total = 0
            for info in infos:
                p = _check_name(info.filename)
                file_type = stat.S_IFMT(info.external_attr >> 16)
                if file_type not in (0, stat.S_IFREG, stat.S_IFDIR):
                    raise UnsafeArchiveError(f"special file (symlink or device) rejected: {info.filename!r}")
                if info.is_dir():
                    continue
                key = str(p)
                if key in seen:
                    raise UnsafeArchiveError(f"duplicate member: {info.filename!r}")
                seen.add(key)
                if p.suffix.lower() not in allowed:
                    raise UnsafeArchiveError(f"unexpected file type: {info.filename!r}")
                if info.file_size > limits.max_member_bytes:
                    raise UnsafeArchiveError(f"member too large: {info.filename!r} ({info.file_size} bytes)")
                if (
                    info.file_size > 0
                    and info.file_size / max(info.compress_size, 1) > limits.max_compression_ratio
                ):
                    raise UnsafeArchiveError(f"suspicious compression ratio for {info.filename!r}")
                total += info.file_size
                files.append(info)
            if total > limits.max_uncompressed_bytes:
                raise UnsafeArchiveError(
                    f"archive expands to {total} bytes (> {limits.max_uncompressed_bytes})"
                )
            if verify_crc and (bad := zf.testzip()) is not None:
                raise UnsafeArchiveError(f"corrupted member: {bad!r}")
            return files
    except UnsafeArchiveError:
        raise
    except (
        zipfile.BadZipFile,
        zlib.error,
        NotImplementedError,
        EOFError,
        OSError,
        RuntimeError,
        ValueError,
    ) as exc:
        raise UnsafeArchiveError(
            f"not a valid or readable ZIP archive: {path.name} ({type(exc).__name__})"
        ) from exc


class _CappedReader(io.RawIOBase):
    """File-like wrapper that refuses to read past a byte cap (members that lie about their size).

    A raw stream, so that :class:`io.BufferedReader` and :class:`io.TextIOWrapper` can wrap it.
    """

    def __init__(self, raw: IO[bytes], cap: int, name: str) -> None:
        super().__init__()
        self._raw, self._left, self._name = raw, cap, name

    def readinto(self, b: bytearray | memoryview) -> int:  # type: ignore[override]
        chunk = self.read(len(b))
        b[: len(chunk)] = chunk
        return len(chunk)

    def read(self, n: int | None = -1) -> bytes:
        n = -1 if n is None else n
        try:
            chunk = self._raw.read(n)
        except (zipfile.BadZipFile, zlib.error, EOFError) as exc:
            raise UnsafeArchiveError(f"corrupted member {self._name!r} ({type(exc).__name__})") from exc
        self._left -= len(chunk)
        if self._left < 0:
            raise UnsafeArchiveError(f"member inflated past its declared size: {self._name!r}")
        return chunk

    def readable(self) -> bool:
        return True


@contextmanager
def open_member(path: Path, name: str, limits: ArchiveLimits = ArchiveLimits()) -> Iterator[_CappedReader]:
    """Open one validated member for streaming, without extracting it to disk."""
    infos = {i.filename: i for i in inspect(path, limits, verify_crc=False)}
    info = infos.get(name)
    if info is None:
        raise UnsafeArchiveError(f"member not found: {name!r}")
    with zipfile.ZipFile(path) as zf, zf.open(info) as raw:
        yield _CappedReader(raw, min(info.file_size, limits.max_member_bytes), name)


def safe_extract(
    path: Path, dest: Path, members: list[str] | None = None, limits: ArchiveLimits = ArchiveLimits()
) -> list[Path]:
    """Extract (selected) members into ``dest`` after validating the whole archive."""
    infos = inspect(path, limits)
    dest = dest.resolve()
    dest.mkdir(parents=True, exist_ok=True)
    wanted = set(members) if members is not None else None
    out: list[Path] = []
    with zipfile.ZipFile(path) as zf:
        for info in infos:
            if wanted is not None and info.filename not in wanted:
                continue
            target = (dest / info.filename).resolve()
            if dest not in target.parents:
                raise UnsafeArchiveError(f"member escapes destination: {info.filename!r}")
            target.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(info) as src, target.open("wb") as dst:
                reader = _CappedReader(src, info.file_size, info.filename)
                while chunk := reader.read(1 << 20):
                    dst.write(chunk)
            out.append(target)
    if wanted is not None:
        missing = wanted - {i.filename for i in infos}
        if missing:
            raise UnsafeArchiveError(f"expected members missing from archive: {sorted(missing)}")
    return out
