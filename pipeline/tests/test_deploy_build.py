"""The deploy build script (M6-09): what it refuses, and what its gates see. Synthetic data only.

A fixture release is copied under a real-looking release id, with its manifest edited to say it is not
synthetic where the test needs a package that is otherwise acceptable. No network, no `npm run build`.
"""

from __future__ import annotations

import hashlib
import importlib.util
import json
import shutil
from pathlib import Path

import pytest

from agrinexus import contracts, data_release, inputs, release

REPO = Path(__file__).resolve().parents[2]
RELEASE_ID = "2026-12-test-1"


def script():
    spec = importlib.util.spec_from_file_location("deploy_build_script", REPO / "scripts" / "deploy_build.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.fixture(scope="module")
def fixture_release(tmp_path_factory) -> Path:
    out = tmp_path_factory.mktemp("releases")
    assert inputs.build_fixture_release(out).ok
    return out / "fixture-0001"


def make_package(
    fixture_release: Path,
    tmp: Path,
    *,
    synthetic: bool = False,
    pointer_id: str = RELEASE_ID,
    extra: dict[str, bytes] | None = None,
    name: str = f"data-{RELEASE_ID}.tar.zst",
) -> tuple[Path, str]:
    staged = tmp / "staged"
    shutil.rmtree(staged, ignore_errors=True)
    folder = staged / RELEASE_ID
    shutil.copytree(fixture_release, folder)
    manifest_path = folder / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["release_id"], manifest["synthetic"] = RELEASE_ID, synthetic
    manifest_path.write_bytes(release.dumps(manifest, indent=2))
    entry = folder / "entry.json"
    pointer = {
        "schema_family_version": contracts.SCHEMA_FAMILY_VERSION,
        "release_id": pointer_id,
        "synthetic": synthetic,
        "manifest": f"{RELEASE_ID}/manifest.json",
        "manifest_sha256": hashlib.sha256(manifest_path.read_bytes()).hexdigest(),
    }
    if entry.is_file():
        pointer |= {
            "entry": f"{RELEASE_ID}/entry.json",
            "entry_sha256": hashlib.sha256(entry.read_bytes()).hexdigest(),
        }
    (staged / "current.json").write_bytes(release.dumps(pointer, indent=2))
    for rel, body in (extra or {}).items():
        (staged / rel).parent.mkdir(parents=True, exist_ok=True)
        (staged / rel).write_bytes(body)
    package = tmp / name
    done = data_release.write_package(staged, package, mtime=0)
    return package, done["sha256"]


def test_a_good_package_is_unpacked_with_a_current_json_for_its_release(
    fixture_release: Path, tmp_path: Path
):
    module = script()
    package, sha = make_package(fixture_release, tmp_path)
    assert module.check_checksums(package, sha, None) == sha
    folder = module.unpack(package, RELEASE_ID, tmp_path / "out")
    assert folder.name == RELEASE_ID
    pointer = json.loads((tmp_path / "out" / "current.json").read_text(encoding="utf-8"))
    assert pointer["release_id"] == RELEASE_ID and pointer["synthetic"] is False
    assert pointer["manifest_sha256"] == data_release.sha256_of(folder / "manifest.json")


def test_a_checksum_that_does_not_match_is_refused(fixture_release: Path, tmp_path: Path):
    module = script()
    package, sha = make_package(fixture_release, tmp_path)
    with pytest.raises(module.Refused, match="does not match the approved checksum"):
        module.check_checksums(package, "0" * 64, None)
    with pytest.raises(module.Refused, match="64 lower-case"):
        module.check_checksums(package, sha.upper(), None)
    with pytest.raises(module.Refused, match="64 lower-case"):
        module.check_checksums(package, sha[:-1], None)


def test_the_releases_own_checksum_asset_must_agree_too(fixture_release: Path, tmp_path: Path):
    module = script()
    package, sha = make_package(fixture_release, tmp_path)
    asset = tmp_path / f"{package.name}.sha256"
    asset.write_text(f"{sha}  {package.name}\n", encoding="utf-8")
    assert module.check_checksums(package, sha, asset) == sha
    asset.write_text(f"{'1' * 64}  {package.name}\n", encoding="utf-8")
    with pytest.raises(module.Refused, match="checksum in"):
        module.check_checksums(package, sha, asset)
    asset.write_text(f"{sha}  data-another.tar.zst\n", encoding="utf-8")
    with pytest.raises(module.Refused, match="is not"):
        module.check_checksums(package, sha, asset)
    asset.write_text("not a checksum\n", encoding="utf-8")
    with pytest.raises(module.Refused, match="is not"):
        module.check_checksums(package, sha, asset)


def test_a_synthetic_package_is_refused(fixture_release: Path, tmp_path: Path):
    module = script()
    package, _ = make_package(fixture_release, tmp_path, synthetic=True)
    with pytest.raises(module.Refused, match="synthetic"):
        module.unpack(package, RELEASE_ID, tmp_path / "out")


def test_a_release_id_that_does_not_match_current_json_is_refused(fixture_release: Path, tmp_path: Path):
    module = script()
    package, _ = make_package(fixture_release, tmp_path, pointer_id="2026-12-other")
    with pytest.raises(module.Refused, match=r"current\.json does not describe"):
        module.unpack(package, RELEASE_ID, tmp_path / "out")


def test_a_package_named_for_another_release_is_refused(fixture_release: Path, tmp_path: Path):
    module = script()
    package, _ = make_package(fixture_release, tmp_path, name="data-2026-12-other.tar.zst")
    with pytest.raises(module.Refused, match="holds"):
        module.unpack(package, "2026-12-other", tmp_path / "out")
    with pytest.raises(module.Refused, match="not named"):
        module.release_id_of(tmp_path / "package.tar.zst")
    with pytest.raises(module.Refused, match="not named"):
        module.release_id_of(tmp_path / "data-Bad_ID.tar.zst")


def test_a_package_with_an_extra_file_is_refused(fixture_release: Path, tmp_path: Path):
    module = script()
    package, _ = make_package(fixture_release, tmp_path, extra={f"{RELEASE_ID}/raw.csv": b"a,b\n"})
    with pytest.raises(module.Refused, match="does not match its manifest"):
        module.unpack(package, RELEASE_ID, tmp_path / "out")
    package, _ = make_package(fixture_release, tmp_path, extra={"raw/archive.zip": b"PK"})
    with pytest.raises(module.Refused, match="holds"):
        module.unpack(package, RELEASE_ID, tmp_path / "out")


@pytest.mark.skipif(shutil.which("node") is None, reason="check:dist needs node")
def test_a_package_with_a_file_check_dist_refuses_fails_the_run(
    fixture_release: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    module = script()
    package, sha = make_package(fixture_release, tmp_path)
    dist = tmp_path / "dist"

    def stand_in_build(_dist: Path) -> None:
        # A built app that carries a fixture file: not on the production allowlist.
        shutil.rmtree(dist, ignore_errors=True)
        (dist / "fixtures").mkdir(parents=True)
        (dist / "index.html").write_text("<!doctype html><meta charset=utf-8>", encoding="utf-8")
        (dist / "fixtures" / "leak.json").write_text("{}", encoding="utf-8")

    monkeypatch.setattr(module, "build_app", stand_in_build)
    monkeypatch.setattr(module, "DIST", dist)
    result = tmp_path / "result.json"
    with pytest.raises(SystemExit) as stop:
        module.main(
            [
                "--package",
                str(package),
                "--sha256",
                sha,
                "--work",
                str(tmp_path / "w"),
                "--result",
                str(result),
            ]
        )
    assert stop.value.code == 1
    done = json.loads(result.read_text(encoding="utf-8"))
    assert done["passed"] is False and done["deployed"] is False and done["uploaded"] is False
    failed = {g["gate"] for g in done["gates"] if not g["passed"]}
    assert any("check:dist" in g for g in failed)


def test_a_wrong_checksum_stops_the_run_before_anything_is_unpacked(
    fixture_release: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
):
    module = script()
    package, _ = make_package(fixture_release, tmp_path)
    monkeypatch.setattr(module, "build_app", lambda _d: pytest.fail("built an app for a refused package"))
    result = tmp_path / "result.json"
    with pytest.raises(SystemExit) as stop:
        module.main(
            [
                "--package",
                str(package),
                "--sha256",
                "f" * 64,
                "--work",
                str(tmp_path / "w"),
                "--result",
                str(result),
            ]
        )
    assert stop.value.code == 1
    assert "approved checksum" in json.loads(result.read_text(encoding="utf-8"))["refused"]
    assert not (tmp_path / "w" / "data").exists()


def test_the_tree_checksum_follows_content_and_paths_not_time(tmp_path: Path):
    module = script()
    a, b = tmp_path / "a", tmp_path / "b"
    for root in (a, b):
        (root / "d").mkdir(parents=True)
        (root / "d" / "x.json").write_text("1", encoding="utf-8")
        (root / "i.html").write_text("2", encoding="utf-8")
    first = module.tree_checksum(a)
    (b / "i.html").touch()
    assert module.tree_checksum(b) == first
    (b / "d" / "x.json").write_text("3", encoding="utf-8")
    assert module.tree_checksum(b)["sha256"] != first["sha256"]
    (b / "d" / "x.json").write_text("1", encoding="utf-8")
    (b / ".hidden").write_text("1", encoding="utf-8")
    assert module.site_shape_problems(b) and not module.site_shape_problems(a)


GOOD_POLICY = (
    "default-src 'self'; script-src 'self' {hash}; style-src 'self'; img-src 'self' data: blob:; "
    "font-src 'self'; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; "
    "form-action 'none'"
)


def site(tmp: Path, policy: str | None = None, extra: dict[str, str] | None = None) -> Path:
    module = script()
    inline = "window.x=1"
    digest = module.base64.b64encode(hashlib.sha256(inline.encode()).digest()).decode()
    policy = (policy or GOOD_POLICY).format(hash=f"'sha256-{digest}'")
    root = tmp / "site"
    (root / "assets").mkdir(parents=True)
    (root / "index.html").write_text(
        f'<!doctype html><meta charset="utf-8" />'
        f'<meta http-equiv="Content-Security-Policy" content="{policy}" />'
        f"<script>{inline}</script>",
        encoding="utf-8",
    )
    for rel, body in (extra or {}).items():
        (root / rel).write_text(body, encoding="utf-8")
    return root


def test_the_external_runtime_gate_passes_a_site_that_only_links_out(tmp_path: Path):
    module = script()
    root = site(
        tmp_path,
        extra={
            "assets/a.js": 'link.href=`https://maplibre.org/`;const s="http://www.w3.org/2000/svg";fetch(`./data/x.json`)'
        },
    )
    problems, info = module.external_runtime_problems(root)
    assert problems == []
    assert info["urls_in_text_by_host"] == {"maplibre.org": 1, "www.w3.org": 1}


@pytest.mark.parametrize(
    ("policy", "extra", "says"),
    [
        (
            GOOD_POLICY.replace("connect-src 'self'", "connect-src 'self' https://api.example.org"),
            {},
            "connect-src allows",
        ),
        (
            GOOD_POLICY.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'"),
            {},
            "script-src allows",
        ),
        (GOOD_POLICY.replace("font-src 'self'", "font-src 'self' data:"), {}, "font-src allows"),
        (GOOD_POLICY.replace("default-src 'self'; ", ""), {}, "no default-src"),
        (None, {"assets/a.js": 'fetch("https://api.example.org/x")'}, "load call"),
        (None, {"assets/a.js": 'import("//cdn.example.org/x.js")'}, "load call"),
        (None, {"assets/a.js": "new Worker(`https://cdn.example.org/w.js`)"}, "load call"),
        (None, {"assets/a.js": 'img.src="https://t.example.org/p.gif"'}, "assignment"),
        (None, {"assets/a.css": "@font-face{src:url(https://fonts.example.org/a.woff2)}"}, "css"),
        (None, {"assets/a.css": '@import "https://fonts.example.org/a.css";'}, "css"),
    ],
)
def test_the_external_runtime_gate_catches_each_breach(tmp_path: Path, policy, extra, says):
    module = script()
    problems, _ = module.external_runtime_problems(site(tmp_path, policy, extra))
    assert any(says in p for p in problems), problems


def test_the_external_runtime_gate_catches_an_external_tag_and_a_missing_policy(tmp_path: Path):
    module = script()
    root = site(tmp_path)
    index = root / "index.html"
    index.write_text(
        index.read_text(encoding="utf-8") + '<script src="https://cdn.example.org/a.js"></script>',
        encoding="utf-8",
    )
    assert any("html" in p for p in module.external_runtime_problems(root)[0])
    index.write_text("<!doctype html>", encoding="utf-8")
    assert any("not 1" in p for p in module.external_runtime_problems(root)[0])


def test_the_script_has_no_network_or_deploy_code():
    text = (REPO / "scripts" / "deploy_build.py").read_text(encoding="utf-8")
    for word in ("httpx", "urllib", "requests", "socket", "gh release", "gh api", "git push"):
        assert word not in text, word
