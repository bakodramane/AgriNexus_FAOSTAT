"""CI workflow guards (BUILD_BRIEF 10.1, R-SEC-03).

GitHub runs the workflow; this checks what must stay true of every workflow and local action, present
and future: actions pinned by full commit SHA; `permissions` set at the top, read-only; a write scope
only for a job named in WRITE_SCOPES, never in a workflow a pull request can start; no secrets and no
pull_request_target or workflow_run; checkouts that keep no credentials; no input written into a script.
For ci.yml also: toolchain versions that match the repository's pins, and every check that CLAUDE.md lists
under "Commands". For data-release.yml (M6-06): manual start only, one write job that creates a draft and
runs no repository code, and no release ever edited, deleted, published, or marked latest.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import tomllib
from pathlib import Path

import pytest
import yaml

REPO = Path(__file__).resolve().parents[2]
WORKFLOWS = sorted(p for p in (REPO / ".github" / "workflows").rglob("*") if p.suffix in {".yml", ".yaml"})
ACTIONS = sorted((REPO / ".github" / "actions").rglob("action.y*ml"))
CI = REPO / ".github" / "workflows" / "ci.yml"
DATA_RELEASE = REPO / ".github" / "workflows" / "data-release.yml"
DEPLOY = REPO / ".github" / "workflows" / "deploy.yml"

USES = re.compile(r"^\s*-?\s*uses:\s*(\S+)(.*)$", re.MULTILINE)
PINNED = re.compile(r"^[\w.-]+/[\w.-]+(/[\w./-]+)?@[0-9a-f]{40}$")
VERSION_COMMENT = re.compile(r"\s*#\s*v\d+(\.\d+){2}\s*$")
FAOSTAT_SECRET_REFS = ("secrets.FAOSTAT_USERNAME", "secrets.FAOSTAT_PASSWORD")
SECRETS = re.compile(r"\bsecrets\s*(?:\.|\[|:\s*inherit)|\(\s*secrets\s*\)")

# Job-level write scopes, as (workflow file, job, scope), each with its reason in a comment.
WRITE_SCOPES: set[tuple[str, str, str]] = {
    # M6-06: creating a draft GitHub Release with its assets needs contents: write (ADR 0002). The job is
    # started by hand, skipped in a dry run, checks out nothing, and runs no repository code.
    ("data-release.yml", "draft", "contents"),
    # M6-09: the Pages action publishes the artefact the build job made. `pages: write` is what it needs to
    # create the deployment; `id-token: write` lets it prove, with GitHub's OIDC token, that the deployment
    # comes from this workflow. The job is started by hand, skipped in a dry run, runs only on main, waits
    # for the owner's approval of the `github-pages` environment, checks out nothing, and runs no repository
    # code.
    ("deploy.yml", "deploy", "pages"),
    ("deploy.yml", "deploy", "id-token"),
}
INPUT_IN_SCRIPT = re.compile(r"\$\{\{[^}]*\b(inputs|github\.event)\b")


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
    # The two FAOSTAT API secrets are read in one step of data-release.yml, held by their own tests.
    allowed = FAOSTAT_SECRET_REFS if name == "data-release.yml" else ()
    scrubbed = text
    for ref in allowed:
        scrubbed = scrubbed.replace(ref, "")
    if SECRETS.search(scrubbed):
        found.append("secrets are used")
    if any(INPUT_IN_SCRIPT.search(str(step.get("run", ""))) for step in steps(doc)):
        found.append("an input is written into a script (pass it through env)")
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
        ("    steps:", "    steps:\n      - run: echo ${{ inputs.name }}", "written into a script"),
        (
            "    steps:",
            "    steps:\n      - run: echo ${{ github.event.issue.title }}",
            "written into a script",
        ),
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
    "npm run e2e:live:preview",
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
        "e2e:live:preview",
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


def test_ci_runs_the_live_smoke_spec_against_a_local_preview_of_the_fixture_build():
    """D-156: the spec that `npm run e2e` skips runs in CI, after e2e has built the fixture release, on localhost only."""
    e2e = load(CI)["jobs"]["e2e"]
    steps = e2e["steps"]
    lines = [line.strip() for s in steps for line in str(s.get("run", "")).splitlines()]
    assert lines.index("npm run e2e:live:preview") > lines.index("npm run e2e")
    step = next(s for s in steps if s.get("run") == "npm run e2e:live:preview")
    assert "env" not in step  # no secret, and no AGRINEXUS_EXPECT_RELEASE: the fixture build is not a real release
    assert "AGRINEXUS_EXPECT_RELEASE" not in str(e2e.get("env", {}))
    assert "secrets." not in (REPO / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
    script = (REPO / "scripts" / "live-smoke-preview.mjs").read_text(encoding="utf-8")
    assert "127.0.0.1" in script and "AGRINEXUS_BASE" in script
    assert "delete env.AGRINEXUS_EXPECT_RELEASE" in script
    assert "node_modules/.cache" in script
    # The package script is the one the workflow and CLAUDE.md name.
    pkg = json.loads((REPO / "package.json").read_text(encoding="utf-8"))
    assert pkg["scripts"]["e2e:live:preview"] == "node scripts/live-smoke-preview.mjs"


def test_the_deploy_smoke_stays_strict():
    """D-156: only CI runs the spec without an expected release; the deploy workflow names the release it just built."""
    text = DEPLOY.read_text(encoding="utf-8")
    assert 'export AGRINEXUS_EXPECT_RELEASE="${RELEASE_TAG#data-}"' in text
    assert "e2e:live:preview" not in text


def test_dependabot_keeps_actions_and_dependencies_current():
    doc = yaml.safe_load((REPO / ".github" / "dependabot.yml").read_text(encoding="utf-8"))
    ecosystems = {(u["package-ecosystem"], u["directory"]) for u in doc["updates"]}
    assert ecosystems == {("github-actions", "/"), ("npm", "/"), ("uv", "/pipeline")}


# -- data-release.yml (M6-06) ------------------------------------------------------------------------


def draft_script() -> str:
    return load(DATA_RELEASE)["jobs"]["draft"]["steps"][-1]["run"]


def test_data_release_is_started_by_hand_only_and_dry_by_default():
    doc = load(DATA_RELEASE)
    assert list(doc["on"]) == ["workflow_dispatch"]
    inputs = doc["on"]["workflow_dispatch"]["inputs"]
    assert set(inputs) == {"release_id", "config", "dry_run", "probe_only"}
    assert inputs["probe_only"] == {**inputs["probe_only"], "type": "boolean", "default": False}
    assert inputs["dry_run"] == {**inputs["dry_run"], "type": "boolean", "default": True}
    assert doc["permissions"] == {"contents": "read"}
    assert [n for n, job in doc["jobs"].items() if "environment" in job] == ["fetch-api"]
    assert doc["concurrency"]["cancel-in-progress"] is False


def test_data_release_has_one_write_job_that_runs_no_repository_code():
    jobs = load(DATA_RELEASE)["jobs"]
    writers = [n for n, job in jobs.items() if any(v == "write" for v in job.get("permissions", {}).values())]
    assert writers == ["draft"]
    draft = jobs["draft"]
    assert draft["permissions"] == {"contents": "write"}
    assert draft["needs"] == "build"
    assert draft["if"] == "${{ !inputs.dry_run && !inputs.probe_only && github.ref == 'refs/heads/main' }}"
    used = [str(step["uses"]).split("@")[0] for step in draft["steps"] if "uses" in step]
    assert used == ["actions/download-artifact", "actions/download-artifact"]
    assert [step for step in draft["steps"] if "run" in step] == [draft["steps"][-1]]
    # No interpreter or repository script is started, in any command position.
    assert not re.search(r"(^|[;&|(])\s*(npm|npx|node|uv|python3?|bash|sh|source|\.)\s", draft_script(), re.M)
    assert "scripts/" not in draft_script()


def test_data_release_only_ever_creates_a_draft():
    lines = "\n".join(run_lines(load(DATA_RELEASE)))
    assert set(re.findall(r"gh release (\w+)", lines)) == {"create", "download"}
    # Every `gh api` call only reads: no method or field flag (quoted jq programs set aside).
    for command in re.sub(r"'[^']*'", "Q", lines).split("\n"):
        for part in re.split(r"[|;]|\$\(", command):
            if "gh api" in part:
                assert not re.search(r"\s(-X|-f|-F|--method|--field|--raw-field|--input)\b", part), command
    assert lines.count("gh release create") == 1
    assert "--draft" in draft_script() and "--latest=false" in draft_script()
    assert "--latest=true" not in lines and "--draft=false" not in lines


def test_data_release_keeps_no_package_from_a_dry_run():
    build = load(DATA_RELEASE)["jobs"]["build"]["steps"]
    uploads = [s for s in build if str(s.get("uses", "")).startswith("actions/upload-artifact@")]
    package = [s for s in uploads if str(s["with"]["path"]).endswith(".tar.zst")]
    assert len(package) == 1 and package[0]["if"] == "${{ !inputs.dry_run }}"
    assert package[0]["with"]["retention-days"] == 1
    for step in uploads:
        if step is not package[0]:
            assert not any(p.endswith(".tar.zst") for p in str(step["with"]["path"]).split())


def test_data_release_runs_every_step_of_the_script_and_matches_the_toolchain_pins():
    doc = load(DATA_RELEASE)
    lines = "\n".join(run_lines(doc))
    order = re.findall(r"--step (\w+)", lines)
    assert order == ["guard", "discover", "fetch", "verify", "build", "stage", "package"]
    assert lines.index("npm run build") < lines.index("--step stage")
    assert doc["env"]["UV_VERSION"] == load(CI)["env"]["UV_VERSION"]
    assert "scripts/data_release.py --dry-run" in (REPO / "CLAUDE.md").read_text(encoding="utf-8")


# The draft job's own script, run with a stand-in for `gh`: what it refuses, and what it would create.
FAKE_GH = """#!/usr/bin/env bash
echo "$*" >> "$GH_LOG"
case "$*" in
  *matching-refs*) printf '%s' "$FAKE_TAGS" ;;
  "api --paginate"*) if [ "$FAKE_RELEASES" = fail ]; then exit 1; fi; printf '%s' "$FAKE_RELEASES" ;;
esac
"""


@pytest.mark.skipif(os.name != "posix" or not shutil.which("sha256sum"), reason="needs bash and sha256sum")
@pytest.mark.parametrize(
    ("case", "releases", "tags", "tamper", "creates"),
    [
        ("free", "", "", False, True),
        ("a release exists", "123", "", False, False),
        ("a tag exists", "", "refs/tags/data-2026-12-x", False, False),
        ("the listing fails", "fail", "", False, False),
        ("the package was altered", "", "", True, False),
    ],
)
def test_the_draft_job_refuses(tmp_path, case, releases, tags, tamper, creates):
    fake = tmp_path / "bin" / "gh"
    fake.parent.mkdir()
    fake.write_text(FAKE_GH, encoding="utf-8")
    fake.chmod(0o755)
    (tmp_path / "release").mkdir()
    package = tmp_path / "release" / "data-2026-12-x.tar.zst"
    package.write_bytes(b"package")
    expected = hashlib.sha256(b"package").hexdigest()
    if tamper:
        package.write_bytes(b"another")
    env = {
        "PATH": f"{fake.parent}{os.pathsep}{os.environ['PATH']}",
        "GH_LOG": str(tmp_path / "gh.log"),
        "FAKE_RELEASES": releases,
        "FAKE_TAGS": tags,
        "RELEASE_ID": "2026-12-x",
        "EXPECTED_SHA256": expected,
        "GITHUB_REPOSITORY": "owner/repo",
        "GITHUB_SHA": "0" * 40,
    }
    done = subprocess.run(  # noqa: S603 - the workflow's own script
        [shutil.which("bash"), "-c", draft_script()], cwd=tmp_path, env=env, capture_output=True, check=False
    )
    log = (tmp_path / "gh.log").read_text(encoding="utf-8") if (tmp_path / "gh.log").exists() else ""
    assert ("release create" in log) is creates, case
    assert (done.returncode == 0) is creates, case
    assert "release delete" not in log and "release edit" not in log


# -- deploy.yml (M6-09) ------------------------------------------------------------------------------


def build_step(name: str) -> dict:
    return next(s for s in load(DEPLOY)["jobs"]["build"]["steps"] if s.get("name", "").startswith(name))


def test_deploy_is_started_by_hand_only_and_dry_by_default():
    doc = load(DEPLOY)
    assert list(doc["on"]) == ["workflow_dispatch"]
    inputs = doc["on"]["workflow_dispatch"]["inputs"]
    assert set(inputs) == {"release_tag", "expected_sha256", "dry_run"}
    assert inputs["dry_run"] == {**inputs["dry_run"], "type": "boolean", "default": True}
    assert inputs["release_tag"]["required"] and inputs["expected_sha256"]["required"]
    assert doc["permissions"] == {"contents": "read"}
    assert doc["concurrency"] == {"group": "deploy", "cancel-in-progress": False}


def test_deploy_has_one_write_job_that_runs_no_repository_code():
    jobs = load(DEPLOY)["jobs"]
    assert list(jobs) == ["build", "deploy", "smoke"]
    assert [name for name, job in jobs.items() if "permissions" in job] == ["deploy"]
    deploy = jobs["deploy"]
    assert deploy["permissions"] == {"pages": "write", "id-token": "write"}
    assert deploy["needs"] == "build"
    assert deploy["if"] == "${{ !inputs.dry_run && github.ref == 'refs/heads/main' }}"
    assert deploy["environment"]["name"] == "github-pages"
    assert [s["uses"].split("@")[0] for s in deploy["steps"]] == ["actions/deploy-pages"]
    assert not any("run" in s or "with" in s for s in deploy["steps"])
    assert not any("environment" in jobs[j] for j in ("build", "smoke"))


def test_deploy_uploads_one_site_and_only_when_it_will_deploy():
    steps_ = load(DEPLOY)["jobs"]["build"]["steps"]
    uploads = [s for s in steps_ if str(s.get("uses", "")).startswith("actions/upload-")]
    assert len(uploads) == 1
    assert uploads[0]["uses"].startswith("actions/upload-pages-artifact@")
    assert uploads[0]["if"] == "${{ !inputs.dry_run }}"
    assert uploads[0]["with"]["path"] == "dist"
    assert "include-hidden-files" not in uploads[0]["with"]


def test_deploy_smoke_runs_after_the_deployment_and_reads_only():
    smoke = load(DEPLOY)["jobs"]["smoke"]
    assert set(smoke["needs"]) == {"build", "deploy"}
    assert smoke["if"] == "${{ !inputs.dry_run && needs.deploy.result == 'success' }}"
    assert "permissions" not in smoke
    assert smoke["env"]["AGRINEXUS_LIVE_URL"] == "${{ needs.deploy.outputs.page_url }}"
    lines = "\n".join(str(s.get("run", "")) for s in smoke["steps"])
    assert "npm run e2e:live" in lines
    assert "gh workflow run deploy.yml" in lines  # a failure reports the rollback command


def test_deploy_checks_both_checksums_and_builds_with_the_script():
    run = str(build_step("Build and run")["run"])
    assert "scripts/deploy_build.py" in run
    assert '--sha256 "$EXPECTED_SHA256"' in run
    assert '--sha256-file "$RUNNER_TEMP/package/$RELEASE_TAG.tar.zst.sha256"' in run
    assert "--builds 2" in run
    assert "--summary" in run


def test_deploy_never_writes_a_release():
    lines = "\n".join(run_lines(load(DEPLOY)))
    assert set(re.findall(r"gh release (\w+)", lines)) == {"download"}
    for command in re.sub(r"'[^']*'", "Q", lines).split("\n"):
        for part in re.split(r"[|;]|\$\(", command):
            if "gh api" in part:
                assert not re.search(r"\s(-X|-f|-F|--method|--field|--raw-field|--input)\b", part), command
    assert not re.search(
        r"gh (release (create|edit|delete|upload)|workflow run|api -X)",
        lines.replace("gh workflow run deploy.yml --ref main", ""),
    )


def test_deploy_script_is_listed_and_matches_the_toolchain_pins():
    doc = load(DEPLOY)
    assert doc["env"]["UV_VERSION"] == load(CI)["env"]["UV_VERSION"]
    commands = (REPO / "CLAUDE.md").read_text(encoding="utf-8")
    assert "scripts/deploy_build.py" in commands and "npm run e2e:live" in commands
    assert "AGRINEXUS_LIVE_URL" in commands


GOOD_TAG = "data-2026-12-x"
GOOD_SHA = "a" * 64


def bash():
    found = shutil.which("bash")
    if os.name != "posix" or not found:
        pytest.skip("needs bash")
    return found


@pytest.mark.parametrize(
    ("tag", "sha", "dry", "ref", "ok"),
    [
        (GOOD_TAG, GOOD_SHA, "true", "refs/heads/feature", True),
        (GOOD_TAG, GOOD_SHA, "false", "refs/heads/main", True),
        (GOOD_TAG, GOOD_SHA, "false", "refs/heads/feature", False),
        ("2026-12-x", GOOD_SHA, "true", "refs/heads/main", False),
        ("data-2026-12-X", GOOD_SHA, "true", "refs/heads/main", False),
        ("data-2026-12-x; rm -rf", GOOD_SHA, "true", "refs/heads/main", False),
        (GOOD_TAG, "A" * 64, "true", "refs/heads/main", False),
        (GOOD_TAG, "a" * 63, "true", "refs/heads/main", False),
    ],
)
def test_the_deploy_input_check(tag, sha, dry, ref, ok):
    env = {
        "RELEASE_TAG": tag,
        "EXPECTED_SHA256": sha,
        "DRY_RUN": dry,
        "GITHUB_REF": ref,
        "PATH": os.environ["PATH"],
    }
    done = subprocess.run(  # noqa: S603 - the workflow's own script
        [bash(), "-c", build_step("Check the inputs")["run"]], env=env, capture_output=True, check=False
    )
    assert (done.returncode == 0) is ok


@pytest.mark.parametrize(
    ("listing", "ok"),
    [
        ("false false", True),
        ("true false", False),  # a draft is not approved
        ("false true", False),  # nor is a pre-release
        ("", False),  # no such release (or only a tag)
        ("false false\nfalse false", False),  # ambiguous
        ("fail", False),  # the listing itself fails
    ],
)
def test_the_deploy_job_refuses_anything_but_a_published_release(tmp_path, listing, ok):
    fake = tmp_path / "bin" / "gh"
    fake.parent.mkdir()
    fake.write_text(
        '#!/usr/bin/env bash\necho "$*" >> "$GH_LOG"\n'
        'if [ "$FAKE_LISTING" = fail ]; then exit 1; fi\nprintf \'%b\' "$FAKE_LISTING"\n',
        encoding="utf-8",
    )
    fake.chmod(0o755)
    env = {
        "PATH": f"{fake.parent}{os.pathsep}{os.environ['PATH']}",
        "GH_LOG": str(tmp_path / "gh.log"),
        "FAKE_LISTING": listing,
        "RELEASE_TAG": GOOD_TAG,
        "GITHUB_REPOSITORY": "owner/repo",
    }
    done = subprocess.run(  # noqa: S603 - the workflow's own script
        [bash(), "-c", build_step("Refuse anything but")["run"]], env=env, capture_output=True, check=False
    )
    assert (done.returncode == 0) is ok
    log = (tmp_path / "gh.log").read_text(encoding="utf-8")
    assert log.startswith("api --paginate repos/owner/repo/releases")
    assert "release create" not in log


# -- the FAOSTAT API credentials (docs/SECURITY.md, ADR 0007) ------------------------------------------------

API_FETCH_STEP = "Fetch through the FAOSTAT API"
SECRET_NAMES = ("FAOSTAT_USERNAME", "FAOSTAT_PASSWORD")
EXPECTED_STEP_ENV = {
    "FAOSTAT_USERNAME": "${{ secrets.FAOSTAT_USERNAME }}",
    "FAOSTAT_PASSWORD": "${{ secrets.FAOSTAT_PASSWORD }}",
    "AGRINEXUS_DATA_DIR": "${{ runner.temp }}/api-data",
}


def credential_problems(name: str, text: str) -> list[str]:
    """Where a workflow breaks the credential rules: names in one step only, one environment, one job each."""
    found: list[str] = []
    doc = parse(text)
    uncommented = "\n".join(line for line in text.splitlines() if not line.lstrip().startswith("#"))
    mentions = [n for n in SECRET_NAMES if n in uncommented]
    if mentions and name != "data-release.yml":
        found.append(f"{name} names {mentions}")
    if name == "data-release.yml":
        carriers = [
            (job_name, step.get("name"))
            for job_name, job in doc["jobs"].items()
            for step in job.get("steps", [])
            if any(n in json.dumps(step) for n in SECRET_NAMES)
        ]
        if carriers != [("fetch-api", API_FETCH_STEP)]:
            found.append(f"the credentials appear in {carriers}, not only in the one fetch step")
        step = next(
            (s for s in doc["jobs"].get("fetch-api", {}).get("steps", []) if s.get("name") == API_FETCH_STEP),
            {},
        )
        if step.get("env") != EXPECTED_STEP_ENV:
            found.append("the fetch step must pass the secrets through env: and nothing else")
        if any(n in str(step.get("run", "")) for n in SECRET_NAMES):
            found.append("a secret name appears in the command")
    for job_name, job in doc["jobs"].items():
        env = job.get("environment")
        env_name = env.get("name") if isinstance(env, dict) else env
        if env_name == "faostat-api" and (name, job_name) != ("data-release.yml", "fetch-api"):
            found.append(f"{name}: {job_name} uses faostat-api")
        if env_name == "github-pages" and (name, job_name) != ("deploy.yml", "deploy"):
            found.append(f"{name}: {job_name} uses github-pages")
    if name != "data-release.yml" and "faostat-api" in uncommented:
        found.append(f"{name} refers to faostat-api")
    if name != "deploy.yml" and "github-pages" in uncommented:
        found.append(f"{name} refers to github-pages")
    return found


@pytest.mark.parametrize("path", WORKFLOWS, ids=lambda p: p.name)
def test_the_credentials_and_environments_stay_where_they_belong(path: Path):
    assert credential_problems(path.name, path.read_text(encoding="utf-8")) == []


def test_the_fetch_job_reads_only_sets_no_url_and_hands_on_an_artefact_the_build_downloads():
    jobs = load(DATA_RELEASE)["jobs"]
    fetch = jobs["fetch-api"]
    assert fetch["name"] == "Fetch FAOSTAT inputs (API)"
    assert fetch["environment"] == "faostat-api"  # a plain name: no `url:`
    assert fetch["permissions"] == {"contents": "read"}
    assert jobs["build"]["needs"] == "fetch-api"
    assert "environment" not in jobs["build"] and "environment" not in jobs["draft"]
    uploads = [s for s in fetch["steps"] if str(s.get("uses", "")).startswith("actions/upload-artifact@")]
    assert [s["with"]["name"] for s in uploads] == ["faostat-api-inputs"]
    assert uploads[0]["if"] == "${{ !cancelled() }}"  # a failed fetch still hands over status.json
    downloads = [
        s for s in jobs["build"]["steps"] if str(s.get("uses", "")).startswith("actions/download-artifact@")
    ]
    assert [s["with"]["name"] for s in downloads] == ["faostat-api-inputs"]


def test_a_failed_api_fetch_never_blocks_the_build_and_the_absence_is_visible():
    """The bulk archives are the reference input (ADR 0007): the build runs when fetch-api fails or is
    skipped, finds no artefact without failing, and says so in the job summary; the source lock carries it."""
    jobs = load(DATA_RELEASE)["jobs"]
    build = jobs["build"]
    assert build["needs"] == "fetch-api"
    assert build["if"] == "${{ !cancelled() && !inputs.probe_only }}"
    steps = {s.get("name"): s for s in build["steps"]}
    assert steps["Take the API inputs"]["continue-on-error"] is True
    say = steps["Say whether the API inputs reached the build"]
    assert say["env"]["FETCH_API_RESULT"] == "${{ needs.fetch-api.result }}"
    assert "$GITHUB_STEP_SUMMARY" in say["run"] and "api_status" in say["run"]
    # the later jobs depend on the build alone, so a skipped fetch cannot gate them differently
    assert jobs["draft"]["needs"] == "build"
    text = DATA_RELEASE.read_text(encoding="utf-8")
    assert "secrets." not in text.split("  build:")[1]  # no credential reaches the build


def test_the_fetch_job_checks_the_config_input_before_it_uses_a_credential():
    steps = load(DATA_RELEASE)["jobs"]["fetch-api"]["steps"]
    names = [s.get("name") for s in steps]
    assert names.index("Check the config input before any credential is used") < names.index(API_FETCH_STEP)


@pytest.mark.parametrize(
    ("name", "old", "new", "problem"),
    [
        (
            "data-release.yml",
            "      # Ping, then the domain",
            "      - run: echo ${{ secrets.FAOSTAT_PASSWORD }}\n      # Ping, then the domain",
            "not only in the one fetch step",
        ),
        (
            "data-release.yml",
            "          FAOSTAT_PASSWORD: ${{",
            "          FAOSTAT_PASSWORD_X: ${{",
            "through env",
        ),
        ("data-release.yml", "environment: faostat-api", "environment: github-pages", "uses github-pages"),
        (
            "data-release.yml",
            "uv run --project pipeline agrinexus fetch faostat --api --ping",
            "uv run --project pipeline agrinexus fetch faostat --api --ping --password $FAOSTAT_PASSWORD",
            "command",
        ),
        ("ci.yml", "jobs:", "env:\n  FAOSTAT_USER" + "NAME: x\njobs:", "names"),
        ("deploy.yml", "name: github-pages", "name: faostat-api", "uses faostat-api"),
    ],
)
def test_a_breach_of_the_credential_rules_is_caught(name: str, old: str, new: str, problem: str):
    text = (REPO / ".github" / "workflows" / name).read_text(encoding="utf-8")
    assert old in text, old
    assert any(problem in p for p in credential_problems(name, text.replace(old, new, 1)))


def test_the_api_samples_are_compared_with_the_bulk_archives_after_the_fetch_and_then_gated():
    steps = [s.get("name") for s in load(DATA_RELEASE)["jobs"]["build"]["steps"]]
    name = "Compare the API samples with the bulk archives"
    assert steps.index("Fetch") < steps.index(name) < steps.index("Build, QA, and reconciliation")
    step = next(s for s in load(DATA_RELEASE)["jobs"]["build"]["steps"] if s.get("name") == name)
    assert "scripts/api_vs_bulk.py" in step["run"] and "$GITHUB_STEP_SUMMARY" in step["run"]
    assert "continue-on-error" not in step and "secrets." not in step["run"]
    gate_name = "Apply the API comparison rule"
    assert steps.index(name) < steps.index(gate_name) < steps.index("Build, QA, and reconciliation")
    gate_step = next(s for s in load(DATA_RELEASE)["jobs"]["build"]["steps"] if s.get("name") == gate_name)
    assert "--gate" in gate_step["run"] and "continue-on-error" not in gate_step  # a verified mismatch fails


def test_a_probe_only_run_stops_after_the_api_job_and_needs_no_new_release_id():
    """`probe_only` runs fetch-api alone: no build or draft, so a probe can follow a release."""
    doc = load(DATA_RELEASE)
    inputs = (
        doc[True]["workflow_dispatch"]["inputs"] if True in doc else doc["on"]["workflow_dispatch"]["inputs"]
    )
    assert inputs["probe_only"]["type"] == "boolean" and inputs["probe_only"]["default"] is False
    jobs = doc["jobs"]
    assert "if" not in jobs["fetch-api"]  # it always runs
    assert "inputs.probe_only" in jobs["build"]["if"]  # the tag check is a step of build
    assert "inputs.probe_only" in jobs["draft"]["if"]
    names = [s.get("name") for s in jobs["build"]["steps"]]
    assert "Refuse an existing tag or release" in names  # still enforced for every run that builds
    # the credentialed job still checks its config input, whatever the mode
    fetch_steps = [s.get("name") for s in jobs["fetch-api"]["steps"]]
    assert "Check the config input before any credential is used" in fetch_steps
