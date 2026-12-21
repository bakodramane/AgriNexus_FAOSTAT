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
from dataclasses import dataclass, field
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
# The sign-in response, read live on 21 December 2026 (dry run 50812255617; key names only, never values):
# `AuthenticationResult.{AccessToken, ExpiresIn, IdToken, RefreshToken, TokenType}` and `ChallengeParameters`.
# The access token is `AuthenticationResult.AccessToken`; `ExpiresIn` is its lifetime in seconds. A reply
# without that field is an error that lists the key names present, so a change in shape is visible.
TOKEN_PATH = ("AuthenticationResult", "AccessToken")
EXPIRY_PATH = ("AuthenticationResult", "ExpiresIn")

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
        self.login_keys: list[str] = []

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
        self.login_keys = _safe_keys(response)
        self._token, lifetime = _extract_token(response)
        self._expires_at = self._clock() + max(60, lifetime - REFRESH_MARGIN_SECONDS)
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


def _safe_keys(response: httpx.Response) -> list[str]:
    try:
        return key_names(response.json())
    except ValueError:
        return []


def key_names(body: object) -> list[str]:
    """The key names of a sign-in response, one level of nesting (``Parent.child``): never a value."""
    if not isinstance(body, dict):
        return []
    names: list[str] = []
    for key in sorted(map(str, body)):
        names.append(key)
        child = body[key]
        if isinstance(child, dict):
            names.extend(f"{key}.{sub}" for sub in sorted(map(str, child)))
    return names


def _dig(body: object, path: tuple[str, ...]) -> object:
    for key in path:
        body = body.get(key) if isinstance(body, dict) else None
    return body


def _extract_token(response: httpx.Response) -> tuple[str, int]:
    """The access token and its lifetime in seconds, from ``AuthenticationResult``."""
    try:
        body = response.json()
    except ValueError:
        raise ApiError("the sign-in response is not JSON") from None
    if not isinstance(body, dict):
        raise ApiError("the sign-in response is not a JSON object")
    token = _dig(body, TOKEN_PATH)
    if not isinstance(token, str) or not token:
        raise ApiError(f"the sign-in response has no access token; its keys are {key_names(body)}")
    expires = _dig(body, EXPIRY_PATH)
    lifetime = (
        expires
        if isinstance(expires, int) and not isinstance(expires, bool) and expires > 0
        else TOKEN_LIFETIME_SECONDS
    )
    return token, min(lifetime, TOKEN_LIFETIME_SECONDS * 24)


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


STATUS_FILE = "status.json"


def write_status(data_dir: Path, state: str, reason: str = "") -> None:
    """Record whether the API inputs are available. ``reason`` is an error summary, never a secret."""
    if state not in ("available", "unavailable"):
        raise ValueError(state)
    folder = cache_dir(data_dir)
    folder.mkdir(parents=True, exist_ok=True)
    (folder / STATUS_FILE).write_text(
        json.dumps({"state": state, "reason": reason}, ensure_ascii=False) + "\n", encoding="utf-8"
    )


def read_status(data_dir: Path) -> dict[str, str]:
    """The recorded outcome; with nothing recorded and no receipts, the API inputs are unavailable."""
    path = cache_dir(data_dir) / STATUS_FILE
    if path.is_file():
        try:
            body = json.loads(path.read_text(encoding="utf-8"))
            state, reason = str(body["state"]), str(body.get("reason", ""))
            if state in ("available", "unavailable"):
                return {"state": state, "reason": reason}
        except (ValueError, KeyError, TypeError):
            pass
        return {"state": "unavailable", "reason": "the API status file is unreadable"}
    if read_receipts(data_dir):
        return {"state": "available", "reason": ""}
    return {"state": "unavailable", "reason": "the fetch-api job left no files for the build"}


# -- the element-code mapping ----------------------------------------------------------------------------

MAPPING_PATH = Path(__file__).resolve().parents[3] / "config" / "faostat_api.yaml"


@dataclass(frozen=True)
class CodeMapping:
    """Bulk codes to API codes, per domain (``config/faostat_api.yaml``, generated by
    ``scripts/api_code_mapping.py``). Only a ``verified`` mapping may drive a data query: until the API's
    values have been compared with the bulk values, the entries are candidates (``candidate_*``)."""

    status: str
    element: Mapping[str, Mapping[str, str]]  # domain -> bulk element code -> API element code
    item: Mapping[str, Mapping[str, str]]  # domain -> bulk item code -> API item code (when it differs)
    unmapped_elements: Mapping[str, Mapping[str, str]] = field(default_factory=dict)
    unmapped_items: Mapping[str, Mapping[str, str]] = field(default_factory=dict)
    # Entries whose data sample matched the bulk rows (scripts/api_vs_bulk.py): usable one by one, while the
    # rest of the mapping stays a candidate.
    verified_elements: Mapping[str, frozenset[str]] = field(default_factory=dict)
    verified_items: Mapping[str, frozenset[str]] = field(default_factory=dict)

    @classmethod
    def load(cls, path: Path = MAPPING_PATH) -> CodeMapping:
        import yaml

        raw = yaml.safe_load(path.read_text(encoding="utf-8")) or {}

        def codes(block: object) -> dict[str, dict[str, str]]:
            return {
                str(domain): {
                    str(bulk): str(entry["api"] if isinstance(entry, dict) else entry)
                    for bulk, entry in (entries or {}).items()
                }
                for domain, entries in (block or {}).items()
            }

        def reasons(block: object) -> dict[str, dict[str, str]]:
            return {str(d): {str(k): str(v) for k, v in (e or {}).items()} for d, e in (block or {}).items()}

        verified_elements = {
            str(d): frozenset(
                str(c) for c, e in (entries or {}).items() if isinstance(e, dict) and e.get("verified")
            )
            for d, entries in (raw.get("element") or {}).items()
        }
        return cls(
            status=str(raw.get("status", "unverified")),
            element=codes(raw.get("element")),
            item=codes(raw.get("item")),
            unmapped_elements=reasons(raw.get("unmapped_elements")),
            unmapped_items=reasons(raw.get("unmapped_items")),
            verified_elements=verified_elements,
            verified_items={
                str(d): frozenset(str(i) for i in (items or []))
                for d, items in (raw.get("verified_items") or {}).items()
            },
        )

    def candidate_element(self, domain: str, bulk_code: str) -> str | None:
        """The API's candidate for a bulk element code, or None (ambiguous, unmatched, or unlisted)."""
        return self.element.get(domain.upper(), {}).get(bulk_code)

    def candidate_item(self, domain: str, bulk_code: str) -> str | None:
        """The API's candidate item code: the mapped one, or the same code when it was compared and equal."""
        domain = domain.upper()
        if bulk_code in self.unmapped_items.get(domain, {}):
            return None
        return self.item.get(domain, {}).get(bulk_code, bulk_code)

    def api_element(self, domain: str, bulk_code: str) -> str:
        """The API's code for a bulk element code. Refuses unless it was verified against bulk rows."""
        code = self.candidate_element(domain, bulk_code)
        known = self.status == "verified" or bulk_code in self.verified_elements.get(domain.upper(), ())
        if not known or code is None:
            raise ApiError(
                f"element {bulk_code} of {domain} has no verified API code in config/faostat_api.yaml; "
                "verify the mapping by comparing values first (ADR 0007)"
            )
        return code

    def api_item(self, domain: str, bulk_code: str) -> str:
        code = self.candidate_item(domain, bulk_code)
        known = self.status == "verified" or bulk_code in self.verified_items.get(domain.upper(), ())
        if not known or code is None:
            raise ApiError(
                f"item {bulk_code} of {domain} has no verified API code in config/faostat_api.yaml; "
                "verify the mapping by comparing values first (ADR 0007)"
            )
        return code


# -- command line ----------------------------------------------------------------------------------------


SAMPLE_AREA = "106"  # Italy, the Developer Portal's own example
SAMPLES_PER_DOMAIN = 2


def probe_data_samples(
    client: Client,
    domains: list[str],
    data_dir: Path,
    out: Callable[[dict[str, Any]], None],
    mapping: CodeMapping,
) -> None:
    """Evidence for the data route's shape and for the candidate mapping: for each domain, the first
    registered series with a candidate element (and item), asked for one area, saved as
    ``probe_data_*.json``. A refused or failed sample is reported and the probe goes on.
    This step proves nothing and changes no release."""
    from agrinexus import series

    entries = [e for e in series.load().entries if e.series_id.startswith("faostat.")]
    for domain in domains:
        taken = 0
        for e in (x for x in entries if x.domain == domain.upper()):
            element = mapping.candidate_element(domain, e.element)
            item = mapping.candidate_item(domain, e.item)
            if element is None or item is None:
                continue
            params = {"area": SAMPLE_AREA, "item": item, "element": element}
            try:
                body = client.data(domain.upper(), "en", **params)
            except ApiError as exc:
                out(
                    {
                        "source": "faostat",
                        "route": "api",
                        "probe": f"data {domain} {e.series_id}",
                        "error": str(exc),
                    }
                )
            else:
                name = f"probe_data_{domain.upper()}_{e.item}_{e.element}.json"
                r = store(data_dir, name, f"en/data/{domain.upper()}", params, body)
                out(
                    {
                        "source": "faostat",
                        "route": "api",
                        "probe": f"data {domain} {e.series_id}",
                        "bytes": r.bytes,
                    }
                )
            taken += 1
            if taken >= SAMPLES_PER_DOMAIN:
                break


def probe(client: Client, domains: list[str], data_dir: Path, out: Callable[[dict[str, Any]], None]) -> None:
    """Evidence for config/faostat_api.yaml: the sign-in response's key names (never values), and the
    code lists of each domain in English and French, saved as files. The endpoints are those the community
    Python library ``faostat`` 2.0.1 calls (ADR 0007). No credential or token is stored."""
    client.login()
    out({"source": "faostat", "route": "api", "probe": "sign-in response keys", "keys": client.login_keys})
    for lang in LANGS:
        body = client.get(f"{lang}/groups").content
        r = store(data_dir, f"probe_groups_{lang}.json", f"{lang}/groups", {}, body)
        out({"source": "faostat", "route": "api", "probe": f"groups {lang}", "bytes": r.bytes})
        for domain in domains:
            if not domain.isalnum():
                raise ApiError("a domain code is letters and digits")
            body = client.get(f"{lang}/dimensions/{domain}").content
            r = store(
                data_dir, f"probe_dimensions_{domain}_{lang}.json", f"{lang}/dimensions/{domain}", {}, body
            )
            out(
                {
                    "source": "faostat",
                    "route": "api",
                    "probe": f"dimensions {domain} {lang}",
                    "bytes": r.bytes,
                }
            )
            for par in _dimension_ids(body):
                code_list = client.get(f"{lang}/codes/{par}/{domain}").content
                r = store(
                    data_dir,
                    f"probe_codes_{domain}_{par}_{lang}.json",
                    f"{lang}/codes/{par}/{domain}",
                    {},
                    code_list,
                )
                out(
                    {
                        "source": "faostat",
                        "route": "api",
                        "probe": f"codes {domain} {par} {lang}",
                        "bytes": r.bytes,
                    }
                )


def _dimension_ids(body: bytes) -> list[str]:
    """The dimension ids of a ``dimensions/{domain}`` response (``data[].id``), as the library reads them."""
    try:
        rows = json.loads(body)["data"]
        ids = [str(row["id"]) for row in rows]
    except (ValueError, KeyError, TypeError):
        raise ApiError("the dimensions response has no data[].id list") from None
    return [i for i in ids if i.replace("_", "").isalnum()]


def run_cli(
    *,
    ping: bool,
    catalogue: bool,
    domains: list[str] | None,
    series_ids: list[str] | None,
    data_dir: Path,
    probe_domains: list[str] | None = None,
    client_factory: Callable[[], Client] = Client.from_env,
    mapping: CodeMapping | None = None,
) -> int:
    """``agrinexus fetch faostat --api``. One JSON line per step: statuses and counts, never a secret.

    The outcome goes to ``raw/faostat_api/status.json`` (available, or unavailable with the reason), so the
    build records it in the source lock even when this step failed."""
    out: Callable[[dict[str, Any]], None] = lambda d: print(json.dumps(d, ensure_ascii=False))  # noqa: E731
    try:
        client = client_factory()
    except MissingCredentials as exc:
        out({"source": "faostat", "route": "api", "status": "skipped", "reason": str(exc)})
        write_status(data_dir, "unavailable", str(exc))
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
            if probe_domains:
                probe(client, probe_domains, data_dir, out)
                probe_data_samples(client, probe_domains, data_dir, out, mapping or CodeMapping.load())
            for domain in domains or []:
                mapping = mapping or CodeMapping.load()
                _fetch_domain(client, domain, series_ids, data_dir, mapping, out)
        except ApiError as exc:
            out({"source": "faostat", "route": "api", "status": "error", "reason": str(exc)})
            write_status(data_dir, "unavailable", str(exc))
            return 3
    write_status(data_dir, "available")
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
        params = {
            "item": mapping.api_item(domain.upper(), e.item),
            "element": mapping.api_element(domain.upper(), e.element),
        }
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
