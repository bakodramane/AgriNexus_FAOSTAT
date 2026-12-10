"""HTTP client (R-DATA-02, R-SEC-01, R-SEC-04). Vectors ported from AgriWorld tests/python/test_acquisition.py
(downloads, resume, incomplete, non-200) at ee36c4a and Zero Hunger Explorer test_redact_url_masks_secrets at
57f67c3."""

from __future__ import annotations

import hashlib
from pathlib import Path

import httpx
import pytest

from agrinexus.net import DownloadError, Http, check_url, redact

URL = "https://bulks-faostat.fao.org/production/x.zip"


def client(handler, **kwargs) -> tuple[Http, list[float]]:
    sleeps: list[float] = []
    http = Http(
        ["bulks-faostat.fao.org"],
        client=httpx.Client(transport=httpx.MockTransport(handler)),
        min_interval=0,
        sleep=sleeps.append,
        **kwargs,
    )
    return http, sleeps


# -- safety --------------------------------------------------------------------------------------------


@pytest.mark.parametrize(
    "url",
    [
        "http://bulks-faostat.fao.org/x.zip",
        "https://evil.example/x.zip",
        "https://user:pass@bulks-faostat.fao.org/x.zip",
        "https://bulks-faostat.fao.org.evil.example/x.zip",
        "file:///etc/passwd",
    ],
)
def test_only_https_to_allowed_hosts_without_credentials(url: str) -> None:
    with pytest.raises(DownloadError) as info:
        check_url(url, ["bulks-faostat.fao.org"])
    assert "user:pass" not in str(info.value)


def test_redirects_are_followed_only_inside_the_allowlist(tmp_path: Path) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.host == "bulks-faostat.fao.org" and request.url.path == "/production/x.zip":
            return httpx.Response(302, headers={"Location": "https://evil.example/x.zip"})
        return httpx.Response(200, content=b"never")

    http, _ = client(handler)
    with pytest.raises(DownloadError, match="not allowed"):
        http.download(URL, tmp_path / "x.zip", max_bytes=100)


def test_redirect_within_the_allowlist_is_followed(tmp_path: Path) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/production/x.zip":
            return httpx.Response(301, headers={"Location": "/production/y.zip"})
        return httpx.Response(200, content=b"abc", headers={"Content-Length": "3"})

    http, _ = client(handler)
    assert http.download(URL, tmp_path / "x.zip", max_bytes=100).sha256 == hashlib.sha256(b"abc").hexdigest()


def test_redact_vectors() -> None:
    raw = "https://api.ipcinfo.org/country?format=json&key=supersecret123&token=abc999"
    out = redact(raw)
    assert "supersecret123" not in out and "abc999" not in out and "format=json" in out
    assert (
        redact("https://u:p@host.org/a?password=x&api_key=y&q=1")
        == "https://***@host.org/a?password=***&api_key=***&q=1"
    )
    assert redact("Authorization: Bearer abc.def-ghi") == "Authorization: Bearer ***"
    assert redact("plain text with s3cr3t inside", secrets=["s3cr3t"]) == "plain text with *** inside"


# -- downloads ------------------------------------------------------------------------------------------


def test_download_then_not_modified(tmp_path: Path) -> None:
    body = b"PK-fake-archive-bytes"
    seen: list[dict[str, str]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(dict(request.headers))
        if request.headers.get("If-None-Match") == '"v1"':
            return httpx.Response(304)
        return httpx.Response(
            200,
            content=body,
            headers={
                "Content-Length": str(len(body)),
                "ETag": '"v1"',
                "Last-Modified": "Mon, 01 Dec 2026 00:00:00 GMT",
            },
        )

    http, _ = client(handler)
    first = http.download(URL, tmp_path / "d.zip", max_bytes=1000)
    assert first.status == "downloaded" and first.sha256 == hashlib.sha256(body).hexdigest()
    assert (first.etag, first.bytes) == ('"v1"', len(body))
    second = http.download(
        URL, tmp_path / "d.zip", max_bytes=1000, etag=first.etag, last_modified=first.last_modified
    )
    assert second.status == "not_modified"
    assert seen[-1]["if-none-match"] == '"v1"' and seen[-1]["if-modified-since"].startswith("Mon")


def test_resumes_a_partial_file(tmp_path: Path) -> None:
    body = b"y" * 5000
    (tmp_path / "d.zip.part").write_bytes(body[:100])

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.headers["Range"] == "bytes=100-"
        return httpx.Response(206, content=body[100:], headers={"Content-Length": str(len(body) - 100)})

    http, _ = client(handler)
    got = http.download(URL, tmp_path / "d.zip", max_bytes=10_000)
    assert (tmp_path / "d.zip").read_bytes() == body and got.bytes == len(body)
    assert not (tmp_path / "d.zip.part").exists()


def test_server_ignoring_range_restarts_cleanly(tmp_path: Path) -> None:
    body = b"fresh-content"
    (tmp_path / "d.zip.part").write_bytes(b"stale-partial-bytes")
    http, _ = client(lambda r: httpx.Response(200, content=body, headers={"Content-Length": str(len(body))}))
    http.download(URL, tmp_path / "d.zip", max_bytes=1000)
    assert (tmp_path / "d.zip").read_bytes() == body


def test_incomplete_download_raises_and_keeps_partial(tmp_path: Path) -> None:
    http, _ = client(lambda r: httpx.Response(200, content=b"0123456789", headers={"Content-Length": "50"}))
    with pytest.raises(DownloadError, match="incomplete"):
        http.download(URL, tmp_path / "d.zip", max_bytes=1000)
    assert (tmp_path / "d.zip.part").exists() and not (tmp_path / "d.zip").exists()


def test_size_cap_declared_and_streamed(tmp_path: Path) -> None:
    http, _ = client(lambda r: httpx.Response(200, content=b"x" * 50, headers={"Content-Length": "50"}))
    with pytest.raises(DownloadError, match="limit"):
        http.download(URL, tmp_path / "a.zip", max_bytes=10)

    def undeclared(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, content=iter([b"x" * 8, b"x" * 8]))

    http2, _ = client(undeclared)
    with pytest.raises(DownloadError, match="exceeded"):
        http2.download(URL, tmp_path / "b.zip", max_bytes=10)


def test_http_errors_are_not_retried_forever(tmp_path: Path) -> None:
    calls: list[int] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(1)
        return httpx.Response(503)

    http, sleeps = client(handler, retries=3)
    with pytest.raises(DownloadError, match="HTTP 503"):
        http.download(URL, tmp_path / "d.zip", max_bytes=100)
    assert len(calls) == 3 and len(sleeps) == 2


def test_not_found_is_not_retried(tmp_path: Path) -> None:
    calls: list[int] = []
    http, sleeps = client(lambda r: (calls.append(1), httpx.Response(404))[1])
    with pytest.raises(DownloadError, match="HTTP 404"):
        http.download(URL, tmp_path / "d.zip", max_bytes=100)
    assert len(calls) == 1 and sleeps == []


def test_retry_after_is_honoured_and_capped(tmp_path: Path) -> None:
    replies = iter(
        [
            httpx.Response(429, headers={"Retry-After": "7"}),
            httpx.Response(503, headers={"Retry-After": "9999"}),
            httpx.Response(200, content=b"ok", headers={"Content-Length": "2"}),
        ]
    )
    http, sleeps = client(lambda r: next(replies), retries=4)
    http.download(URL, tmp_path / "d.zip", max_bytes=100)
    assert sleeps == [7.0, 300.0]


def test_transport_errors_back_off_then_fail_without_leaking_the_url_query(tmp_path: Path) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("boom", request=request)

    http, sleeps = client(handler, retries=3, backoff=2.0)
    with pytest.raises(DownloadError) as info:
        http.download(URL + "?token=abc", tmp_path / "d.zip", max_bytes=100)
    assert sleeps == [2.0, 4.0]
    assert "abc" not in str(info.value)


def test_requests_are_paced() -> None:
    now = [100.0]
    sleeps: list[float] = []

    def sleep(s: float) -> None:
        sleeps.append(s)
        now[0] += s

    http = Http(
        ["bulks-faostat.fao.org"],
        client=httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(200, content=b"{}"))),
        min_interval=2.0,
        sleep=sleep,
        clock=lambda: now[0],
    )
    http.get_bytes(URL, max_bytes=10)
    now[0] += 0.5
    http.get_bytes(URL, max_bytes=10)
    assert sleeps == [1.5]


def test_get_bytes_caps_size() -> None:
    http, _ = client(lambda r: httpx.Response(200, content=b"x" * 20))
    with pytest.raises(DownloadError, match="exceeds"):
        http.get_bytes(URL, max_bytes=10)
