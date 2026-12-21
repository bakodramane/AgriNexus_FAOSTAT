"""Data release (M6-06): refusals, the package, the source lock, and the change log. Synthetic data only."""

from __future__ import annotations

import importlib.util
import json
import shutil
from pathlib import Path

import pytest
import yaml

from agrinexus import data_release, inputs, release_diff
from agrinexus.cli import main as cli_main
from agrinexus.release import build_release

REPO = Path(__file__).resolve().parents[2]
CANDIDATE = REPO / "config" / "releases" / "2026-12-agri-fs-climate-18.yaml"
RELEASE_ID = "2026-12-agri-fs-climate-18"


def script():
    spec = importlib.util.spec_from_file_location("data_release_script", REPO / "scripts" / "data_release.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def edited(tmp_path: Path, **changes) -> Path:
    cfg = yaml.safe_load(CANDIDATE.read_text(encoding="utf-8"))
    cfg.update(changes)
    path = tmp_path / "config.yaml"
    path.write_text(yaml.safe_dump(cfg, allow_unicode=True), encoding="utf-8")
    return path


def test_the_current_candidate_config_may_be_built():
    assert data_release.config_problems(CANDIDATE, RELEASE_ID) == []


@pytest.mark.parametrize(
    ("changes", "says"),
    [
        ({"trade": {"matrix": "TM"}}, "trade matrix TM adds bilateral flows"),
        ({"domains": ["QCL", "TM"]}, "domain TM"),
        ({"series": ["faostat.oea.21144.6199"]}, "domain OEA"),
        ({"synthetic": True}, "synthetic: false"),
        ({"domains": ["QCL", "NOPE"]}, "NOPE is not in the source register"),
        ({"release_id": "2026-12-other"}, "the config builds"),
    ],
)
def test_an_unpublishable_config_is_refused(tmp_path: Path, changes: dict, says: str):
    problems = data_release.config_problems(edited(tmp_path, **changes), RELEASE_ID)
    assert any(says in p for p in problems), problems


def test_a_dataset_not_cleared_in_the_register_is_refused(tmp_path: Path):
    register = (REPO / "docs" / "LICENCE_REGISTER.md").read_text(encoding="utf-8").splitlines()
    held = [
        line.replace("`cleared`", "`pending`") if line.startswith("| L-07 ") else line for line in register
    ]
    path = tmp_path / "REGISTER.md"
    path.write_text("\n".join(held), encoding="utf-8")
    problems = data_release.config_problems(CANDIDATE, RELEASE_ID, register=path)
    assert any(p.startswith("unicef_jme") for p in problems), problems


@pytest.mark.parametrize("bad", ["../x", "2026-12-a b", "2026-12-x;rm", "$(x)", ""])
def test_a_release_id_is_a_plain_name(bad: str):
    assert data_release.config_problems(CANDIDATE, bad)


def test_the_script_refuses_a_bilateral_trade_config(tmp_path: Path):
    """The guard step, as the workflow runs it, on a config inside config/releases/."""
    path = REPO / "config" / "releases" / "zz-test-trade.yaml"
    path.write_bytes(edited(tmp_path, trade={"matrix": "TM"}).read_bytes())
    try:
        with pytest.raises(SystemExit, match="trade matrix TM"):
            script().main(
                ["--dry-run", "--work", str(tmp_path / "w"), "--release-id", RELEASE_ID,
                 "--config", "config/releases/zz-test-trade.yaml", "--step", "guard"]
            )  # fmt: skip
    finally:
        path.unlink()


@pytest.fixture(scope="module")
def fixture_release(tmp_path_factory) -> Path:
    out = tmp_path_factory.mktemp("releases")
    assert inputs.build_fixture_release(out).ok
    return out / "fixture-0001"


@pytest.mark.skipif(shutil.which("node") is None, reason="check:dist needs node")
def test_a_staged_fixture_release_is_refused_and_not_packaged(
    fixture_release: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capfd
):
    module = script()
    # A stand-in app build, so the test does not depend on `npm run build`.
    app = tmp_path / "repo"
    (app / "dist").mkdir(parents=True)
    (app / "dist" / "index.html").write_text("<!doctype html>", encoding="utf-8")
    real = module.subprocess.run
    monkeypatch.setattr(module, "REPO", app)
    monkeypatch.setattr(module.subprocess, "run", lambda args, cwd, check: real(args, cwd=REPO, check=check))
    work = tmp_path / "work"
    shutil.copytree(fixture_release, work / "releases" / "fixture-0001")
    shutil.copy2(fixture_release.parent / "current.json", work / "releases" / "current.json")
    with pytest.raises(SystemExit, match="check:dist refused"):
        module.main(["--dry-run", "--fixtures", "--work", str(work), "--step", "stage"])
    assert "release is not marked synthetic: false" in capfd.readouterr().err
    with pytest.raises(SystemExit, match="never packaged"):
        module.main(["--dry-run", "--fixtures", "--work", str(work), "--step", "package"])
    assert not (work / "out").exists()


def test_the_package_is_reproducible_and_unpacks_to_what_was_staged(fixture_release: Path, tmp_path: Path):
    staged = tmp_path / "data"
    shutil.copytree(fixture_release, staged / "fixture-0001")
    shutil.copy2(fixture_release.parent / "current.json", staged / "current.json")
    one = data_release.write_package(staged, tmp_path / "a" / "data-x.tar.zst", mtime=0)
    two = data_release.write_package(staged, tmp_path / "b" / "data-x.tar.zst", mtime=0)
    assert one["sha256"] == two["sha256"] == data_release.sha256_of(tmp_path / "a" / "data-x.tar.zst")
    data_release.unpack_package(tmp_path / "a" / "data-x.tar.zst", tmp_path / "out")
    for path in staged.rglob("*"):
        if path.is_file():
            assert (tmp_path / "out" / path.relative_to(staged)).read_bytes() == path.read_bytes()


def test_a_package_larger_than_one_frame_unpacks(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(data_release, "CHUNK", 1024)
    staged = tmp_path / "data"
    staged.mkdir()
    (staged / "big.json").write_bytes(bytes(range(256)) * 100)
    data_release.write_package(staged, tmp_path / "data-x.tar.zst", mtime=0)
    data_release.unpack_package(tmp_path / "data-x.tar.zst", tmp_path / "out")
    assert (tmp_path / "out" / "big.json").read_bytes() == (staged / "big.json").read_bytes()


LOCK = {
    "lock_version": 1,
    "release_id": "2026-12-x",
    "generated_at_utc": "2026-12-16T00:00:00Z",
    "git_commit": None,
    "config": {"path": "config/releases/2026-12-x.yaml", "sha256": "0" * 64},
    "catalogue": None,
    "api_status": {"state": "unavailable", "reason": "not fetched"},
    "sources": [
        {
            "source_release_id": "unicef_jme:NUTRITION:v",
            "kind": "data",
            "url": "https://example.org/x.csv",
            "vintage": None,
            "retrieved_at_utc": None,
            "file": "x.csv",
            "bytes": 1,
            "sha256": "0" * 64,
        }
    ],
    "manifest_sha256": "0" * 64,
    "package": {"name": "data-2026-12-x.tar.zst", "bytes": 1, "sha256": "0" * 64},
}


def test_the_lock_schema_accepts_a_missing_vintage_but_not_a_missing_field():
    data_release.validate_lock(LOCK)
    broken = json.loads(json.dumps(LOCK))
    del broken["sources"][0]["vintage"]
    with pytest.raises(data_release.Refused, match="source lock"):
        data_release.validate_lock(broken)
    broken = {**LOCK, "config": {"path": "/elsewhere/config.yaml", "sha256": "0" * 64}}
    with pytest.raises(data_release.Refused, match="config/path"):
        data_release.validate_lock(broken)


def test_a_source_that_differs_from_its_receipt_stops_the_lock(tmp_path: Path):
    path = tmp_path / "file"
    path.write_bytes(b"changed")
    with pytest.raises(data_release.Refused, match="differs from its fetch receipt"):
        data_release._entry("x", "data", "https://example.org", None, None, path, "0" * 64)


def test_with_nothing_to_compare_nothing_is_called_added(fixture_release: Path):
    found = release_diff.diff(fixture_release)
    assert found["compared"] is False and found["previous"] is None
    assert "added_series" not in found and "revisions" not in found
    text = release_diff.markdown(found)
    assert "**Nothing to compare with.**" in text
    assert "Added series" not in text


def test_a_release_compared_with_itself_shows_no_change(fixture_release: Path):
    found = release_diff.diff(fixture_release, fixture_release, previous_label="itself")
    assert found["added_series"] == found["removed_series"] == found["sources_added"] == []
    assert found["changed_coverage"] == {}
    revisions = found["revisions"]
    assert revisions["compared"] and revisions["series_compared"] == len(found["series"])
    assert not any(
        revisions[k] for k in ("values_changed", "annotations_changed", "keys_added", "keys_removed")
    )


def test_revisions_additions_and_removals_are_reported(fixture_release: Path, tmp_path: Path):
    old = tmp_path / "old"
    shutil.copytree(fixture_release, old)
    manifest = json.loads((old / "manifest.json").read_text(encoding="utf-8"))
    shard = manifest["shards"][0]
    series_id = shard["series_id"]
    doc = json.loads((old / shard["path"]).read_text(encoding="utf-8"))
    value = doc["columns"].index("raw_value")
    doc["rows"][0][value] = "123456789"  # an earlier value
    del doc["rows"][1:2]  # a key that the new release adds
    (old / shard["path"]).write_text(json.dumps(doc), encoding="utf-8")
    dropped = manifest["coverage"][-1]["series_id"]
    manifest["coverage"][-1] = {**manifest["coverage"][-1], "series_id": "faostat.qcl.0.0"}
    (old / "manifest.json").write_text(json.dumps(manifest), encoding="utf-8")

    found = release_diff.diff(fixture_release, old, previous_label="edited copy")
    assert found["added_series"] == [dropped] and found["removed_series"] == ["faostat.qcl.0.0"]
    assert found["revisions"]["by_series"][series_id]["values_changed"] == 1
    assert found["revisions"]["by_series"][series_id]["keys_added"] == 1
    assert found["revisions"]["samples"][0]["before"]["raw_value"] == "123456789"
    text = release_diff.markdown(found)
    assert "123456789" in text and f"`{dropped}`" in text


def test_a_manifest_alone_compares_counts_but_not_revisions(fixture_release: Path, tmp_path: Path):
    alone = tmp_path / "manifest.json"
    shutil.copy2(fixture_release / "manifest.json", alone)
    assert (
        cli_main(["release-diff", str(fixture_release), "--previous", str(alone), "--out", str(tmp_path)])
        == 0
    )
    found = json.loads((tmp_path / "changelog.json").read_text(encoding="utf-8"))
    assert found["compared"] and found["revisions"]["compared"] is False
    assert "Revisions: not compared" in (tmp_path / "changelog.md").read_text(encoding="utf-8")


@pytest.mark.parametrize("release_id", ["2026-12-agri-fs-climate-19", "2026-12-agri-fs-climate-20"])
def test_the_workflow_configs_are_the_candidate_under_new_ids(release_id: str):
    # Owner action 20 builds -19 with the data-release workflow; M6-10 (Path A) adds -20, so that a
    # rollback can be shown between two published releases. Both are the -18 config with a new id.
    path = REPO / "config" / "releases" / f"{release_id}.yaml"
    assert data_release.config_problems(path, release_id) == []
    ours = yaml.safe_load(path.read_text(encoding="utf-8"))
    candidate = yaml.safe_load(CANDIDATE.read_text(encoding="utf-8"))
    assert ours.pop("release_id") == release_id
    candidate.pop("release_id")
    assert ours == candidate


FAOSTAT_NE_21 = REPO / "config" / "releases" / "2026-12-faostat-ne-21.yaml"


def test_release_21_is_the_20_config_without_the_unicef_feed():
    """D-142: -21 holds FAOSTAT and Natural Earth only. Every other series and domain of -20 stays."""
    assert data_release.config_problems(FAOSTAT_NE_21, "2026-12-faostat-ne-21") == []
    ours = yaml.safe_load(FAOSTAT_NE_21.read_text(encoding="utf-8"))
    prev_path = REPO / "config" / "releases" / "2026-12-agri-fs-climate-20.yaml"
    prev = yaml.safe_load(prev_path.read_text(encoding="utf-8"))
    assert "sdmx_sources" not in ours
    assert ours["domains"] == prev["domains"]
    assert not [s for s in ours["series"] if s.startswith("unicef_jme.")]
    # Plus FAOSTAT's own SDG 2.2.1, 2.2.2, and wasting series, which take over the views (D-144).
    added = ["faostat.fs.21025.6121", "faostat.fs.21041.6121", "faostat.fs.21026.6121"]
    assert sorted(ours["series"]) == sorted(
        [s for s in prev["series"] if not s.startswith("unicef_jme.")] + added
    )
    # Every FAOSTAT FS series of -20 stays, including the ones FAO compiles from JME (D-142).
    ours_fs = [s for s in ours["series"] if s.startswith("faostat.fs.")]
    assert [s for s in ours_fs if s not in added] == [
        s for s in prev["series"] if s.startswith("faostat.fs.")
    ]
    assert "faostat.fs.210250.6132" in ours["series"]
    assert "unicef" not in json.dumps(ours["title"]).lower()
    en = "FAOSTAT, agriculture, food security, trade totals, and climate and resources"
    fr = "FAOSTAT\u202f: agriculture, sécurité alimentaire, totaux du commerce, climat et ressources"
    assert ours["title"] == {"en": en, "fr": fr}
    # No derived series takes a UNICEF series as an input.
    derived = (REPO / "config" / "derived.yaml").read_text(encoding="utf-8")
    assert "unicef_jme" not in derived


def test_the_lock_and_the_change_log_name_each_boundary_file_by_the_same_source_id(tmp_path: Path):
    """Package metadata reads the builder's manifest summaries, not the full source records."""
    cfg = data_release.geography.load_config()
    data_dir = tmp_path / "data"
    folder = data_release.boundaries.boundary_dir(data_dir, cfg)
    folder.mkdir(parents=True)
    files = {}
    for name in ("countries", "disputed"):
        body = f'{{"type":"FeatureCollection","features":[],"name":"{name}"}}'.encode()
        (folder / f"{name}.geojson").write_bytes(body)
        files[name] = {
            "url": f"https://example.org/ne_{name}.geojson",
            "file": f"{name}.geojson",
            "sha256": data_release.sha256_of(folder / f"{name}.geojson"),
            "bytes": len(body),
            "etag": None,
        }
    receipt = data_release.boundaries.BoundaryReceipt(
        geometry_id=cfg.geometry_id,
        vintage=str(cfg.boundary["vintage"]),
        licence_id=str(cfg.boundary["licence_id"]),
        retrieved_at_utc="2026-12-17T00:00:00Z",
        files=files,
    )
    receipt.write(folder / "receipt.json")
    licence = data_release.licences.load()["L-14"]
    sources = inputs.boundary_sources(receipt, "fixture-0001", licence)
    result = build_release(
        release_id="fixture-0001",
        synthetic=True,
        title={"en": "Boundary fixture", "fr": "Jeu de test des frontières"},
        built_at=receipt.retrieved_at_utc,
        source_date_epoch=0,
        repository_commit=None,
        sources=[],
        extra_sources=sources,
        series={},
        geographies={},
        upstreams=[],
        licences={licence.licence_id: licence},
        out_dir=tmp_path / "releases",
    )
    assert result.ok, result.report
    release = tmp_path / "releases" / "fixture-0001"
    manifest = json.loads((release / "manifest.json").read_text(encoding="utf-8"))
    entries = data_release.lock_sources(manifest, data_dir)
    locked = {e["source_release_id"]: (e["url"], e["sha256"]) for e in entries}
    assert set(locked) == {s["source_release_id"] for s in release_diff.diff(release)["sources"]}
    assert locked == {
        "natural_earth:admin0-countries:v5.1.2": (files["countries"]["url"], files["countries"]["sha256"]),
        "natural_earth:admin0-disputed:v5.1.2": (files["disputed"]["url"], files["disputed"]["sha256"]),
    }

    # A new download can match its receipt but still differ from the input used by this build.
    changed = folder / "countries.geojson"
    changed.write_bytes(changed.read_bytes() + b"\n")
    files["countries"]["sha256"] = data_release.sha256_of(changed)
    files["countries"]["bytes"] = changed.stat().st_size
    receipt.write(folder / "receipt.json")
    with pytest.raises(data_release.Refused, match="cached boundary file differs"):
        data_release.lock_sources(manifest, data_dir)
