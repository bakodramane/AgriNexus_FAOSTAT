"""Bounded, polite HTTPS downloads (R-DATA-02, R-SEC-01, R-SEC-04).

- HTTPS only, to hosts named in ``config/sources.yaml``; redirects are followed only within that list.
- Timeouts, bounded retries with back-off that honours ``Retry-After``, and a minimum request interval.
- Conditional requests (``If-None-Match`` / ``If-Modified-Since``) and resumption of partial files.
- Streams to ``<dest>.part`` with a byte cap, then renames atomically; returns the SHA-256.
- Never logs credentials: URLs pass through :func:`redact` before they reach logs, errors, or receipts.

Ported from AgriClimate Explorer ``pipeline/pipeline/net.py`` (91c7983) and AgriWorld
``pipelines/agriworld_pipeline/http.py`` and ``acquisition/bulk.py`` (ee36c4a).
"""

from __future__ import annotations

import hashlib
import logging
import re
import time
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import httpx

from agrinexus import __version__

log = logging.getLogger(__name__)

USER_AGENT = f"AgriNexus-pipeline/{__version__} (independent open-source project)"
TIMEOUT = httpx.Timeout(connect=20.0, read=120.0, write=30.0, pool=20.0)
RETRYABLE = frozenset({408, 425, 429, 500, 502, 503, 504})
MAX_WAIT = 300.0
CHUNK = 1 << 20

_SECRET_KEYS = re.compile(
    r"(?i)^(?:.*token.*|.*secret.*|.*passw(?:or)?d.*|api[_-]?key|key|auth.*|signature|sig)$"
)
_BEARER = re.compile(r"(?i)(bearer\s+)[A-Za-z0-9\-._~+/]+=*")


class DownloadError(RuntimeError):
    """A download failed permanently or broke a safety rule. Messages never contain credentials."""


def redact(url_or_text: str, secrets: Iterable[str] = ()) -> str:
    """Remove user-info, credential-like query values, bearer tokens, and known secret values."""
    text = str(url_or_text)
    for secret in secrets:
        if secret:
            text = text.replace(secret, "***")
    text = _BEARER.sub(r"\1***", text)
    try:
        parts = urlsplit(text)
    except ValueError:
        return text
    if not parts.scheme or not parts.netloc:
        return text
    netloc = parts.hostname or ""
    if parts.port:
        netloc += f":{parts.port}"
    if parts.username or parts.password:
        netloc = "***@" + netloc
    query = urlencode(
        [
            (k, "***" if _SECRET_KEYS.match(k) else v)
            for k, v in parse_qsl(parts.query, keep_blank_values=True)
        ],
        safe="*",
    )
    return urlunsplit((parts.scheme, netloc, parts.path, query, parts.fragment))


def check_url(url: str, allowed_hosts: Iterable[str]) -> None:
    parts = urlsplit(url)
    if parts.scheme != "https":
        raise DownloadError(f"refusing non-HTTPS URL: {redact(url)}")
    if parts.username or parts.password:
        raise DownloadError(f"refusing URL with embedded credentials: {redact(url)}")
    if parts.hostname not in set(allowed_hosts):
        raise DownloadError(f"host {parts.hostname!r} is not allowed for this source")


_CONTENT_RANGE = re.compile(r"^bytes (\d+)-(\d+)/(\d+)$")


@dataclass(frozen=True)
class RangeResult:
    """Result of :meth:`Http.get_range`."""

    body: bytes
    total: int
    etag: str | None
    last_modified: str | None


@dataclass
class Fetched:
    """Result of :meth:`Http.download`."""

    status: str  # "downloaded" | "not_modified"
    sha256: str | None
    bytes: int | None
    etag: str | None
    last_modified: str | None


class Http:
    """A small client: one per source, so its allowlist and rate limit apply to every request."""

    def __init__(
        self,
        allowed_hosts: Iterable[str],
        *,
        min_interval: float = 1.0,
        retries: int = 4,
        backoff: float = 2.0,
        client: httpx.Client | None = None,
        sleep: Callable[[float], None] = time.sleep,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.allowed_hosts = tuple(allowed_hosts)
        self.min_interval = min_interval
        self.retries = retries
        self.backoff = backoff
        self.client = client or httpx.Client(timeout=TIMEOUT, headers={"User-Agent": USER_AGENT})
        self._sleep = sleep
        self._clock = clock
        self._last: float | None = None

    def close(self) -> None:
        self.client.close()

    def __enter__(self) -> Http:
        return self

    def __exit__(self, *exc: object) -> None:
        self.close()

    # -- internals ---------------------------------------------------------------------------------

    def _pace(self) -> None:
        now = self._clock()
        if self._last is not None and (wait := self.min_interval - (now - self._last)) > 0:
            self._sleep(wait)
        self._last = self._clock()

    def _wait_for(self, response: httpx.Response | None, attempt: int) -> float:
        if response is not None and response.status_code in (429, 503):
            ra = response.headers.get("Retry-After", "").strip()
            if ra.isdigit():
                return min(float(ra), MAX_WAIT)
            if ra:
                try:
                    delta = parsedate_to_datetime(ra).timestamp() - time.time()
                    return min(max(delta, 0.0), MAX_WAIT)
                except (TypeError, ValueError):
                    pass
            return min(30.0 * attempt, MAX_WAIT)
        return min(self.backoff**attempt, MAX_WAIT)

    def _send(self, url: str, headers: dict[str, str]) -> httpx.Response:
        """GET with streaming, manual redirects inside the allowlist, and bounded retries."""
        last_error: str = ""
        for attempt in range(1, self.retries + 1):
            target = url
            try:
                for _hop in range(5):
                    check_url(target, self.allowed_hosts)
                    self._pace()
                    response = self.client.send(
                        self.client.build_request("GET", target, headers=headers),
                        stream=True,
                        follow_redirects=False,
                    )
                    if response.has_redirect_location:  # not is_redirect: httpx counts 304 as one
                        location = response.headers.get("Location", "")
                        response.close()
                        target = str(httpx.URL(target).join(location))
                        continue
                    break
                else:
                    raise DownloadError(f"too many redirects for {redact(url)}")
            except httpx.TransportError as exc:
                last_error = type(exc).__name__
                if attempt == self.retries:
                    break
                wait = self._wait_for(None, attempt)
                log.warning(
                    "GET %s failed (%s); retry %d/%d in %.0fs",
                    redact(url),
                    last_error,
                    attempt,
                    self.retries,
                    wait,
                )
                self._sleep(wait)
                continue
            if response.status_code in RETRYABLE and attempt < self.retries:
                wait = self._wait_for(response, attempt)
                response.close()
                log.warning(
                    "GET %s returned %d; retry %d/%d in %.0fs",
                    redact(url),
                    response.status_code,
                    attempt,
                    self.retries,
                    wait,
                )
                self._sleep(wait)
                continue
            return response
        raise DownloadError(f"GET {redact(url)} failed after {self.retries} attempts ({last_error})")

    # -- public API --------------------------------------------------------------------------------

    def get_bytes(self, url: str, *, max_bytes: int) -> bytes:
        response = self._send(url, {})
        try:
            if response.status_code != 200:
                raise DownloadError(f"GET {redact(url)} returned HTTP {response.status_code}")
            body = bytearray()
            for chunk in response.iter_bytes(CHUNK):
                body.extend(chunk)
                if len(body) > max_bytes:
                    raise DownloadError(f"{redact(url)} exceeds {max_bytes} bytes")
            return bytes(body)
        finally:
            response.close()

    def get_range(self, url: str, start: int, end: int, *, if_match: str | None = None) -> RangeResult:
        """Bytes ``start``..``end`` (inclusive) of ``url``; the server must answer 206 with that range.

        ``if_match`` pins the representation: if the ETag changes between requests (the publisher
        replaced the file mid-read), the read fails rather than mixing bytes from two versions.
        """
        if start < 0 or end < start:
            raise DownloadError(f"bad byte range {start}-{end}")
        response = self._send(url, {"Range": f"bytes={start}-{end}", "Accept-Encoding": "identity"})
        try:
            if response.status_code != 206:
                raise DownloadError(
                    f"GET {redact(url)} returned HTTP {response.status_code} to a range request"
                )
            match = _CONTENT_RANGE.match(response.headers.get("Content-Range", ""))
            if not match or int(match[1]) != start or int(match[2]) != end:
                raise DownloadError(f"{redact(url)} answered a different range than requested")
            total = int(match[3])
            etag = response.headers.get("ETag")
            if if_match is not None and etag != if_match:
                raise DownloadError(f"{redact(url)} changed during a ranged read (ETag differs)")
            want = end - start + 1
            body = bytearray()
            for chunk in response.iter_bytes(CHUNK):
                body.extend(chunk)
                if len(body) > want:
                    raise DownloadError(f"{redact(url)} sent more bytes than the range")
            if len(body) != want:
                raise DownloadError(f"{redact(url)} sent {len(body)} of {want} range bytes")
            return RangeResult(bytes(body), total, etag, response.headers.get("Last-Modified"))
        finally:
            response.close()

    def download(
        self,
        url: str,
        dest: Path,
        *,
        max_bytes: int,
        etag: str | None = None,
        last_modified: str | None = None,
    ) -> Fetched:
        """Download ``url`` to ``dest``. With a validator, an unchanged file returns ``not_modified``.

        A ``<dest>.part`` file left by an interrupted transfer is resumed with ``Range`` when the server
        supports it, and discarded otherwise.
        """
        dest.parent.mkdir(parents=True, exist_ok=True)
        part = dest.with_name(dest.name + ".part")
        # Identity encoding: the saved bytes, their SHA-256, and Content-Length then all describe the
        # publisher's file (a gzip transfer would make Content-Length the compressed size).
        headers: dict[str, str] = {"Accept-Encoding": "identity"}
        if etag:
            headers["If-None-Match"] = etag
        if last_modified:
            headers["If-Modified-Since"] = last_modified
        offset = part.stat().st_size if part.is_file() else 0
        if offset and not (etag or last_modified):
            headers["Range"] = f"bytes={offset}-"

        response = self._send(url, headers)
        try:
            if response.status_code == 304:
                return Fetched("not_modified", None, None, etag, last_modified)
            if response.status_code == 416:
                part.unlink(missing_ok=True)
                response.close()
                return self.download(url, dest, max_bytes=max_bytes)
            if response.status_code not in (200, 206):
                raise DownloadError(f"GET {redact(url)} returned HTTP {response.status_code}")
            if response.status_code == 200:
                offset = 0
            declared = response.headers.get("Content-Length")
            encoded = response.headers.get("Content-Encoding", "identity").lower() not in ("", "identity")
            if encoded and offset:
                raise DownloadError(f"{redact(url)} answered a resumed request with an encoded body")
            expected_total = (
                int(declared) + offset if declared and declared.isdigit() and not encoded else None
            )
            if expected_total is not None and expected_total > max_bytes:
                raise DownloadError(
                    f"{redact(url)} declares {expected_total} bytes, above the {max_bytes} limit"
                )
            written = offset
            with part.open("ab" if offset else "wb") as fh:
                for chunk in response.iter_bytes(CHUNK):
                    written += len(chunk)
                    if written > max_bytes:
                        raise DownloadError(f"{redact(url)} exceeded {max_bytes} bytes")
                    fh.write(chunk)
            new_etag = response.headers.get("ETag")
            new_modified = response.headers.get("Last-Modified")
        finally:
            response.close()

        size = part.stat().st_size
        if expected_total is not None and size != expected_total:
            raise DownloadError(
                f"incomplete download of {redact(url)}: {size} of {expected_total} bytes "
                "(partial file kept for resume)"
            )
        digest = sha256_file(part)
        part.replace(dest)
        return Fetched("downloaded", digest, size, new_etag, new_modified)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        while chunk := fh.read(CHUNK):
            h.update(chunk)
    return h.hexdigest()
