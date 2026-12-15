"""CI workflow guards (BUILD_BRIEF 10.1, R-SEC-03).

GitHub runs the workflow; this checks what must stay true of it in every change: actions pinned by
full commit SHA, a read-only token, no secrets and no pull_request_target, checkouts that keep no
credentials, toolchain versions that match the repository's pins, and every check that CLAUDE.md
lists under "Commands" actually run.
"""

from __future__ import annotations

import re
import tomllib
from pathlib import Path

import pytest
import yaml

REPO = Path(__file__).resolve().parents[2]
WORKFLOWS = sorted((REPO / ".github" / "workflows").glob("*.yml"))
CI = REPO / ".github" / "workflows" / "ci.yml"

USES = re.compile(r"^\s*-?\s*uses:\s*(\S+)(.*)$", re.MULTILINE)
PINNED = re.compile(r"^[\w.-]+/[\w.-]+(/[\w./-]+)?@[0-9a-f]{40}$")


def load(path: Path) -> dict:
    doc = yaml.safe_load(path.read_text(encoding="utf-8"))
    # YAML 1.1 reads the key `on` as True.
    if True in doc:
        doc["on"] = doc.pop(True)
    return doc


def steps(doc: dict) -> list[dict]:
    return [s for job in doc["jobs"].values() for s in job.get("steps", [])]


def run_lines(doc: dict) -> list[str]:
    return [line.strip() for s in steps(doc) for line in str(s.get("run", "")).splitlines() if line.strip()]


def test_there_is_a_ci_workflow():
    assert CI in WORKFLOWS


@pytest.mark.parametrize("path", WORKFLOWS, ids=lambda p: p.name)
def test_actions_are_pinned_by_full_sha_with_a_version_comment(path: Path):
    text = path.read_text(encoding="utf-8")
    found = USES.findall(text)
    assert found
    for ref, rest in found:
        assert PINNED.match(ref), f"{path.name}: {ref} is not pinned to a 40-character commit SHA"
        assert re.match(r"\s*#\s*v\d+(\.\d+){2}\s*$", rest), f"{path.name}: {ref} lacks a '# vX.Y.Z' comment"


@pytest.mark.parametrize("path", WORKFLOWS, ids=lambda p: p.name)
def test_token_is_read_only_and_no_secrets_are_used(path: Path):
    doc = load(path)
    text = path.read_text(encoding="utf-8")
    assert doc.get("permissions") == {"contents": "read"}
    for name, job in doc["jobs"].items():
        perms = job.get("permissions", {})
        assert all(v in ("read", "none") for v in perms.values()), f"{name} widens the token"
    assert "secrets." not in text
    assert "pull_request_target" not in text
    assert "workflow_run" not in text


@pytest.mark.parametrize("path", WORKFLOWS, ids=lambda p: p.name)
def test_checkouts_keep_no_credentials(path: Path):
    for step in steps(load(path)):
        if str(step.get("uses", "")).startswith("actions/checkout@"):
            assert step.get("with", {}).get("persist-credentials") is False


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
