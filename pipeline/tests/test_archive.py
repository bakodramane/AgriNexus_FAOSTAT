"""Safe ZIP handling (R-SEC-01, P-PL-02). Vectors ported from AgriWorld tests/python/test_acquisition.py
(traversal, absolute, zip bomb, extract) at ee36c4a and the rules of AgriClimate Explorer
pipeline/pipeline/archive.py at 91c7983."""

from __future__ import annotations

import stat
import zipfile
from pathlib import Path

import pytest
from conftest import build_zip

from agrinexus.archive import ArchiveLimits, UnsafeArchiveError, inspect, open_member, safe_extract


def test_rejects_traversal_without_writing_outside(tmp_path: Path) -> None:
    z = build_zip(tmp_path / "bad.zip", {"../evil.csv": b"x"})
    with pytest.raises(UnsafeArchiveError):
        safe_extract(z, tmp_path / "out")
    assert not (tmp_path / "evil.csv").exists()


@pytest.mark.parametrize(
    "name", ["/etc/evil.csv", "a\\..\\evil.csv", "C:/evil.csv", "a/../../evil.csv", "nul\x00.csv"]
)
def test_rejects_unsafe_names(tmp_path: Path, name: str) -> None:
    z = tmp_path / "bad.zip"
    with zipfile.ZipFile(z, "w") as zf:
        zf.writestr(zipfile.ZipInfo(name), b"x")
    with pytest.raises(UnsafeArchiveError):
        inspect(z)


def test_rejects_zip_bomb_ratio(tmp_path: Path) -> None:
    z = build_zip(tmp_path / "bomb.zip", {"a.csv": b"0" * 5_000_000})
    with pytest.raises(UnsafeArchiveError, match="ratio"):
        safe_extract(z, tmp_path / "out")


def test_rejects_symlinks(tmp_path: Path) -> None:
    z = tmp_path / "link.zip"
    info = zipfile.ZipInfo("link.csv")
    info.external_attr = (stat.S_IFLNK | 0o777) << 16
    with zipfile.ZipFile(z, "w") as zf:
        zf.writestr(info, "/etc/passwd")
    with pytest.raises(UnsafeArchiveError, match="special file"):
        inspect(z)


def test_rejects_unexpected_types_duplicates_and_too_many_members(tmp_path: Path) -> None:
    with pytest.raises(UnsafeArchiveError, match="file type"):
        inspect(build_zip(tmp_path / "a.zip", {"run.exe": b"MZ"}))
    dup = tmp_path / "dup.zip"
    with zipfile.ZipFile(dup, "w") as zf, pytest.warns(UserWarning):
        zf.writestr("a.csv", b"1")
        zf.writestr("a.csv", b"2")
    with pytest.raises(UnsafeArchiveError, match="duplicate"):
        inspect(dup)
    many = build_zip(tmp_path / "many.zip", {f"{i}.csv": b"x" for i in range(5)})
    with pytest.raises(UnsafeArchiveError, match="too many"):
        inspect(many, ArchiveLimits(max_members=4))


def test_rejects_oversized_members_and_totals(tmp_path: Path) -> None:
    z = build_zip(tmp_path / "big.zip", {"a.csv": bytes(range(256)) * 40, "b.csv": bytes(range(256)) * 40})
    with pytest.raises(UnsafeArchiveError, match="too large"):
        inspect(z, ArchiveLimits(max_member_bytes=5000))
    with pytest.raises(UnsafeArchiveError, match="expands"):
        inspect(z, ArchiveLimits(max_uncompressed_bytes=15000))


def test_rejects_corrupt_and_non_zip_files(tmp_path: Path) -> None:
    html = tmp_path / "error.zip"
    html.write_bytes(b"<html>error</html>")
    with pytest.raises(UnsafeArchiveError, match="not a valid"):
        inspect(html)
    z = build_zip(tmp_path / "ok.zip", {"a.csv": b"hello world " * 100})
    data = bytearray(z.read_bytes())
    i = data.find(b"hello") if b"hello" in data else 40
    data[i + 5] ^= 0xFF  # flip a byte inside the stored or compressed stream
    z.write_bytes(bytes(data))
    with pytest.raises(UnsafeArchiveError):
        inspect(z)


def test_extracts_and_keeps_paths(tmp_path: Path) -> None:
    names = {"X_E_All_Data_(Normalized).csv": b"a", "X_E_AreaCodes.csv": b"b", "sub/X_E_Flags.csv": b"c"}
    z = build_zip(tmp_path / "ok.zip", names)
    files = safe_extract(z, tmp_path / "out")
    assert sorted(p.relative_to(tmp_path / "out").as_posix() for p in files) == sorted(names)


def test_missing_requested_member_is_an_error(tmp_path: Path) -> None:
    z = build_zip(tmp_path / "ok.zip", {"a.csv": b"a"})
    with pytest.raises(UnsafeArchiveError, match="missing"):
        safe_extract(z, tmp_path / "out", members=["a.csv", "b.csv"])


def test_open_member_streams_one_member(tmp_path: Path) -> None:
    z = build_zip(tmp_path / "ok.zip", {"a.csv": b"col\r\n1\r\n", "b.csv": b"x"})
    with open_member(z, "a.csv") as fh:
        assert fh.read() == b"col\r\n1\r\n"
    with pytest.raises(UnsafeArchiveError, match="not found"), open_member(z, "c.csv"):
        pass


def test_member_that_inflates_past_its_declared_size_is_stopped(tmp_path: Path) -> None:
    z = build_zip(tmp_path / "liar.zip", {"a.csv": b"z" * 2000})
    data = bytearray(z.read_bytes())
    # Patch the declared uncompressed size (central directory) down to 10 bytes.
    cd = data.rfind(b"PK\x01\x02")
    data[cd + 24 : cd + 28] = (10).to_bytes(4, "little")
    z.write_bytes(bytes(data))
    with (
        pytest.raises(UnsafeArchiveError),
        open_member(z, "a.csv", ArchiveLimits(max_compression_ratio=10_000)) as fh,
    ):
        fh.read()
