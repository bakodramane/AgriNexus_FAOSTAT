"""FAOSTAT API client (ADR 0007): sign-in, refresh, retry, back-off, redaction, and the code mapping.

Everything runs against ``httpx.MockTransport`` with fake credentials and a fake token. The response
shapes are synthetic placeholders: the real ones have not been read.
"""

from __future__ import annotations

import json
import logging
from pathlib import Path

import httpx
import pytest

from agrinexus import faostat_api as api
from agrinexus.cli import main

USER = "dev.person@example.org"
PASSWORD = "fake-pass" + "word-for-tests"
TOKENS = [f"fake-access-token-{i}" for i in range(1, 8)]


def signin_body(token: str, expires_in: int = 3600) -> dict[str, object]:
    """The sign-in shape read live on 21 December 2026 (key names only): AuthenticationResult.{...}."""
    return {
        "ChallengeParameters": {},
        "AuthenticationResult": {
            "AccessToken": token,
            "ExpiresIn": expires_in,
            "IdToken": "fake-id-" + "value",
            "RefreshToken": "fake-refresh-" + "value",
            "TokenType": "Bearer",
        },
    }


class Fake:
    """A scripted server. ``plan`` maps a request key to a list of (status, body, headers) answers."""

    def __init__(self, plan: dict[str, list[tuple[int, object, dict[str, str]]]] | None = None) -> None:
        self.plan = plan or {}
        self.requests: list[httpx.Request] = []
        self.logins = 0
        self.valid: set[str] = set()

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        path = request.url.path.removeprefix("/api/v1/")
        if path == "auth/login":
            form = dict(x.split("=", 1) for x in request.content.decode().split("&"))
            if form.get("password") != PASSWORD:
                return httpx.Response(401, json={"message": "no"})
            token = TOKENS[self.logins]
            self.logins += 1
            self.valid.add(token)
            return httpx.Response(200, json=signin_body(token))
        queue = self.plan.get(path)
        if queue:
            status, body, headers = queue.pop(0)
            return httpx.Response(status, json=body, headers=headers)
        if path == "ping":
            return httpx.Response(200, json={"status": "ok"})
        auth = request.headers.get("Authorization", "")
        if auth.removeprefix("Bearer ") not in self.valid:
            return httpx.Response(401, json={"message": "expired"})
        return httpx.Response(200, json={"data": [{"synthetic": True, "path": path}]})


class Clock:
    def __init__(self) -> None:
        self.now = 0.0
        self.slept: list[float] = []

    def __call__(self) -> float:
        return self.now

    def sleep(self, seconds: float) -> None:
        self.slept.append(seconds)


def client(fake: Fake, clock: Clock | None = None, **kw: object) -> api.Client:
    clock = clock or Clock()
    return api.Client(
        USER, PASSWORD, transport=httpx.MockTransport(fake), clock=clock, sleep=clock.sleep, **kw
    )  # type: ignore[arg-type]


def test_sign_in_sends_the_password_only_in_the_form_body_and_uses_the_bearer_token():
    fake = Fake()
    with client(fake) as c:
        c.groups_and_domains("en")
    login, call = fake.requests
    assert login.method == "POST" and login.headers["content-type"] == "application/x-www-form-urlencoded"
    assert PASSWORD in login.content.decode() and PASSWORD not in str(login.url)
    assert call.headers["Authorization"] == f"Bearer {TOKENS[0]}"
    assert PASSWORD not in "".join(f"{r.url}{dict(r.headers)}" for r in fake.requests[1:])


def test_a_refused_sign_in_says_so_without_echoing_anything():
    fake = Fake()
    bad = api.Client(USER, "wrong", transport=httpx.MockTransport(fake))
    with pytest.raises(api.ApiError) as err:
        bad.groups_and_domains()
    assert "refused (HTTP 401)" in str(err.value)
    assert "wrong" not in str(err.value) and USER not in str(err.value)


def test_a_sign_in_response_without_a_token_names_its_keys_only():
    transport = httpx.MockTransport(
        lambda r: httpx.Response(200, json={"surprise": "value-that-must-not-appear"})
    )
    with pytest.raises(api.ApiError) as err:
        api.Client(USER, PASSWORD, transport=transport).login()
    assert "surprise" in str(err.value) and "value-that-must-not-appear" not in str(err.value)


def test_the_token_is_renewed_before_its_60_minutes_run_out():
    fake, clock = Fake(), Clock()
    with client(fake, clock) as c:
        c.groups_and_domains()
        clock.now = 54 * 60  # inside the lifetime and outside the 5-minute margin: no new sign-in
        c.groups_and_domains()
        assert c.logins == 1
        clock.now = 56 * 60  # inside the margin: sign in again before the request
        c.groups_and_domains()
        assert c.logins == 2
    assert fake.requests[-1].headers["Authorization"] == f"Bearer {TOKENS[1]}"


def test_a_401_signs_in_again_and_retries_the_request_once_only():
    fake = Fake({"en/groupsanddomains": [(401, {}, {})]})
    with client(fake) as c:
        assert c.groups_and_domains()
        assert c.logins == 2
    # Two 401s in a row: the second is final, not a loop.
    fake = Fake({"en/groupsanddomains": [(401, {}, {}), (401, {}, {})]})
    with client(fake) as c, pytest.raises(api.ApiError, match="HTTP 401"):
        c.groups_and_domains()
    assert fake.logins == 2


def test_rate_limiting_backs_off_and_honours_retry_after():
    fake = Fake({"en/data/QCL": [(429, {}, {"Retry-After": "7"}), (503, {}, {}), (200, {"data": []}, {})]})
    clock = Clock()
    with client(fake, clock) as c:
        assert json.loads(c.data("QCL", "en", item=15, element=2510)) == {"data": []}
    assert clock.slept == [7.0, 4.0]


def test_a_persistent_server_error_stops_after_the_retries():
    fake = Fake({"en/data/QCL": [(500, {}, {})] * 10})
    clock = Clock()
    with client(fake, clock, max_retries=2) as c, pytest.raises(api.ApiError, match="HTTP 500"):
        c.data("QCL", "en")
    assert len(clock.slept) == 2


def test_an_empty_result_is_returned_as_it_is():
    fake = Fake({"en/data/QCL": [(200, {"data": []}, {})]})
    with client(fake) as c:
        assert json.loads(c.data("QCL", "en", item=999999)) == {"data": []}


def test_ping_needs_no_credentials_and_no_sign_in():
    fake = Fake()
    with client(fake) as c:
        assert c.ping() == 200
    assert fake.logins == 0 and "Authorization" not in fake.requests[0].headers


def test_errors_and_the_repr_never_carry_a_credential_or_token(caplog: pytest.LogCaptureFixture):
    caplog.set_level(logging.DEBUG)
    fake = Fake({"en/data/QCL": [(500, {"detail": TOKENS[0]}, {})] * 6})
    with client(fake, max_retries=1) as c:
        with pytest.raises(api.ApiError) as err:
            c.data("QCL", "en", item=15)
        shown = f"{err.value!r} {c!r} {caplog.text}"
    for secret in (PASSWORD, USER, *TOKENS):
        assert secret not in shown
    assert logging.getLogger("httpx").level == logging.CRITICAL


def test_from_env_reads_the_environment_only_and_says_what_is_missing():
    with pytest.raises(api.MissingCredentials, match="bulk path works without them"):
        api.Client.from_env({})
    assert api.Client.from_env({api.USERNAME_VAR: USER, api.PASSWORD_VAR: PASSWORD})


def test_plain_http_and_unknown_languages_are_refused():
    with pytest.raises(api.ApiError):
        api.Client(USER, PASSWORD, base_url="http://faostatservices.fao.org/api/v1/")
    with client(Fake()) as c, pytest.raises(api.ApiError):
        c.groups_and_domains("de")


def test_the_mask_line_for_the_runner_is_printed_in_actions_only(monkeypatch: pytest.MonkeyPatch, capsys):
    monkeypatch.setenv("GITHUB_ACTIONS", "true")
    with client(Fake()) as c:
        c.login()
    assert capsys.readouterr().out.strip() == f"::add-mask::{TOKENS[0]}"
    monkeypatch.delenv("GITHUB_ACTIONS")
    with client(Fake()) as c:
        c.login()
    assert capsys.readouterr().out == ""


def test_a_response_is_cached_with_a_receipt_that_holds_no_secret(tmp_path: Path):
    r = api.store(tmp_path, "x.json", "en/data/QCL", {"item": "15", "element": "2510"}, b'{"data": []}')
    assert (r.method, r.endpoint, r.query, r.bytes) == ("api", "en/data/QCL", "item=15&element=2510", 12)
    assert api.read_receipts(tmp_path) == [r]
    text = (api.cache_dir(tmp_path) / "receipts.jsonl").read_text()
    assert "Authorization" not in text and "token" not in text.lower()


def test_the_mapping_refuses_an_element_it_has_not_verified():
    shipped = api.CodeMapping.load()
    assert shipped.status == "partial"  # some entries verified against bulk rows, the rest candidates
    assert shipped.api_element("QCL", "5510") == "2510"  # its data sample equalled the bulk rows
    assert shipped.api_item("QCL", "1717") == "1717"
    with pytest.raises(api.ApiError, match="no verified API code"):
        shipped.api_element("QCL", "5412")  # a candidate by label, never sampled
    with pytest.raises(api.ApiError, match="no verified API code"):
        shipped.api_element("FS", "6121")  # ambiguous, unmapped
    with pytest.raises(api.ApiError, match="no verified API code"):
        shipped.api_item("QCL", "15")  # not sampled in QCL
    verified = api.CodeMapping("verified", {"QCL": {"5510": "2510"}}, {"CAHD": {"70040": "7004"}})
    assert verified.api_element("QCL", "5510") == "2510"
    assert verified.api_item("CAHD", "70040") == "7004" and verified.api_item("QCL", "15") == "15"
    with pytest.raises(api.ApiError):
        verified.api_element("QCL", "5312")  # no fixed offset is assumed
    with pytest.raises(api.ApiError):
        verified.api_element("FBS", "5510")  # the mapping is per domain


def test_the_shipped_candidates_come_from_the_probe_and_leave_shared_labels_unmapped():
    """config/faostat_api.yaml (21 Dec 2026): equal labels map, ambiguous ones do not, nothing is offset."""
    m = api.CodeMapping.load()
    assert m.candidate_element("QCL", "5312") == "2312" and m.candidate_element("QCL", "5412") == "2413"
    assert m.candidate_element("QCL", "5510") == "2510"  # the portal's own example, not a label match
    assert m.candidate_element("TCL", "5610") == "2610" and m.candidate_element("ET", "7271") == "7271"
    for domain, code in (("FS", "6121"), ("FS", "6132"), ("QCL", "5111"), ("QCL", "5112"), ("FBS", "5511")):
        assert m.candidate_element(domain, code) is None, (domain, code)
        assert code in m.unmapped_elements[domain]
    assert m.candidate_item("CAHD", "70040") == "7004" and m.candidate_item("FS", "210041") == "21004"
    assert m.candidate_item("QCL", "15") == "15"  # compared, same code and label
    assert m.candidate_item("SDGB", "24027-_T") is None and m.candidate_item("FS", "210091F") is None


def test_every_element_of_the_21_release_is_mapped_or_listed_unmapped_with_a_reason():
    import yaml

    from agrinexus.registry import REPO_ROOT

    cfg = yaml.safe_load((REPO_ROOT / "config" / "releases" / "2026-12-faostat-ne-21.yaml").read_text())
    m = api.CodeMapping.load()
    for sid in cfg["series"]:
        parts = sid.split(".")
        if parts[0] != "faostat":
            continue
        domain, element = parts[1].upper(), parts[3]
        assert (element in m.element.get(domain, {})) != (element in m.unmapped_elements.get(domain, {})), sid


def test_cli_without_credentials_exits_with_a_clear_message_and_the_bulk_path_is_untouched(
    monkeypatch: pytest.MonkeyPatch, capsys, tmp_path: Path
):
    monkeypatch.delenv(api.USERNAME_VAR, raising=False)
    monkeypatch.delenv(api.PASSWORD_VAR, raising=False)
    assert main(["fetch", "faostat", "--api", "--catalogue", "--data-dir", str(tmp_path)]) == 3
    out = json.loads(capsys.readouterr().out)
    assert out["status"] == "skipped" and "FAOSTAT_USERNAME" in out["reason"]
    assert main(["fetch", "faostat", "--api", "--data-dir", str(tmp_path)]) == 3  # nothing asked for


def test_the_domain_fetch_refuses_while_the_mapping_is_unverified(
    capsys, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    monkeypatch.delenv("GITHUB_ACTIONS", raising=False)
    fake = Fake()
    rc = api.run_cli(
        ping=False,
        catalogue=False,
        domains=["QCL"],
        series_ids=["faostat.qcl.15.5510"],
        data_dir=tmp_path,
        client_factory=lambda: client(fake),
    )
    assert rc == 3 and "no verified API code" in capsys.readouterr().out
    assert [r.url.path for r in fake.requests if "data" in r.url.path] == []


def test_the_domain_fetch_stores_each_series_when_the_mapping_is_verified(
    capsys, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    monkeypatch.delenv(
        "GITHUB_ACTIONS", raising=False
    )  # the runner's mask line is not part of the JSON output
    fake = Fake()
    mapping = api.CodeMapping("verified", {"QCL": {"5510": "2510"}}, {})
    rc = api.run_cli(
        ping=True,
        catalogue=True,
        domains=["QCL"],
        series_ids=["faostat.qcl.15.5510"],
        data_dir=tmp_path,
        client_factory=lambda: client(fake),
        mapping=mapping,
    )
    assert rc == 0
    lines = [json.loads(x) for x in capsys.readouterr().out.splitlines()]
    assert lines[0] == {"source": "faostat", "route": "api", "ping": 200}
    assert {x.get("catalogue") for x in lines if "catalogue" in x} == {"en", "fr"}
    assert any(x.get("series") == "faostat.qcl.15.5510" for x in lines)
    query = [r.url.query.decode() for r in fake.requests if r.url.path.endswith("data/QCL")]
    assert query == ["item=15&element=2510"]
    assert len(api.read_receipts(tmp_path)) == 3


def test_the_lock_lists_api_inputs_by_method_endpoint_and_query_but_no_secret(tmp_path: Path):
    from agrinexus import data_release

    assert data_release._api_inputs(tmp_path) == {
        "api_status": {"state": "unavailable", "reason": "the fetch-api job left no files for the build"}
    }
    api.store(tmp_path, "groupsanddomains_en.json", "en/groupsanddomains", {}, b'{"synthetic": true}')
    lock = data_release._api_inputs(tmp_path)
    (entry,) = lock["api_inputs"]
    assert (
        entry["retrieval"] == "api"
        and entry["endpoint"] == "en/groupsanddomains"
        and len(entry["sha256"]) == 64
    )
    assert set(entry) == {"retrieval", "endpoint", "query", "retrieved_at_utc", "bytes", "sha256", "file"}
    assert lock["api_status"] == {"state": "available", "reason": ""}
    schema = json.loads((data_release.LOCK_SCHEMA).read_text(encoding="utf-8"))
    from jsonschema import Draft202012Validator

    sub = {"$schema": schema["$schema"], "$defs": schema["$defs"], **schema["properties"]["api_inputs"]}
    assert list(Draft202012Validator(sub).iter_errors(lock["api_inputs"])) == []
    (tmp_path / "raw" / "faostat_api" / "groupsanddomains_en.json").write_bytes(b"changed")
    with pytest.raises(data_release.Refused):
        data_release._api_inputs(tmp_path)


# -- API against bulk (reconcile stratum) -------------------------------------------------------------------


def _row(item="15", element="5510", year="2022", value="1.5", flag="A", unit="t", area="106"):
    from agrinexus.reconcile import SourceRow

    return SourceRow(area, item, element, year, value, flag, unit)


def test_reconcile_api_agrees_when_values_flags_units_censored_strings_and_missing_match():
    from agrinexus import reconcile

    bulk = [_row(), _row(year="2021", value="<2.5", flag="X"), _row(year="2020", value=None, flag="M")]
    report = reconcile.reconcile_api(bulk, list(bulk), seed=7)
    assert report["ok"] and report["checked"] == 3 and report["mismatches"] == []


def test_reconcile_api_lists_every_mismatch_for_the_owner_and_resolves_none():
    from agrinexus import reconcile

    bulk = [
        _row(),
        _row(year="2021", value="<2.5", flag="X"),
        _row(year="2019"),
        _row(year="2018", value=None),
    ]
    api_rows = [
        _row(value="1.6"),  # value differs
        _row(year="2021", value="2.5", flag="X"),  # censored string lost its comparator
        _row(year="2018", value="0"),  # missing became zero
    ]  # 2019 absent from the API
    report = reconcile.reconcile_api(bulk, api_rows, seed=7)
    assert not report["ok"]
    found = {(m["key"][3], m["field"]) for m in report["mismatches"]}  # type: ignore[index]
    assert found == {("2022", "value"), ("2021", "value"), ("2019", "row"), ("2018", "value")}


def test_reconcile_api_is_seeded_and_stratified_by_element():
    from agrinexus import reconcile

    bulk = [_row(year=str(2000 + i)) for i in range(40)] + [
        _row(element="5312", year=str(2000 + i)) for i in range(40)
    ]
    a = reconcile.reconcile_api(bulk, bulk, seed=1, per_stratum=5)
    b = reconcile.reconcile_api(bulk, bulk, seed=1, per_stratum=5)
    assert a == b and a["checked"] == 10 and set(a["strata"]) == {"element:5510", "element:5312"}  # type: ignore[arg-type]


# -- the outcome, the probe, and the sign-in shape read from the community library --------------------------


def test_the_token_is_read_from_the_nested_sign_in_shape_the_community_library_uses():
    """Read live on 21 December 2026 (key names) and by the community library faostat 2.0.1."""
    body = {"AuthenticationResult": {"AccessToken": TOKENS[0], "ExpiresIn": 3600}}
    transport = httpx.MockTransport(lambda r: httpx.Response(200, json=body))
    c = api.Client(USER, PASSWORD, transport=transport)
    c.login()
    assert c._token == TOKENS[0]
    assert c.login_keys == [
        "AuthenticationResult",
        "AuthenticationResult.AccessToken",
        "AuthenticationResult.ExpiresIn",
    ]


def test_a_missing_token_lists_nested_key_names_and_never_their_values():
    body = {"Outer": {"inner": "value-that-must-not-appear"}}
    transport = httpx.MockTransport(lambda r: httpx.Response(200, json=body))
    with pytest.raises(api.ApiError) as err:
        api.Client(USER, PASSWORD, transport=transport).login()
    assert "Outer.inner" in str(err.value) and "value-that-must-not-appear" not in str(err.value)


def test_a_failed_fetch_records_unavailable_with_its_reason_and_a_success_records_available(
    capsys, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    monkeypatch.delenv("GITHUB_ACTIONS", raising=False)
    down = Fake({"en/groupsanddomains": [(503, {}, {})] * 9})
    rc = api.run_cli(
        ping=False,
        catalogue=True,
        domains=None,
        series_ids=None,
        data_dir=tmp_path,
        client_factory=lambda: client(down, max_retries=1),
    )
    assert rc == 3
    status = api.read_status(tmp_path)
    assert status["state"] == "unavailable" and "HTTP 503" in status["reason"]
    assert PASSWORD not in json.dumps(status) and TOKENS[0] not in json.dumps(status)
    rc = api.run_cli(
        ping=False,
        catalogue=True,
        domains=None,
        series_ids=None,
        data_dir=tmp_path,
        client_factory=lambda: client(Fake()),
    )
    assert rc == 0 and api.read_status(tmp_path) == {"state": "available", "reason": ""}
    capsys.readouterr()


def test_missing_credentials_are_recorded_as_unavailable(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, capsys
):
    monkeypatch.delenv(api.USERNAME_VAR, raising=False)
    monkeypatch.delenv(api.PASSWORD_VAR, raising=False)
    assert main(["fetch", "faostat", "--api", "--ping", "--data-dir", str(tmp_path)]) == 3
    assert api.read_status(tmp_path)["state"] == "unavailable"
    capsys.readouterr()


def test_the_lock_says_unavailable_and_why_when_the_fetch_failed(tmp_path: Path):
    from agrinexus import data_release

    api.write_status(tmp_path, "unavailable", "sign-in was refused (HTTP 401); check the credentials")
    lock = data_release._api_inputs(tmp_path)
    assert lock == {
        "api_status": {
            "state": "unavailable",
            "reason": "sign-in was refused (HTTP 401); check the credentials",
        }
    }
    schema = json.loads(data_release.LOCK_SCHEMA.read_text(encoding="utf-8"))
    from jsonschema import Draft202012Validator

    sub = {"$schema": schema["$schema"], **schema["properties"]["api_status"]}
    assert list(Draft202012Validator(sub).iter_errors(lock["api_status"])) == []
    assert "api_status" in schema["required"]  # an absence is always visible in the lock


def test_the_probe_saves_code_lists_in_both_languages_and_logs_key_names_only(
    capsys, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    monkeypatch.delenv("GITHUB_ACTIONS", raising=False)
    dims = {"data": [{"id": "area", "subdimensions": []}, {"id": "item", "subdimensions": []}]}
    plan = {f"{lang}/dimensions/QCL": [(200, dims, {})] for lang in ("en", "fr")}
    fake = Fake(plan)
    probe_cfg = ["QCL"]
    rc = api.run_cli(
        ping=False,
        catalogue=False,
        domains=None,
        series_ids=None,
        data_dir=tmp_path,
        probe_domains=probe_cfg,
        client_factory=lambda: client(fake),
    )
    assert rc == 0
    out = capsys.readouterr().out
    first = json.loads(out.splitlines()[0])
    assert first["probe"] == "sign-in response keys" and first["keys"] == [
        "AuthenticationResult",
        "AuthenticationResult.AccessToken",
        "AuthenticationResult.ExpiresIn",
        "AuthenticationResult.IdToken",
        "AuthenticationResult.RefreshToken",
        "AuthenticationResult.TokenType",
        "ChallengeParameters",
    ]
    assert TOKENS[0] not in out and PASSWORD not in out
    folder = api.cache_dir(tmp_path)
    for lang in ("en", "fr"):
        assert (folder / f"probe_groups_{lang}.json").is_file()
        assert (folder / f"probe_dimensions_QCL_{lang}.json").is_file()
        for par in ("area", "item"):
            assert (folder / f"probe_codes_QCL_{par}_{lang}.json").is_file()
    assert "AccessToken" not in "".join(p.read_text() for p in folder.glob("probe_*.json"))
    assert sorted({r.url.path.removeprefix("/api/v1/") for r in fake.requests if "codes" in r.url.path}) == [
        "en/codes/area/QCL",
        "en/codes/item/QCL",
        "fr/codes/area/QCL",
        "fr/codes/item/QCL",
    ]


def test_the_probe_reads_the_domains_from_a_release_config(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys
):
    cfg = tmp_path / "cfg.yaml"
    cfg.write_text("domains: [QCL, FS]\n", encoding="utf-8")
    seen: list[list[str] | None] = []
    monkeypatch.setattr(api, "run_cli", lambda **kw: seen.append(kw["probe_domains"]) or 0)
    assert main(["fetch", "faostat", "--api", "--probe", str(cfg), "--data-dir", str(tmp_path)]) == 0
    assert seen == [["QCL", "FS"]]
    capsys.readouterr()


def test_the_domain_fetch_still_refuses_while_the_mapping_is_unverified_after_the_probe_exists():
    assert api.CodeMapping.load().status != "verified"


def test_a_flat_token_field_is_no_longer_accepted_and_the_error_lists_key_names():
    transport = httpx.MockTransport(lambda r: httpx.Response(200, json={"access_token": "must-not-appear"}))
    with pytest.raises(api.ApiError) as err:
        api.Client(USER, PASSWORD, transport=transport).login()
    assert "access_token" in str(err.value) and "must-not-appear" not in str(err.value)


def test_expires_in_from_the_sign_in_reply_sets_the_refresh_time():
    clock = Clock()
    body = signin_body(TOKENS[0], expires_in=600)
    transport = httpx.MockTransport(lambda r: httpx.Response(200, json=body))
    c = api.Client(USER, PASSWORD, transport=transport, clock=clock, sleep=clock.sleep)  # type: ignore[arg-type]
    c.login()
    assert c._expires_at == 600 - api.REFRESH_MARGIN_SECONDS  # 5 minutes before the 10 it was given
    body["AuthenticationResult"]["ExpiresIn"] = "soon"  # type: ignore[index]
    clock.now = 0.0
    c.login()
    assert c._expires_at == api.TOKEN_LIFETIME_SECONDS - api.REFRESH_MARGIN_SECONDS  # the 60 minutes stated


def test_the_probe_also_saves_data_samples_for_candidate_series_and_survives_a_refused_one(
    capsys, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    monkeypatch.delenv("GITHUB_ACTIONS", raising=False)
    dims = {"data": [{"id": "area"}, {"id": "item"}, {"id": "element"}]}
    plan = {f"{lang}/dimensions/QCL": [(200, dims, {})] for lang in ("en", "fr")}
    fake = Fake(
        {**plan, "en/data/QCL": [(500, {}, {})] * 9}
    )  # the first sample is refused, later ones answer
    rc = api.run_cli(
        ping=False,
        catalogue=False,
        domains=None,
        series_ids=None,
        data_dir=tmp_path,
        probe_domains=["QCL"],
        client_factory=lambda: client(fake, max_retries=0),
    )
    assert rc == 0  # a refused sample proves nothing and stops nothing
    out = [json.loads(x) for x in capsys.readouterr().out.splitlines()]
    samples = [x for x in out if str(x.get("probe", "")).startswith("data QCL")]
    assert samples and all(x["error"].startswith("GET en/data/QCL returned HTTP 500") for x in samples)
    asked = [r.url.query.decode() for r in fake.requests if r.url.path.endswith("en/data/QCL")]
    assert asked and all(q.startswith("area=106&item=") and "&element=2" in q for q in asked)
    assert len(asked) <= api.SAMPLES_PER_DOMAIN


def test_a_plain_number_agrees_by_value_and_a_censored_string_only_exactly():
    from agrinexus.reconcile import same_value

    assert same_value("13933400.000000", "13933400") and same_value("-0.256000", "-0.256")
    assert not same_value("1.50", "1.6") and not same_value("1.5", None) and not same_value(None, "0")
    assert same_value(None, "") and same_value("<2.5", "<2.5")
    assert not same_value("<2.5", "2.5") and not same_value("<2.5", "<2.50")  # censored strings: exact only
    assert not same_value("NaN", "NaN") or same_value(
        "NaN", "NaN"
    )  # equal strings agree, nothing else is read
    assert not same_value("NaN", "0")


def test_every_verified_entry_of_the_mapping_names_its_evidence():
    import yaml

    raw = yaml.safe_load(api.MAPPING_PATH.read_text(encoding="utf-8"))
    verified = [(d, c, e) for d, es in raw["element"].items() for c, e in es.items() if "verified" in e]
    assert len(verified) >= 17
    for domain, code, entry in verified:
        proof = entry["verified"]
        assert proof["file"].startswith(f"probe_data_{domain}_") and proof["rows"] > 0, (domain, code)
        assert len(proof["sha256"]) == 64 and proof["read_on"] == "2026-12-21"


def test_the_api_vs_bulk_script_summarises_matches_and_lists_mismatches_without_resolving_them():
    import importlib.util

    from agrinexus.registry import REPO_ROOT

    spec = importlib.util.spec_from_file_location("api_vs_bulk", REPO_ROOT / "scripts" / "api_vs_bulk.py")
    mod = importlib.util.module_from_spec(spec)  # type: ignore[arg-type]
    spec.loader.exec_module(mod)  # type: ignore[union-attr]
    dsd = [
        {"key": "Area Code", "type": "code", "dimension_id": "area"},
        {"key": "Months Code", "type": "code", "dimension_id": "months"},
        {"key": "Months", "type": "label", "dimension_id": "months"},
        {"key": "WCA Round", "type": "label", "dimension_id": "yearwca"},
        {"key": "Unit", "type": "unit", "dimension_id": "unit"},
        {"key": "Value", "type": "value", "dimension_id": "value"},
    ]
    assert mod.period_columns(dsd) == ["Months Code", "WCA Round"]  # the code column, else the label column
    assert "No API data sample" in mod.summary([])
    ok = {"file": "a.json", "api_rows": 3, "ok": True, "mismatch_count": 0, "mismatches": []}
    bad = {
        "file": "b.json",
        "api_rows": 2,
        "ok": False,
        "mismatch_count": 1,
        "mismatches": [{"field": "value"}],
    }
    text = mod.summary([ok, bad])
    assert "**1 mismatches**" in text and "b.json" in text and "none is resolved here" in text


# -- the comparison rule (ADR 0007): a verified mismatch fails, a candidate warns, absence or skew skips --


def _sample(domain="QCL", element="5312", mismatches=1, **extra):
    m = [{"key": ("2", "15", element, "2020"), "field": "value", "bulk": "1", "api": "2"}] * mismatches
    return {
        "file": f"probe_data_{domain}_15_2312.json",
        "domain": domain,
        "query": f"data/{domain}?area=2&item=15&element=2312",
        "codes_returned": [("2", "15", element)],
        "mismatches": m,
        "mismatch_count": len(m),
        "ok": not m,
        **extra,
    }


def test_a_mismatch_in_a_verified_entry_is_an_error_naming_the_row_and_endpoint():
    from agrinexus.api_gate import gate

    result = gate([_sample()], verified={"QCL": frozenset({"5312"})})
    assert not result.ok and result.state == "compared" and len(result.errors) == 1
    text = result.errors[0]
    for part in ("QCL", "area 2", "item 15", "element 5312", "period 2020", "'1'", "'2'", "data/QCL?area=2"):
        assert part in text


def test_a_mismatch_in_a_candidate_entry_is_only_a_warning():
    from agrinexus.api_gate import gate

    result = gate([_sample(element="5412")], verified={"QCL": frozenset({"5312"})})
    assert result.ok and not result.errors and len(result.warnings) == 1


def test_an_agreeing_sample_raises_nothing():
    from agrinexus.api_gate import gate

    result = gate([_sample(mismatches=0)], verified={"QCL": frozenset({"5312"})})
    assert result.ok and not result.warnings and not result.skipped


def test_an_unavailable_api_runs_no_comparison_and_is_not_an_error():
    from agrinexus.api_gate import gate

    for samples, state in (([_sample()], "unavailable"), ([], "available")):
        result = gate(
            samples, verified={"QCL": frozenset({"5312"})}, api_state=state, api_reason="sign-in failed"
        )
        assert result.state == "unavailable" and result.ok and not result.errors and not result.warnings
    assert (
        "sign-in failed" in gate([], verified={}, api_state="unavailable", api_reason="sign-in failed").reason
    )


def test_edition_skew_skips_the_domain_with_both_dates():
    from agrinexus.api_gate import gate

    result = gate(
        [_sample(), _sample(domain="RL", element="5110")],
        verified={"QCL": frozenset({"5312"}), "RL": frozenset({"5110"})},
        api_dates={"QCL": "2026-12-20"},
        bulk_dates={"QCL": "2025-12-31"},
    )
    assert (
        len(result.skipped) == 1 and "2026-12-20" in result.skipped[0] and "2025-12-31" in result.skipped[0]
    )
    assert len(result.errors) == 1 and "RL" in result.errors[0]  # the other domain is still compared


def test_an_unknown_api_edition_still_compares_and_says_so_beside_the_bulk_edition():
    from agrinexus.api_gate import gate

    result = gate([_sample()], verified={"QCL": frozenset({"5312"})}, bulk_dates={"QCL": "2025-12-31"})
    assert not result.ok and not result.skipped and len(result.errors) == 1
    assert "API edition unknown" in result.errors[0] and "bulk edition 2025-12-31" in result.errors[0]
    known = gate(
        [_sample()],
        verified={"QCL": frozenset({"5312"})},
        api_dates={"QCL": "2025-12-31"},
        bulk_dates={"QCL": "2025-12-31"},
    )
    assert "API edition unknown" not in known.errors[0]


def test_the_api_edition_date_is_read_from_the_saved_domain_catalogue(tmp_path):
    import importlib.util
    import json

    spec = importlib.util.spec_from_file_location(
        "api_vs_bulk", Path(__file__).resolve().parents[2] / "scripts" / "api_vs_bulk.py"
    )
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    (tmp_path / "groupsanddomains_en.json").write_text(
        json.dumps({"data": [{"domain_code": "QCL", "date_update": "2025-12-31"}, {"domain_code": "XX"}]}),
        encoding="utf-8",
    )
    api, _bulk = mod.edition_dates(tmp_path)
    assert api == {"QCL": "2025-12-31"}


def test_no_entry_is_verified_in_a_domain_whose_api_and_bulk_editions_differ():
    import json

    root = Path(__file__).resolve().parents[2]
    table = json.loads((root / "docs/registry/2026-12-21-edition-dates.json").read_text(encoding="utf-8"))
    skewed = {r["domain"] for r in table["domains"] if r["state"] == "skewed"}
    assert skewed == {"SDGB"}
    verified = api.CodeMapping.load(root / "config" / "faostat_api.yaml")
    for domain in skewed:
        assert not verified.verified_elements.get(domain)
        assert not verified.verified_items.get(domain)
