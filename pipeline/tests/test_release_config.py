"""Release configuration agrees with the audit and the fixture rules (R-REL-01, R-REL-05)."""

from __future__ import annotations

import re

import yaml
from conftest import REPO

from agrinexus import inputs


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
