"""CI workflow guards (BUILD_BRIEF 10.1, R-SEC-03).

GitHub runs the workflow; this checks what must stay true of every workflow and local action, present
and future: actions pinned by full commit SHA; `permissions` set at the top, read-only; a write scope
only for a job named in WRITE_SCOPES, never in a workflow a pull request can start; no secrets and no
pull_request_target or workflow_run; checkouts that keep no credentials. For ci.yml also: toolchain
versions that match the repository's pins, and every check that CLAUDE.md lists under "Commands".
"""

from __future__ import annotations

import re
import tomllib
from pathlib import Path

import pytest
import yaml

REPO = Path(__file__).resolve().parents[2]
WORKFLOWS = sorted(p for p in (REPO / ".github" / "workflows").rglob("*") if p.suffix in {".yml", ".yaml"})
ACTIONS = sorted((REPO / ".github" / "actions").rglob("action.y*ml"))
CI = REPO / ".github" / "workflows" / "ci.yml"

USES = re.compile(r"^\s*-?\s*uses:\s*(\S+)(.*)$", re.MULTILINE)
PINNED = re.compile(r"^[\w.-]+/[\w.-]+(/[\w./-]+)?@[0-9a-f]{40}$")
VERSION_COMMENT = re.compile(r"\s*#\s*v\d+(\.\d+){2}\s*$")
SECRETS = re.compile(r"\bsecrets\s*(?:\.|\[|:\s*inherit)|\(\s*secrets\s*\)")

# Job-level write scopes, as (workflow file, job, scope), each with its reason in a comment. None today:
# a deployment workflow (M6-06) adds its own here when the owner approves it.
WRITE_SCOPES: set[tuple[str, str, str]] = set()


def parse(text: str) -> dict:
    doc = yaml.safe_load(text)
    # YAML 1.1 reads the key `on` as True.
    if True in doc:
        doc["on"] = doc.pop(True)
    return doc


def load(path: Path) -> dict:
    return parse(path.read_text(encoding="utf-8"))


def steps(doc: dict) -> list[dict]:
    return [s for job in doc["jobs"].values() for s in job.get("steps", [])]


def run_lines(doc: dict) -> list[str]:
    return [line.strip() for s in steps(doc) for line in str(s.get("run", "")).splitlines() if line.strip()]


def pin_problems(text: str) -> list[str]:
    found = []
    for ref, rest in USES.findall(text):
        if ref.startswith("./"):
            continue  # an action or workflow of this repository, checked on its own
        if not PINNED.match(ref):
            found.append(f"{ref} is not pinned to a 40-character commit SHA")
        elif not VERSION_COMMENT.match(rest):
            found.append(f"{ref} lacks a '# vX.Y.Z' comment")
    return found


def step_problems(all_steps: list[dict]) -> list[str]:
    found = []
    for step in all_steps:
        keeps = (step.get("with") or {}).get("persist-credentials")
        checkout = str(step.get("uses", "")).startswith("actions/checkout@")
        if (checkout and keeps is not False) or keeps not in (None, False):
            found.append("a checkout keeps its credentials (persist-credentials must be false)")
    return found


def workflow_problems(name: str, text: str) -> list[str]:
    doc = parse(text)
    on = doc.get("on")
    triggers = {on} if isinstance(on, str) else set(on or [])
    found = pin_problems(text) + step_problems(steps(doc))
    found += [f"the {t} trigger is not allowed" for t in triggers & {"pull_request_target", "workflow_run"}]
    if SECRETS.search(text):
        found.append("secrets are used")
    top = doc.get("permissions")
    if not isinstance(top, dict) or any(v not in ("read", "none") for v in top.values()):
        found.append("top-level permissions must be set and read-only")
    for job_name, job in doc["jobs"].items():
        perms = job.get("permissions", {})
        if not isinstance(perms, dict):
            found.append(f"{job_name}: permissions must list each scope, not '{perms}'")
            continue
        for scope, level in perms.items():
            if level in ("read", "none"):
                continue
            if (name, job_name, scope) not in WRITE_SCOPES:
                found.append(f"{job_name}: {scope}: {level} is not in WRITE_SCOPES")
            if any(t.startswith("pull_request") for t in triggers):
                found.append(f"{job_name}: {scope}: {level} in a workflow that pull requests can start")
    return found


def test_there_is_a_ci_workflow():
    assert CI in WORKFLOWS


@pytest.mark.parametrize("path", WORKFLOWS, ids=lambda p: p.name)
def test_workflow_follows_the_security_rules(path: Path):
    text = path.read_text(encoding="utf-8")
    assert USES.findall(text)
    assert workflow_problems(path.name, text) == []


def test_local_actions_follow_the_security_rules():
    for path in ACTIONS:
        text = path.read_text(encoding="utf-8")
        assert pin_problems(text) == [], path
        assert step_problems(parse(text).get("runs", {}).get("steps", [])) == [], path
        assert not SECRETS.search(text), path


SHA = "0123456789012345678901234567890123456789"
GOOD = f"""
on: [push]
permissions:
  contents: read
jobs:
  a:
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@{SHA} # v1.0.0
        with:
          persist-credentials: false
"""


@pytest.mark.parametrize(
    ("old", "new", "problem"),
    [
        (f"@{SHA}", "@v7", "not pinned"),
        ("# v1.0.0", "", "lacks"),
        ("persist-credentials: false", "persist-credentials: true", "keeps its credentials"),
        ("persist-credentials: false", "fetch-depth: 0", "keeps its credentials"),
        ("permissions:\n  contents: read\n", "", "top-level permissions"),
        ("contents: read", "contents: write", "top-level permissions"),
        ("permissions:\n  contents: read\n", "permissions: write-all\n", "top-level permissions"),
        ("    steps:", "    permissions:\n      pages: write\n    steps:", "not in WRITE_SCOPES"),
        ("    steps:", "    permissions: write-all\n    steps:", "must list each scope"),
        ("on: [push]", "on: [pull_request_target]", "pull_request_target"),
        ("on: [push]", "on:\n  workflow_run:\n    workflows: [ci]", "workflow_run"),
        ("    steps:", "    env:\n      T: ${{ secrets.T }}\n    steps:", "secrets"),
        ("    steps:", "    env:\n      T: ${{ toJSON(secrets) }}\n    steps:", "secrets"),
        ("    steps:", "    secrets: inherit\n    steps:", "secrets"),
    ],
)
def test_the_rules_catch_each_breach(old: str, new: str, problem: str):
    assert workflow_problems("x.yml", GOOD) == []
    broken = GOOD.replace(old, new)
    assert broken != GOOD
    assert any(problem in p for p in workflow_problems("x.yml", broken))


def test_a_listed_write_scope_is_still_refused_where_pull_requests_start(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setitem(globals(), "WRITE_SCOPES", {("x.yml", "a", "pages")})
    write = GOOD.replace("    steps:", "    permissions:\n      pages: write\n    steps:")
    assert workflow_problems("x.yml", write) == []
    on_pr = write.replace("on: [push]", "on: [pull_request]")
    assert any("pull requests can start" in p for p in workflow_problems("x.yml", on_pr))


def test_ci_runs_on_pull_requests_and_main():
    on = load(CI)["on"]
    assert "pull_request" in on
    assert on["push"]["branches"] == ["main"]


def test_toolchains_match_the_repository_pins():
    doc = load(CI)
    nvmrc = (REPO / ".nvmrc").read_text(encoding="utf-8").strip()
    assert nvmrc == "24"
    pyproject = tomllib.loads((REPO / "pipeline" / "pyproject.toml").read_text(encoding="utf-8"))
    assert pyproject["project"]["requires-python"] == ">=3.12,<3.13"
    for step in steps(doc):
        uses = str(step.get("uses", ""))
        if uses.startswith("actions/setup-node@"):
            assert step["with"]["node-version-file"] == ".nvmrc"
        if uses.startswith("astral-sh/setup-uv@"):
            assert step["with"]["python-version"] == "3.12"
            assert step["with"]["version"] == "${{ env.UV_VERSION }}"
    assert re.fullmatch(r"\d+\.\d+\.\d+", doc["env"]["UV_VERSION"])


# Every check under "Commands" in CLAUDE.md, as CI runs it.
REQUIRED = [
    "npm ci",
    "npm audit --audit-level=moderate",
    "npm run typecheck",
    "npm run lint",
    "npm run schemas:check",
    "npm test",
    "npm run build",
    "npm run size",
    "npm run check:dist",
    "python3 scripts/security_scan.py --dist dist",
    "npm run e2e",
    "uv sync --locked --project pipeline",
    "uv run --project pipeline ruff check pipeline",
    "uv run --project pipeline ruff format --check pipeline",
    "uv run --project pipeline ruff check recipes/python",
    "uv run --project pipeline ruff format --check recipes/python",
    "npm run recipes:test",
    "uv run --project pipeline pytest pipeline",
    "uv run --project pipeline pip-audit --skip-editable",
    "uv run --project pipeline agrinexus series",
    'uv run --project pipeline agrinexus release --fixtures --out "$RUNNER_TEMP/releases"',
]


def test_ci_runs_every_listed_check():
    lines = run_lines(load(CI))
    missing = [c for c in REQUIRED if c not in lines]
    assert missing == []


def test_claude_md_lists_the_checks_ci_runs():
    commands = (REPO / "CLAUDE.md").read_text(encoding="utf-8")
    for script in (
        "typecheck",
        "lint",
        "schemas:check",
        "e2e",
        "size",
        "check:dist",
        "build",
        "perf",
        "recipes:test",
    ):
        assert f"npm run {script}" in commands
    assert "ruff check pipeline" in commands and "pip-audit" in commands
    assert "ruff check recipes/python" in commands
    assert ".github/workflows/ci.yml" in commands
    assert "agrinexus series" in commands
    assert "scripts/security_scan.py --dist dist" in commands


def test_the_scan_runs_after_the_build_it_scans():
    lines = run_lines(load(CI))
    assert lines.index("python3 scripts/security_scan.py --dist dist") > lines.index("npm run build")


def test_e2e_job_uses_playwrights_own_chromium():
    e2e = load(CI)["jobs"]["e2e"]
    assert e2e["env"]["PW_USE_BUNDLED"] == "1"
    lines = [line.strip() for s in e2e["steps"] for line in str(s.get("run", "")).splitlines()]
    assert "npx playwright install --with-deps chromium" in lines
    assert lines.index("npx playwright install --with-deps chromium") < lines.index("npm run e2e")
    # The profiler runs after e2e, which builds dist/ and the fixture release it reads.
    perf = next(
        i for i, line in enumerate(lines) if line.startswith("npm run perf -- --release fixture-0001")
    )
    assert perf > lines.index("npm run e2e")


def test_dependabot_keeps_actions_and_dependencies_current():
    doc = yaml.safe_load((REPO / ".github" / "dependabot.yml").read_text(encoding="utf-8"))
    ecosystems = {(u["package-ecosystem"], u["directory"]) for u in doc["updates"]}
    assert ecosystems == {("github-actions", "/"), ("npm", "/"), ("uv", "/pipeline")}
