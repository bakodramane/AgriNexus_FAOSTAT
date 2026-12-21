"""FAOSTAT API client with developer credentials (docs/adr/0007-faostat-api.md).

Only the pipeline calls the API, and only while it builds a release; the browser never does. Written from
the FAOSTAT Developer Portal's Welcome tab (captured 21 April 2026): the base URL, ``POST auth/login`` (form
body ``username`` and ``password``), ``Authorization: Bearer <access token>``,
``GET {lang}/groupsanddomains``,
``GET {lang}/data/{domain}?area=&item=&element=&year=``, and ``GET ping``. The "API documentation" tab has not
been read: the sign-in response's field names, paging, rate limits, and output formats are NOT known, so this
module assumes none of them (see the ADR).

Credentials rules (docs/SECURITY.md):

- ``FAOSTAT_USERNAME`` and ``FAOSTAT_PASSWORD`` come from the environment only. The password is sent only in
  the
  form body of ``POST auth/login``. Tokens live in memory only.
- Nothing logs the username, password, tokens, headers, bodies, or the response body. Request logging of httpx
  and httpcore is switched off, and every error message is built from the method, the path, and the status.
- The access token lasts 60 minutes. The client signs in again 5 minutes before expiry, and once on a 401, and
  retries the original request once only.
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
import time
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from urllib.parse import urlencode

import httpx

from agrinexus import __version__

HOST = "faostatservices.fao.org"
BASE_URL = f"https://{HOST}/api/v1/"
USERNAME_VAR = "FAOSTAT_USERNAME"
PASSWORD_VAR = "FAOSTAT_" + "PASSWORD"
TOKEN_LIFETIME_SECONDS = 60 * 60  # stated on the Developer Portal
REFRESH_MARGIN_SECONDS = 5 * 60
LANGS = ("en", "fr")
RETRYABLE = frozenset({408, 425, 429, 500, 502, 503, 504})
MAX_WAIT = 120.0
TIMEOUT = httpx.Timeout(connect=20.0, read=120.0, write=30.0, pool=20.0)
# The sign-in response's field names are not documented in the material read. These names are tried, in order;
# when none is a string, the error names the keys that were present (never their values).
TOKEN_KEYS = ("access_token", "accessToken", "AccessToken", "token", "id_token")

log = logging.getLogger(__name__)


class ApiError(RuntimeError):
    """An API call failed. The message holds no credential, token, header, or response body."""


class MissingCredentials(ApiError):
    """``FAOSTAT_USERNAME`` or ``FAOSTAT_PASSWORD`` is not set: the bulk path still works."""


def silence_request_logging() -> None:
    """Switch off httpx and httpcore request logging: a log line can carry a URL, and debug lines more."""
    for name in ("httpx", "httpcore"):
        logging.getLogger(name).setLevel(logging.CRITICAL)
        logging.getLogger(name).propagate = False


@dataclass(frozen=True)
class ApiReceipt:
    """How one file was retrieved. No credential, token, or header is ever part of it."""

    method: str  # "api"
    endpoint: str  # path below the base URL, for example "en/data/QCL"
    query: str  # the query string, for example "area=106&item=15"
    retrieved_at_utc: str
    bytes: int
    sha256: str
    file: str

    def as_dict(self) -> dict[str, Any]:
        return {
            "method": self.method,
            "endpoint": self.endpoint,
            "query": self.query,
            "retrieved_at_utc": self.retrieved_at_utc,
            "bytes": self.bytes,
            "sha256": self.sha256,
            "file": self.file,
        }


class Client:
    def __init__(
        self,
        username: str,
        password: str,
        *,
        transport: httpx.BaseTransport | None = None,
        clock: Callable[[], float] = time.monotonic,
        sleep: Callable[[float], None] = time.sleep,
        max_retries: int = 4,
        base_url: str = BASE_URL,
    ) -> None:
        if not username or not password:
            raise MissingCredentials(f"{USERNAME_VAR} and {PASSWORD_VAR} must be set")
        if not base_url.startswith("https://"):
            raise ApiError("the FAOSTAT API is reached over HTTPS only")
        silence_request_logging()
        self._username = username
        self._password = password
        self._token: str | None = None
        self._expires_at = 0.0
        self._clock = clock
        self._sleep = sleep
        self._max_retries = max_retries
        self._base = base_url
        self._http = httpx.Client(
            transport=transport,
            timeout=TIMEOUT,
            follow_redirects=False,
            headers={"User-Agent": f"AgriNexus-pipeline/{__version__} (independent open-source project)"},
        )
        self.logins = 0

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None, **kwargs: Any) -> Client:
        env = os.environ if env is None else env
        user, password = env.get(USERNAME_VAR, ""), env.get(PASSWORD_VAR, "")
        if not user or not password:
            raise MissingCredentials(
                f"{USERNAME_VAR} and {PASSWORD_VAR} are not set. The FAOSTAT API route needs the developer "
                "credentials (the data-release workflow supplies them from its faostat-api environment); "
                "the bulk path works without them."
            )
        return cls(user, password, **kwargs)

    def close(self) -> None:
        self._http.close()
        self._token = None

    def __enter__(self) -> Client:
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    def __repr__(self) -> str:  # never shows a credential
        return f"Client(base={self._base!r}, signed_in={self._token is not None})"

    # -- sign-in -------------------------------------------------------------------------------------

    def login(self) -> None:
        """``POST auth/login``: the password goes in the form body only. The token stays in memory."""
        try:
            response = self._http.post(
                self._base + "auth/login",
                content=urlencode({"username": self._username, "password": self._password}),
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
        except httpx.HTTPError as exc:
            raise ApiError(f"sign-in failed: {type(exc).__name__}") from None
        if response.status_code != 200:
            raise ApiError(f"sign-in was refused (HTTP {response.status_code}); check the credentials")
        self._token = _extract_token(response)
        self._expires_at = self._clock() + TOKEN_LIFETIME_SECONDS - REFRESH_MARGIN_SECONDS
        self.logins += 1
        _mask(self._token)

    def _ensure_token(self) -> str:
        if self._token is None or self._clock() >= self._expires_at:
            self.login()
        if self._token is None:
            raise ApiError("no access token after sign-in")
        return self._token

    # -- requests ------------------------------------------------------------------------------------

    def get(
        self, path: str, params: Mapping[str, str | int] | None = None, *, auth: bool = True
    ) -> httpx.Response:
        """``GET`` with the bearer token. A 401 signs in again and retries once; 429 and 5xx back off."""
        url = self._base + path.lstrip("/")
        retried_auth = False
        attempt = 0
        while True:
            headers = {"Authorization": f"Bearer {self._ensure_token()}"} if auth else {}
            try:
                response = self._http.get(url, params=dict(params or {}), headers=headers)
            except httpx.HTTPError as exc:
                if attempt >= self._max_retries:
                    raise ApiError(f"GET {path} failed: {type(exc).__name__}") from None
                attempt += 1
                self._sleep(_backoff(attempt, None))
                continue
            code = response.status_code
            if code == 401 and auth and not retried_auth:
                retried_auth = True
                self._token = None  # the original request is retried once, with a fresh sign-in
                continue
            if code in RETRYABLE and attempt < self._max_retries:
                attempt += 1
                self._sleep(_backoff(attempt, response.headers.get("Retry-After")))
                continue
            if code != 200:
                raise ApiError(f"GET {path} returned HTTP {code}")
            return response

    def ping(self) -> int:
        """``GET ping``, with no credentials: the status code."""
        response = self._http.get(self._base + "ping")
        return response.status_code

    def groups_and_domains(self, lang: str = "en") -> bytes:
        _check_lang(lang)
        return self.get(f"{lang}/groupsanddomains").content

    def data(self, domain: str, lang: str = "en", **params: str | int) -> bytes:
        """``GET {lang}/data/{domain}`` with the documented parameters (area, item, element, year)."""
        _check_lang(lang)
        if not domain.isalnum():
            raise ApiError("a domain code is letters and digits")
        return self.get(f"{lang}/data/{domain}", params).content


def _check_lang(lang: str) -> None:
    if lang not in LANGS:
        raise ApiError(f"lang must be one of {LANGS}")


def _backoff(attempt: int, retry_after: str | None) -> float:
    if retry_after:
        try:
            return min(MAX_WAIT, max(0.0, float(retry_after)))
        except ValueError:
            pass
    return min(MAX_WAIT, 2.0**attempt)


def _extract_token(response: httpx.Response) -> str:
    try:
        body = response.json()
    except ValueError:
        raise ApiError("the sign-in response is not JSON") from None
    if isinstance(body, dict):
        for key in TOKEN_KEYS:
            value = body.get(key)
            if isinstance(value, str) and value:
                return value
        raise ApiError(f"the sign-in response has no access token; its keys are {sorted(map(str, body))}")
    raise ApiError("the sign-in response is not a JSON object")


def _mask(token: str) -> None:
    """Tell the GitHub runner to mask the token in any log line (a no-op elsewhere)."""
    if os.environ.get("GITHUB_ACTIONS") == "true":
        print(f"::add-mask::{token}", flush=True)


# -- retrieval into the cache ---------------------------------------------------------------------------


def cache_dir(data_dir: Path) -> Path:
    return data_dir / "raw" / "faostat_api"


def store(
    data_dir: Path, name: str, endpoint: str, params: Mapping[str, str | int], body: bytes
) -> ApiReceipt:
    """Write one response under ``raw/faostat_api/`` with a receipt line (no credential is ever in it)."""
    folder = cache_dir(data_dir)
    folder.mkdir(parents=True, exist_ok=True)
    (folder / name).write_bytes(body)
    receipt = ApiReceipt(
        method="api",
        endpoint=endpoint,
        query=urlencode(dict(params)),
        retrieved_at_utc=datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
        bytes=len(body),
        sha256=hashlib.sha256(body).hexdigest(),
        file=name,
    )
    with (folder / "receipts.jsonl").open("a", encoding="utf-8") as f:
        f.write(json.dumps(receipt.as_dict(), ensure_ascii=False) + "\n")
    return receipt


def read_receipts(data_dir: Path) -> list[ApiReceipt]:
    path = cache_dir(data_dir) / "receipts.jsonl"
    if not path.is_file():
        return []
    return [ApiReceipt(**json.loads(line)) for line in path.read_text(encoding="utf-8").splitlines() if line]


# -- the element-code mapping ----------------------------------------------------------------------------

MAPPING_PATH = Path(__file__).resolve().parents[3] / "config" / "faostat_api.yaml"


@dataclass(frozen=True)
class CodeMapping:
    status: str
    element: Mapping[str, str]
    area: Mapping[str, str]
    item: Mapping[str, str]

    @classmethod
    def load(cls, path: Path = MAPPING_PATH) -> CodeMapping:
        import yaml

        raw = yaml.safe_load(path.read_text(encoding="utf-8")) or {}
        return cls(
            status=str(raw.get("status", "unverified")),
            element={str(k): str(v) for k, v in (raw.get("element") or {}).items()},
            area={str(k): str(v) for k, v in (raw.get("area") or {}).items()},
            item={str(k): str(v) for k, v in (raw.get("item") or {}).items()},
        )

    def api_element(self, bulk_code: str) -> str:
        """The API's code for a bulk element code. Refuses when the mapping has none: no offset is assumed."""
        if self.status != "verified" or bulk_code not in self.element:
            raise ApiError(
                f"element {bulk_code} has no verified API code in config/faostat_api.yaml; "
                "read it from the API's code lists first (ADR 0007)"
            )
        return self.element[bulk_code]

    def api_area(self, bulk_code: str) -> str:
        return self.area.get(bulk_code, bulk_code)

    def api_item(self, bulk_code: str) -> str:
        return self.item.get(bulk_code, bulk_code)


# -- command line ----------------------------------------------------------------------------------------


def run_cli(
    *,
    ping: bool,
    catalogue: bool,
    domains: list[str] | None,
    series_ids: list[str] | None,
    data_dir: Path,
    client_factory: Callable[[], Client] = Client.from_env,
    mapping: CodeMapping | None = None,
) -> int:
    """``agrinexus fetch faostat --api``. One JSON line per step: statuses and counts, never a secret."""
    out: Callable[[dict[str, Any]], None] = lambda d: print(json.dumps(d, ensure_ascii=False))  # noqa: E731
    try:
        client = client_factory()
    except MissingCredentials as exc:
        out({"source": "faostat", "route": "api", "status": "skipped", "reason": str(exc)})
        return 3
    with client:
        try:
            if ping:
                out({"source": "faostat", "route": "api", "ping": client.ping()})
            if catalogue:
                for lang in LANGS:
                    body = client.groups_and_domains(lang)
                    r = store(data_dir, f"groupsanddomains_{lang}.json", f"{lang}/groupsanddomains", {}, body)
                    out(
                        {
                            "source": "faostat",
                            "route": "api",
                            "catalogue": lang,
                            "bytes": r.bytes,
                            "sha256": r.sha256,
                        }
                    )
            for domain in domains or []:
                mapping = mapping or CodeMapping.load()
                _fetch_domain(client, domain, series_ids, data_dir, mapping, out)
        except ApiError as exc:
            out({"source": "faostat", "route": "api", "status": "error", "reason": str(exc)})
            return 3
    return 0


def _fetch_domain(
    client: Client,
    domain: str,
    series_ids: list[str] | None,
    data_dir: Path,
    mapping: CodeMapping,
    out: Callable[[dict[str, Any]], None],
) -> None:
    from agrinexus import series

    entries = [
        e for e in series.load().entries if e.domain == domain.upper() and e.series_id.startswith("faostat.")
    ]
    if series_ids:
        entries = [e for e in entries if e.series_id in series_ids]
    if not entries:
        raise ApiError(f"no registered FAOSTAT series for domain {domain}")
    for e in entries:
        params = {"item": mapping.api_item(e.item), "element": mapping.api_element(e.element)}
        body = client.data(domain.upper(), "en", **params)
        r = store(
            data_dir,
            f"data_{domain.upper()}_{e.item}_{e.element}.json",
            f"en/data/{domain.upper()}",
            params,
            body,
        )
        out(
            {"source": "faostat", "route": "api", "series": e.series_id, "bytes": r.bytes, "sha256": r.sha256}
        )
