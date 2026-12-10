"""Read small members of a large remote ZIP with HTTP range requests (R-DATA-02, R-SEC-01).

Used for the French FAOSTAT code lists (area, item, element, and flag labels): each French bulk
archive holds a data file of several hundred megabytes and code lists of a few kilobytes, and only the
code lists are needed. Reading them by range transfers tens of kilobytes instead of the whole archive.

Safety: every request goes through :class:`agrinexus.net.Http` (HTTPS, host allowlist, pacing,
retries). The representation is pinned by its ETag, so a file replaced mid-read fails the read. Only
members whose names pass the archive name checks and whose declared size is under a cap are read, the
total transferred is capped, and :mod:`zipfile` verifies each member's CRC-32.

Ported from AgriWorld ``pipelines/agriworld_pipeline/acquisition/remote_zip.py`` (ee36c4a), which used
``requests`` with a HEAD request and no ETag pinning, size caps, or host allowlist.
"""

from __future__ import annotations

import io
import zipfile
from collections.abc import Callable
from dataclasses import dataclass

from agrinexus.archive import UnsafeArchiveError, _check_name
from agrinexus.net import DownloadError, Http, redact

BLOCK = 1 << 16


class RangeFile(io.RawIOBase):
    """A seekable, read-only file backed by range requests, with a block cache and a transfer cap."""

    def __init__(self, http: Http, url: str, *, max_fetch: int, block: int = BLOCK) -> None:
        self.http = http
        self.url = url
        self.block = block
        self.max_fetch = max_fetch
        self.fetched = 0
        self.pos = 0
        self._cache: dict[int, bytes] = {}
        first = http.get_range(url, 0, 0)
        self.size = first.total
        self.etag = first.etag
        self.last_modified = first.last_modified
        if not self.etag:
            raise DownloadError(f"{redact(url)} has no ETag; a ranged read cannot be pinned")

    def readable(self) -> bool:
        return True

    def seekable(self) -> bool:
        return True

    def tell(self) -> int:
        return self.pos

    def seek(self, offset: int, whence: int = io.SEEK_SET) -> int:
        base = {io.SEEK_SET: 0, io.SEEK_CUR: self.pos, io.SEEK_END: self.size}[whence]
        self.pos = max(0, min(self.size, base + offset))
        return self.pos

    def _block(self, index: int) -> bytes:
        if index not in self._cache:
            start = index * self.block
            end = min(self.size, start + self.block) - 1
            if self.fetched + (end - start + 1) > self.max_fetch:
                raise DownloadError(f"ranged read of {redact(self.url)} exceeded {self.max_fetch} bytes")
            got = self.http.get_range(self.url, start, end, if_match=self.etag)
            if got.total != self.size:
                raise DownloadError(f"{redact(self.url)} changed size during a ranged read")
            self._cache[index] = got.body
            self.fetched += len(got.body)
        return self._cache[index]

    def read(self, n: int | None = -1) -> bytes:
        if n is None or n < 0:
            n = self.size - self.pos
        out = bytearray()
        while n > 0 and self.pos < self.size:
            idx, off = divmod(self.pos, self.block)
            chunk = self._block(idx)[off : off + n]
            out += chunk
            self.pos += len(chunk)
            n -= len(chunk)
        return bytes(out)

    def readinto(self, b: bytearray | memoryview) -> int:  # type: ignore[override]
        data = self.read(len(b))
        b[: len(data)] = data
        return len(data)


@dataclass(frozen=True)
class RemoteMembers:
    url: str
    archive_bytes: int
    etag: str
    last_modified: str | None
    members: dict[str, bytes]
    all_members: list[str]
    bytes_fetched: int


def read_members(
    http: Http,
    url: str,
    wanted: Callable[[str], bool],
    *,
    max_member_bytes: int = 1 << 20,
    max_fetch: int = 4 << 20,
    max_members: int = 50,
) -> RemoteMembers:
    """Read the members whose names satisfy ``wanted``; a wanted member over the cap is an error."""
    fh = RangeFile(http, url, max_fetch=max_fetch)
    out: dict[str, bytes] = {}
    try:
        with zipfile.ZipFile(fh) as zf:
            infos = zf.infolist()
            if len(infos) > max_members:
                raise UnsafeArchiveError(f"too many members ({len(infos)} > {max_members})")
            names = []
            for info in infos:
                _check_name(info.filename)
                names.append(info.filename)
                if info.is_dir() or not wanted(info.filename):
                    continue
                if info.file_size > max_member_bytes:
                    raise UnsafeArchiveError(
                        f"{info.filename} declares {info.file_size} bytes, above {max_member_bytes}"
                    )
                with zf.open(info) as member:
                    body = member.read(max_member_bytes + 1)  # zipfile checks the CRC-32 at EOF
                if len(body) != info.file_size:
                    raise UnsafeArchiveError(f"{info.filename} does not match its declared size")
                out[info.filename] = body
    except zipfile.BadZipFile as exc:
        raise UnsafeArchiveError(f"unreadable remote archive: {exc}") from exc
    return RemoteMembers(
        url=redact(url),
        archive_bytes=fh.size,
        etag=fh.etag or "",
        last_modified=fh.last_modified,
        members=out,
        all_members=sorted(names),
        bytes_fetched=fh.fetched,
    )
