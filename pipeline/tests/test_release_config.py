"""Release configuration agrees with the audit and the fixture rules (R-REL-01, R-REL-05)."""

from __future__ import annotations

import re

import yaml
from conftest import REPO

from agrinexus import inputs, licences, registry, series


def test_upstreams_match_the_audit_pins() -> None:
    audit = (REPO / "docs" / "UPSTREAM_AUDIT.md").read_text(encoding="utf-8")
    pinned = dict(re.findall(r"\| `bakodramane/([^`]+)` \| `([0-9a-f]{40})` \|", audit))
    assert len(pinned) == 4
    configured = {u["repository"].rsplit("/", 1)[1]: u["commit"] for u in inputs.upstreams()}
    assert configured == pinned
    for u in inputs.upstreams():
        assert u["repository"] == f"https://github.com/bakodramane/{u['repository'].rsplit('/', 1)[1]}"


def test_fixture_release_is_labelled_synthetic() -> None:
    cfg = inputs.fixture_config()
    assert cfg.release_id.startswith("fixture-")
    assert cfg.licence == "L-14"
    assert "not real statistics" in cfg.title["en"]
    for name in ("release.yaml", "series.yaml", "geographies.yaml"):
        text = (REPO / "fixtures" / "release" / name).read_text(encoding="utf-8")
        assert "ynthetic" in text.splitlines()[0], name


def test_fixture_series_never_set_licence_fields() -> None:
    raw = yaml.safe_load((REPO / "fixtures" / "release" / "series.yaml").read_text(encoding="utf-8"))
    for entry in [raw["defaults"], *raw["series"]]:
        assert not {"licence_id", "citation", "permission_status"} & set(entry)


def test_climate_candidate_preserves_m3_series_and_adds_all_climate_domains() -> None:
    release_dir = REPO / "config" / "releases"
    previous = yaml.safe_load((release_dir / "2026-12-agri-fs-13.yaml").read_text(encoding="utf-8"))
    candidate = yaml.safe_load((release_dir / "2026-12-agri-fs-climate-14.yaml").read_text(encoding="utf-8"))
    assert candidate["release_id"] != previous["release_id"]
    for field in ("derived", "trade", "sdmx_sources", "boundaries", "reconciliation", "yield_checks"):
        assert candidate[field] == previous[field]
    climates = {"ET", "GT", "SDGB", "LC"}
    assert set(candidate["domains"]) - set(previous["domains"]) == climates
    licence_table = licences.load()
    source = registry.faostat()
    for domain in candidate["domains"]:
        licences.require_publishable(licence_table, source.domain(domain).licence, synthetic=False)
    register = series.load()
    definitions = series.release_series(register, candidate["series"])["series"]
    by_id = {entry["series_id"]: entry for entry in definitions}
    new = set(by_id) - set(previous["series"])
    assert new == {e.series_id for e in register.entries if e.domain in climates}
    assert set(previous["series"]) <= set(by_id)
    assert by_id["faostat.qcl.56.5510"]["themes"] == ["agriculture.production", "climate.crops"]
    assert by_id["faostat.rl.6690.5110"]["themes"] == ["agriculture.inputs", "climate.land_and_irrigation"]
    for entry in definitions:
        if entry["domain"] == "LC":
            assert entry["status"] == "experimental" and not entry["rank_eligible"]
