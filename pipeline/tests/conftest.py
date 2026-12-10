"""Shared helpers: synthetic archives built from fixtures/faostat and a fake HTTP server."""

from __future__ import annotations

import json
import zipfile
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path

import httpx
import pytest

from agrinexus import registry
from agrinexus.net import Http

REPO = Path(__file__).resolve().parents[2]
FIXTURES = REPO / "fixtures" / "faostat"
BULK = "https://bulks-faostat.fao.org/production/"


def build_zip(dest: Path, members: dict[str, bytes]) -> Path:
    dest.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(dest, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for name, body in members.items():
            zf.writestr(name, body)
    return dest


def fixture_members(domain: str, edit: Callable[[dict[str, bytes]], None] | None = None) -> dict[str, bytes]:
    members = {p.name: p.read_bytes() for p in sorted((FIXTURES / domain).glob("*.csv"))}
    if edit:
        edit(members)
    return members


def fixture_zip(tmp: Path, domain: str, edit: Callable[[dict[str, bytes]], None] | None = None) -> Path:
    file = registry.faostat().domain(domain).file
    return build_zip(tmp / "built" / domain / file, fixture_members(domain, edit))


@dataclass
class FakeServer:
    """Serves the fixture catalogue and archives, honouring If-None-Match and Range."""

    files: dict[str, bytes] = field(default_factory=dict)
    etags: dict[str, str] = field(default_factory=dict)
    catalogue: bytes = b""
    requests: list[httpx.Request] = field(default_factory=list)
    override: Callable[[httpx.Request], httpx.Response | None] | None = None

    def handler(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if self.override and (r := self.override(request)) is not None:
            return r
        url = str(request.url)
        if url.endswith("datasets_E.json"):
            return httpx.Response(200, content=self.catalogue)
        name = url.removeprefix(BULK)
        body = self.files.get(name.replace("%28", "(").replace("%29", ")"))
        if body is None:
            return httpx.Response(404)
        etag = self.etags.get(name, '"v1"')
        if request.headers.get("If-None-Match") == etag:
            return httpx.Response(304, headers={"ETag": etag})
        rng = request.headers.get("Range")
        if rng:
            start = int(rng.removeprefix("bytes=").rstrip("-"))
            part = body[start:]
            return httpx.Response(206, content=part, headers={"Content-Length": str(len(part)), "ETag": etag})
        return httpx.Response(
            200,
            content=body,
            headers={
                "Content-Length": str(len(body)),
                "ETag": etag,
                "Last-Modified": "Mon, 23 Nov 2026 10:39:59 GMT",
            },
        )

    def http(self, **kwargs: object) -> Http:
        client = httpx.Client(transport=httpx.MockTransport(self.handler))
        return Http(["bulks-faostat.fao.org"], client=client, min_interval=0, sleep=lambda _s: None, **kwargs)


@pytest.fixture
def source() -> registry.FaostatSource:
    return registry.faostat()


@pytest.fixture
def server(tmp_path: Path) -> FakeServer:
    srv = FakeServer(catalogue=(FIXTURES / "catalogue.json").read_bytes())
    for domain in ("QCL", "FS"):
        z = fixture_zip(tmp_path, domain)
        srv.files[z.name] = z.read_bytes()
    return srv


def catalogue_json() -> dict:
    return json.loads((FIXTURES / "catalogue.json").read_text(encoding="utf-8"))
