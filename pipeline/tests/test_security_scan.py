"""Secret and private-data scan (R-SEC-03, R-PACK-02, T-SEC-01; scripts/security_scan.py).

Every planted value is assembled from parts, so that this file does not trip the scan it tests.
"""

from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import pytest

SCRIPTS = Path(__file__).resolve().parents[2] / "scripts"


def _load(name: str):
    spec = importlib.util.spec_from_file_location(name, SCRIPTS / f"{name}.py")
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


secret_scan = _load("secret_scan")
scan = _load("security_scan")

A = "a" * 36
SECRETS = {
    "AWS access key": "AKIA" + "ABCDEFGHIJKLMNOP",
    "GitHub token": "gh" + "p_" + A,
    "GitHub fine-grained token": "github" + "_pat_" + A,
    "Private key": "-----BEGIN RSA " + "PRIVATE KEY-----",
    "Private key block": "-----BEGIN ENCRYPTED " + "PRIVATE KEY-----",
    "Slack token": "xox" + "b-" + "1234567890-abcdef",
    "Google API key": "AI" + "za" + "B" * 35,
    "Stripe live key": "sk_" + "live_" + A,
    "npm token": "npm" + "_" + A,
    "npm registry auth": "//registry.npmjs.org/:_auth" + "Token=" + A,
    "Bearer token": "Authorization: Bear" + "er " + A,
    "JSON web token": "eyJ" + "hbGciOiJSUzI1NiJ9" + ".eyJ" + "zdWIiOiJmYWtlIn0" + ".c2lnbmF0dXJlLWZha2U",
    "FAOSTAT API credential": "FAOSTAT_PASS" + "WORD=" + "fake-password-123",
    "Password in a URL": "https://someone:" + "hunter2hunter2" + "@host.example/x",
    "Quoted credential": "client_sec" + "ret = '" + A + "'",
}
PRIVATE = {
    "Windows home path": "C:" + "\\Users\\" + "jdoe\\releases",
    "Unix home path": "/ho" + "me/jdoe/data",
    "Git Bash home path": "/c/Us" + "ers/jdoe/data",
    "Email address": "jdoe" + "@" + "mail-provider.org",
}


def rules():
    return [*scan.SECRET_RULES, *scan.PRIVATE_RULES]


def found(path: str, text: str, **kwargs):
    return list(scan.scan_file(path, text.encode("utf-8"), rules(), **kwargs))


@pytest.mark.parametrize(("rule", "value"), [*SECRETS.items(), *PRIVATE.items()])
def test_each_rule_finds_its_value(rule: str, value: str):
    assert rule in {f.rule for f in found("src/x.ts", f"first line\n{value}\n")}


def test_escaped_windows_paths_in_json_are_found():
    value = json.dumps({"dir": "C:" + "\\Users\\" + "jdoe"})
    assert [f.rule for f in found("docs/x.json", value)] == ["Windows home path"]


@pytest.mark.parametrize(
    "text",
    [
        "see /opt/pw-browsers/chromium and https://example.com/home/page",
        "npm i @types/node@24.1.0 maplibre-gl@6.0.0",
        "token: ${{ secrets.TOKEN }}",
        "password=" + "x&q=1",
    ],
)
def test_ordinary_text_is_not_flagged(text: str):
    assert found("README.md", text) == []


@pytest.mark.parametrize("name", [".env", "app/.env.local", "keys/server.pem", "id_ed25519"])
def test_credential_files_are_refused_by_name(name: str):
    assert [f.rule for f in found(name, "")] == ["Credential or key file"]
    assert found(".env.example", "") == []


@pytest.mark.parametrize(
    ("path", "text"),
    [
        ("fixtures/x.csv", "area,latitude,longitude,value\n1,2,3,4\n"),
        ("fixtures/x.csv", '"household_id","value"\n1,2\n'),
        ("fixtures/x.json", json.dumps({"rows": [{"psu": 1, "value": 2}]})),
    ],
)
def test_microdata_columns_in_fixtures_are_refused(path: str, text: str):
    assert {f.rule for f in found(path, text)} == {"Microdata or coordinate column in a fixture"}
    assert found(path.replace("fixtures/", "config/"), text) == []


def test_a_fixture_that_cannot_be_read_is_refused():
    findings = list(scan.scan_file("fixtures/x.parquet", b"PAR1\0\0", rules()))
    assert [f.rule for f in findings] == ["Fixture that cannot be read"]


def test_host_fields_may_describe_hardware_only():
    hardware = json.dumps({"host": {"platform": "linux", "cpu": "x", "cores": 4}})
    assert found("docs/perf/x.json", hardware) == []
    named = json.dumps({"host": {"platform": "linux", "hostname": "build-box-7"}})
    assert [f.rule for f in found("docs/perf/x.json", named)] == ["Name in a host field"]
    assert [f.rule for f in found("docs/perf/x.json", json.dumps({"host": "build-box-7"}))] == [
        "Name in a host field"
    ]


def test_local_names_are_found_outside_published_credit_lines(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("USERNAME", "Zebulon")
    local = scan.local_name_rules()
    text = "Copyright Ada Zebulon\ncache of ZEBULON here\nZebulonite\n"
    hits = list(scan.match_text("x.md", text, local, published=["Ada Zebulon"]))
    assert [(f.line, f.value) for f in hits if f.value.lower() == "zebulon"] == [(2, "ZEBULON")]


def test_allowlist_excuses_one_value_in_named_files_and_needs_a_reason():
    value = PRIVATE["Email address"]
    finding = scan.Finding("tests/a.py", 1, "Email address", value)
    entry = {"path": "tests/*.py", "rule": "Email address", "sha256": finding.digest, "reason": "made up"}
    allow = scan.Allowlist({"findings": [entry]})
    assert allow.excuses(finding)
    assert not allow.excuses(scan.Finding("src/a.py", 1, "Email address", value))
    assert not allow.excuses(scan.Finding("tests/a.py", 1, "Email address", "x" + value))
    with pytest.raises(ValueError, match="reason"):
        scan.Allowlist({"findings": [{**entry, "reason": " "}]})


def test_the_committed_allowlist_names_files_and_exact_values():
    document = json.loads(scan.ALLOWLIST.read_text(encoding="utf-8"))
    for entry in document["findings"]:
        assert entry["path"].split("/")[0] not in {"*", "**"}, entry
        assert len(entry["sha256"]) == 64 and entry["reason"].strip(), entry


def repository(root: Path, files: dict[str, str]) -> None:
    subprocess.run(["git", "init", "-q"], cwd=root, check=True)  # noqa: S607
    for name, text in files.items():
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
    subprocess.run(["git", "add", "-A"], cwd=root, check=True)  # noqa: S607


def commit(root: Path, message: str) -> None:
    identity = ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false"]
    subprocess.run(["git", *identity, "commit", "-qm", message], cwd=root, check=True)  # noqa: S603,S607


def test_repository_and_built_site_scan_reports_locations_without_values(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
):
    secret = SECRETS["GitHub token"]
    repository(tmp_path, {"src/a.ts": f"const t = 1;\n// {secret}\n"})
    (tmp_path / "site").mkdir()
    (tmp_path / "site" / "index.html").write_text(PRIVATE["Unix home path"], encoding="utf-8")
    status = scan.main(["--dist", str(tmp_path / "site"), "--allowlist", str(tmp_path / "none")], tmp_path)
    out = capsys.readouterr().out
    assert status == 1
    assert "src/a.ts:2: possible GitHub token" in out
    assert "dist/index.html:1: possible Unix home path" in out
    assert secret not in out and "jdoe" not in out


def test_history_scan_counts_removed_secrets_without_printing_them(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
):
    secret = SECRETS["AWS access key"]
    repository(tmp_path, {"a.txt": secret})
    commit(tmp_path, "add")
    (tmp_path / "a.txt").write_text("gone", encoding="utf-8")
    subprocess.run(["git", "add", "-A"], cwd=tmp_path, check=True)  # noqa: S607
    commit(tmp_path, "remove")
    none = str(tmp_path / "none")
    assert scan.main(["--allowlist", none], tmp_path) == 0
    capsys.readouterr()
    assert scan.main(["--history", "--allowlist", none], tmp_path) == 1
    out = capsys.readouterr().out
    assert "AWS access key: 1 added lines, 1 distinct values, 1 files" in out
    assert secret not in out and "a.txt" not in out


def test_the_ported_scanner_reports_a_planted_token(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
):
    secret = SECRETS["GitHub token"]
    repository(tmp_path, {"with space.txt": secret})
    monkeypatch.chdir(tmp_path)
    assert secret_scan.main() == 1
    out = capsys.readouterr().out
    assert "with space.txt:1: possible GitHub token" in out
    assert secret not in out


FAKE_TOKEN = "eyJ" + "fakeheader0123" + ".eyJ" + "fakepayload0123" + ".fakesignature0123"


@pytest.mark.parametrize(
    "text",
    [
        "FAOSTAT_USER" + "NAME: ${{ secrets.FAOSTAT_USERNAME }}",
        "FAOSTAT_PASS" + "WORD=$FAOSTAT_PASSWORD",
        "export FAOSTAT_PASS" + "WORD=<your password>",
        "FAOSTAT_USER" + "NAME=",
        "`FAOSTAT_USER" + "NAME` and `FAOSTAT_PASSWORD` are secrets",
        "Authorization: Bear" + "er <YOUR_ACCESS_TOKEN>",
    ],
)
def test_references_and_placeholders_are_not_credentials(text: str):
    assert found("docs/X.md", text) == []


@pytest.mark.parametrize(
    "text",
    [
        "FAOSTAT_USER" + "NAME=" + "dev.person" + "@" + "example.org",
        "FAOSTAT_PASS" + 'WORD: "' + "fake-pass-1" + '"',
        "token = " + FAKE_TOKEN,
        "Authorization: Bear" + "er " + FAKE_TOKEN,
    ],
)
def test_a_fake_credential_or_token_is_found_in_tracked_files_logs_and_dist(text: str):
    for path in ("pipeline/src/x.py", "run.log", "dist/assets/app.js"):
        assert {f.rule for f in found(path, text)} & {
            "FAOSTAT API credential",
            "JSON web token",
            "Bearer token",
        }
