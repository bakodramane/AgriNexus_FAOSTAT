"""Theme register (M2-07, R-UX-02): the indicator picker's groups travel with the release."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from agrinexus import derive, series, themes
from agrinexus.release import derived_themes

ROOT = Path(__file__).resolve().parents[2]


def test_register_loads_in_display_order_with_both_languages() -> None:
    reg = themes.load()
    ids = [t.theme_id for t in reg.themes]
    assert ids[:3] == ["agriculture.production", "agriculture.area", "agriculture.yield"]
    assert all(t.label["en"] and t.label["fr"] for t in reg.themes)


def test_prefixes_match_whole_segments() -> None:
    reg = themes.load()
    assert [t.theme_id for t in reg.matching("agriculture.land.cropland")] == ["agriculture.land"]
    # agriculture.land must not swallow agriculture.land_share: both are listed under the same theme
    # here, so check the segment rule on a theme that does not list the longer prefix.
    assert [t.theme_id for t in reg.matching("agriculture.yieldx.maize")] == []
    assert [t.theme_id for t in reg.matching("food_security.fies_count.severe")] == [
        "food_security.food_insecurity"
    ]


def test_every_register_alias_falls_in_one_theme_and_ready_series_have_one() -> None:
    reg = series.load()
    t = themes.load()
    assert series.theme_problems(reg.entries, t) == []
    for e in reg.entries:
        if e.release is not None:
            assert t.for_aliases(e.aliases), e.series_id


def test_an_alias_without_a_theme_is_a_register_problem() -> None:
    reg = series.load()
    e = reg.entries[0]
    broken = type(e)(**{**e.__dict__, "aliases": ("agriculture.unknown_theme.x",)})
    problems = series.theme_problems([broken], themes.load())
    assert problems and "no theme" in problems[0]


def test_unknown_theme_id_is_refused() -> None:
    with pytest.raises(themes.ThemeError, match="unknown theme ids"):
        themes.load().records(["agriculture.nope"])


def test_release_series_carry_theme_ids_from_aliases() -> None:
    out = series.release_series(series.load(), ["faostat.fs.210041.6121", "faostat.qcl.15.5412"])
    by_id = {e["series_id"]: e for e in out["series"]}
    assert by_id["faostat.fs.210041.6121"]["themes"] == [
        "agriculture.context",
        "food_security.undernourishment",
    ]
    assert by_id["faostat.qcl.15.5412"]["themes"] == ["agriculture.yield", "climate.crops"]


def test_derived_series_take_their_method_theme_or_their_first_input_s() -> None:
    production = themes.load().records(["agriculture.production"])
    assert derived_themes(None, production) == production
    assert derived_themes("agriculture.yield", production) == themes.load().records(["agriculture.yield"])
    methods = derive.load().methods
    assert derived_themes(methods["yield_recomputed"].theme, production) == themes.load().records(
        ["agriculture.yield", "climate.crops"]
    )
    assert derived_themes(methods["share_of_world"].theme, production) == production


def test_fixture_release_publishes_themes_with_labels(tmp_path) -> None:
    from agrinexus.inputs import build_fixture_release

    result = build_fixture_release(tmp_path)
    assert result.status == "written"
    records = json.loads(
        (tmp_path / "fixture-0001" / "catalogue" / "series.json").read_text(encoding="utf-8")
    )
    records = records if isinstance(records, list) else records["series"]
    by_id = {r["series_id"]: r for r in records}
    assert by_id["faostat.fs.210041.6121"]["themes"] == [
        {
            "id": "agriculture.context",
            "label": {
                "en": "Population and food security context",
                "fr": "Population et contexte de la sécurité alimentaire",
            },
            "order": 7,
        },
        {
            "id": "food_security.undernourishment",
            "label": {"en": "Undernourishment", "fr": "Sous-alimentation"},
            "order": 8,
        },
    ]
    assert [t["id"] for t in by_id["derived.share_of_world.qcl.56.5510"]["themes"]] == [
        "agriculture.production"
    ]
