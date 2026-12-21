"""Series register (M2-01): identity, aliases, upstream mapping, release selection, and verification.

Requirements: R-DATA-06, R-DATA-08, R-DATA-09; R-GATE uniqueness ("zero duplicate canonical identities;
alias test").
"""

from __future__ import annotations

import csv
import json
import shutil
from pathlib import Path

import pytest
import yaml
from conftest import REPO, fixture_zip

from agrinexus import faostat, registry, series
from agrinexus.cli import main
from agrinexus.harmonise import series_defs

SERIES_DIR = REPO / "config" / "series"


def _copy_register(tmp: Path) -> Path:
    dest = tmp / "series"
    shutil.copytree(SERIES_DIR, dest)
    return dest


def _edit(path: Path, change) -> None:
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    change(data)
    path.write_text(yaml.safe_dump(data, allow_unicode=True, sort_keys=False), encoding="utf-8")


def _entry(data: dict, series_id: str) -> dict:
    return next(e for e in data["series"] if e["series_id"] == series_id)


# -- the register as committed ---------------------------------------------------------------------


def test_register_has_zero_duplicate_identities() -> None:
    reg = series.load()
    ids = [e.series_id for e in reg.entries]
    assert (
        len(ids) == len(set(ids)) == 229
    )  # 121, 50 TCL (M3-03), 45 FBS (M3-09), 10 climate (M4-01), and 2 FS (D-144)
    assert len({e.identity for e in reg.entries}) == len(ids)
    aliases = [a for e in reg.entries for a in e.aliases]
    assert len(aliases) == len(set(aliases)) and not set(aliases) & set(ids)
    refs = [r for e in reg.entries for r in e.upstream]
    assert len(refs) == len(set(refs))


def test_every_series_id_is_derived_from_its_codes() -> None:
    for e in series.load().entries:
        assert e.series_id == series.canonical_id(e.source_id, e.domain, e.item, e.element, e.dimensions)


def test_climate_metadata_passes_from_register_to_series_definitions() -> None:
    reg = series.load()
    climate_ids = [entry.series_id for entry in reg.entries if "climate" in entry.modules]
    definitions = series_defs(series.release_series(reg, climate_ids))
    records = {definition.series_id: definition.record for definition in definitions.values()}

    temperature = records["faostat.et.7020.7271"]
    assert temperature["baseline"] == {
        "id": "nasa-giss-gistemp-1951-1980",
        "period": "1951-1980",
        "provider": "NASA GISS GISTEMP",
    }
    assert "gwp_basis" not in temperature
    assert "emissions_scope" not in temperature
    scopes = {"6996": "farm_gate", "6518": "agrifood_systems"}
    for record in records.values():
        if record["domain"] == "GT":
            assert record["gwp_basis"] == "AR5"
            expected_scope = scopes.get(record["item"]["code"])
            if expected_scope is None:
                assert "emissions_scope" not in record
            else:
                assert record["emissions_scope"] == expected_scope
        if record["domain"] in {"GT", "SDGB", "LC"}:
            assert "baseline" not in record
        if record["domain"] in {"SDGB", "LC"}:
            assert "emissions_scope" not in record
            assert "gwp_basis" not in record
    enteric = next(definition for definition in definitions.values() if ".gt.5058." in definition.series_id)
    assert enteric.last_year == 2024


@pytest.mark.parametrize(
    ("domain", "placement", "field", "value"),
    [
        ("et", "release_defaults", "baseline", "free text"),
        ("et", "release_defaults", "baseline", {"id": "test", "period": "1951-1980"}),
        ("gt", "release_defaults", "gwp_basis", "unknown"),
        ("gt", "release", "emissions_scope", "unknown"),
    ],
)
def test_register_rejects_malformed_climate_metadata(tmp_path, domain, placement, field, value) -> None:
    directory = _copy_register(tmp_path)

    def replace(data):
        target = data["release_defaults"] if placement == "release_defaults" else data["series"][0]["release"]
        target[field] = value

    _edit(directory / f"faostat-{domain}.yaml", replace)
    with pytest.raises(series.SeriesRegisterError, match=field):
        series.load(directory)


def test_canonical_id_orders_dimensions() -> None:
    assert series.canonical_id("faostat", "QCL", "1717", "5510") == "faostat.qcl.1717.5510"
    got = series.canonical_id("faostat", "OEA", "21144", "6199", [("source", "3043"), ("sex", "1")])
    assert got == "faostat.oea.21144.6199.sex-1.source-3043"


def test_overlap_rows_in_m2_scope_are_all_registered() -> None:
    """Each OV row of the agriculture and food-security themes points at registered series (R-DATA-09)."""
    cited = {e.overlap for e in series.load().entries if e.overlap}
    in_m2 = {
        "OV-01",
        "OV-02",
        "OV-03",
        "OV-05",
        "OV-06",
        "OV-07",
        "OV-09",
        "OV-10",
        "OV-11",
        "OV-12",
        "OV-13",
    }
    in_m2 |= {"OV-14", "OV-15", "OV-18", "OV-21"}
    assert in_m2 <= cited
    with (REPO / "docs" / "DATA_OVERLAP_MATRIX.csv").open(encoding="utf-8", newline="") as fh:
        status = {row["overlap_id"]: row["status"] for row in csv.DictReader(fh)}
    assert all(status[ov].startswith("verified") for ov in in_m2), {ov: status[ov] for ov in in_m2}
    # M3-03: the TCL totals and item aggregates.
    assert {"OV-16", "OV-17"} <= cited
    assert status["OV-16"].startswith("verified") and status["OV-17"].startswith("verified")


def test_upstream_identifiers_cover_every_agriworld_and_zero_hunger_source_series_in_m2() -> None:
    refs = {r for e in series.load().entries for r in e.upstream}
    # Zero Hunger FAOSTAT indicators (docs/audit/zero-hunger-explorer.md, section 3).
    zhe = {
        "pou_3yr_pct", "pou_3yr_millions", "fies_mod_sev_3yr_pct", "fies_mod_sev_3yr_millions",
        "fies_sev_3yr_pct", "fies_sev_3yr_millions", "coahd_cost_ppp", "coahd_unaffordability_pct",
        "coahd_unaffordability_millions", "jme_stunting_u5_millions", "des_adequacy_3yr_pct",
        "women_anaemia_15_49_pct",
    }  # fmt: skip
    assert {f"ZHE:{z}" for z in zhe} <= refs
    # The three JME rates come from UNICEF SDMX (M2-05); the count of stunted children stays FAOSTAT's
    # (OV-18).
    owner = {r: e for e in series.load().entries for r in e.upstream}
    for rate in ("jme_stunting_u5_pct", "jme_overweight_u5_pct", "jme_wasting_u5_pct"):
        assert owner[f"ZHE:{rate}"].source_id == "unicef_jme"
    assert owner["ZHE:jme_stunting_u5_millions"].source_id == "faostat"
    # AgriWorld map lenses outside trade (M3) and emissions (M4) (indicators.yaml at ee36c4a).
    aw = {
        "RL.6610.5110", "RL.6610.7209", "RL.6620.5110", "RL.6621.5110", "RL.6650.5110", "RL.6655.5110",
        "RL.6646.5110", "RL.6646.7209", "RL.6620.7277", "RFN.3102.5159", "RFN.3103.5159", "RFN.3104.5159",
        "RP.1357.5159", "RL.6690.5110", "RL.6690.7252", "FS.210041.6121", "FS.210011.6132", "FS.210091.6121",
        "FS.210401.6121", "FS.22000.6128", "FS.21013.6123", "FS.21061.6123", "CAHD.70040.6226",
        "CAHD.7005.6121", "FS.21035.6121", "OEA.21144.6199", "OEA.21156.6121", "OA.3010.551",
        "WCAD.27002.60850", "WCAD.27002.5017", "WCAD.2700510.62020", "OA.3010.511", "RL.6601.5110",
        "QCL.1717.5312", "QCL.1717.5412", "FS.21010.6121", "WCAD.27002.50260", "WCAD.2700510.60850",
        "WCAD.2700520.60850", "OEA.21085.6228", "RFN.3102.5157", "RP.1357.5157",
    }  # fmt: skip
    assert {f"AW:{a}" for a in aw} <= refs


def test_the_stunting_count_is_labelled_faostat_and_kept_apart_from_the_jme_rate() -> None:
    """OV-18: ZHE grouped FS 210250 with the UNICEF JME rate; they are different publishers and units."""
    e = series.load().resolve("food_security.stunting_count")
    assert e.series_id == "faostat.fs.210250.6132" and e.source_id == "faostat"
    assert e.source_unit == "million No" and "not taken from the JME SDMX feed" in (e.note or "")


def test_an_alias_resolves_to_the_canonical_series_itself() -> None:
    reg = series.load()
    by_alias = reg.resolve("agriculture.context.pou")
    assert by_alias is reg.resolve("food_security.pou") is reg.resolve("faostat.fs.210041.6121")
    with pytest.raises(series.SeriesRegisterError, match="neither a series id nor an alias"):
        reg.resolve("food_security.nothing")


# -- planted breaches ------------------------------------------------------------------------------


def test_a_series_registered_twice_is_refused(tmp_path: Path) -> None:
    d = _copy_register(tmp_path)

    def plant(r: dict) -> None:
        r["series"].append(dict(_entry(r, "faostat.fs.210041.6121"), aliases=[], upstream=[]))

    _edit(d / "faostat-fs.yaml", plant)
    with pytest.raises(series.SeriesRegisterError) as exc:
        series.load(d)
    msg = str(exc.value)
    assert "faostat.fs.210041.6121 is defined twice" in msg and "same identity" in msg


def test_a_series_id_reused_in_another_domain_file_is_refused(tmp_path: Path) -> None:
    d = _copy_register(tmp_path)
    data = yaml.safe_load((d / "faostat-fs.yaml").read_text(encoding="utf-8"))
    copy = dict(_entry(data, "faostat.fs.210041.6121"), aliases=[], upstream=[])
    _edit(d / "faostat-rl.yaml", lambda r: r["series"].append(copy))
    with pytest.raises(series.SeriesRegisterError) as exc:
        series.load(d)
    msg = str(exc.value)
    assert "should be faostat.rl.210041.6121" in msg and "is defined twice (also in faostat-fs.yaml)" in msg


def test_the_same_facts_under_another_name_are_refused(tmp_path: Path) -> None:
    d = _copy_register(tmp_path)

    def plant(r: dict) -> None:
        r["series"].append(
            dict(_entry(r, "faostat.rl.6601.5110"), series_id="faostat.rl.land", aliases=[], upstream=[])
        )

    _edit(d / "faostat-rl.yaml", plant)
    with pytest.raises(series.SeriesRegisterError) as exc:
        series.load(d)
    assert "faostat.rl.land should be faostat.rl.6601.5110" in str(exc.value)
    assert "has the same identity as faostat.rl.6601.5110" in str(exc.value)


def test_an_alias_naming_two_series_is_refused(tmp_path: Path) -> None:
    d = _copy_register(tmp_path)
    _edit(
        d / "faostat-rl.yaml",
        lambda r: _entry(r, "faostat.rl.6601.5110")["aliases"].append("food_security.pou"),
    )
    with pytest.raises(series.SeriesRegisterError, match=r"alias food_security\.pou points at both"):
        series.load(d)


def test_an_alias_that_is_a_series_id_is_refused(tmp_path: Path) -> None:
    d = _copy_register(tmp_path)
    _edit(
        d / "faostat-rl.yaml",
        lambda r: _entry(r, "faostat.rl.6601.5110")["aliases"].append("faostat.fs.210041.6121"),
    )
    with pytest.raises(series.SeriesRegisterError):  # the schema refuses the shape before the rule runs
        series.load(d)
    reg = series.load()
    entries = list(reg.entries)
    first = entries[0]
    entries[0] = type(first)(**{**first.__dict__, "aliases": (*first.aliases, entries[1].series_id)})
    assert any("is also a series id" in p for p in series.identity_problems(entries))


def test_an_upstream_identifier_replaced_twice_is_refused(tmp_path: Path) -> None:
    d = _copy_register(tmp_path)
    _edit(
        d / "faostat-rl.yaml",
        lambda r: _entry(r, "faostat.rl.6601.5110")["upstream"].append("ZHE:pou_3yr_pct"),
    )
    with pytest.raises(series.SeriesRegisterError, match="upstream ZHE:pou_3yr_pct is replaced by both"):
        series.load(d)


def test_an_unknown_overlap_row_or_domain_is_refused(tmp_path: Path) -> None:
    d = _copy_register(tmp_path)
    _edit(d / "faostat-rl.yaml", lambda r: _entry(r, "faostat.rl.6601.5110").update(overlap="OV-99"))
    with pytest.raises(series.SeriesRegisterError, match="OV-99, which is not in the overlap matrix"):
        series.load(d)
    d2 = _copy_register(tmp_path / "b")
    _edit(d2 / "faostat-rp.yaml", lambda r: r.update(domain="XX"))
    with pytest.raises(series.SeriesRegisterError, match=r"domain XX is not in config/sources\.yaml"):
        series.load(d2)


def test_a_domain_split_across_two_files_is_refused(tmp_path: Path) -> None:
    d = _copy_register(tmp_path)
    shutil.copyfile(d / "faostat-rp.yaml", d / "faostat-rp-again.yaml")
    with pytest.raises(series.SeriesRegisterError, match="RP is already registered in"):
        series.load(d)


def test_unknown_fields_are_refused_by_the_schema(tmp_path: Path) -> None:
    d = _copy_register(tmp_path)
    _edit(d / "faostat-rp.yaml", lambda r: r["series"][0].update(colour="red"))
    with pytest.raises(series.SeriesRegisterError, match="colour"):
        series.load(d)


def test_a_release_block_cannot_override_identity(tmp_path: Path) -> None:
    """Release fields never replace the codes the series_id is derived from."""
    d = _copy_register(tmp_path)
    _edit(
        d / "faostat-qcl.yaml",
        lambda r: _entry(r, "faostat.qcl.1717.5510")["release"].update(element={"code": "5312"}),
    )
    with pytest.raises(series.SeriesRegisterError, match="element"):
        series.load(d)
    d2 = _copy_register(tmp_path / "b")
    _edit(d2 / "faostat-qcl.yaml", lambda r: r["release_defaults"].update(item={"code": "15"}))
    with pytest.raises(series.SeriesRegisterError, match="release_defaults"):
        series.load(d2)


def test_a_bound_cannot_be_the_series_own_element() -> None:
    entries = list(series.load().entries)
    i = next(i for i, e in enumerate(entries) if e.bounds)
    e = entries[i]
    entries[i] = type(e)(**{**e.__dict__, "bounds": {**e.bounds, "lower": e.element}})
    assert any("names its own element as a bound" in p for p in series.identity_problems(entries))


# -- release selection ------------------------------------------------------------------------------


def test_release_selection_rebuilds_the_m1_series_definition() -> None:
    """The real release's only series is defined once, in the register, with the M1-09 wording."""
    cfg = yaml.safe_load(
        (REPO / "config" / "releases" / "2026-12-qcl-cereals-1.yaml").read_text(encoding="utf-8")
    )
    assert cfg["series"] == ["faostat.qcl.1717.5510"]
    raw = series.release_series(series.load(), cfg["series"])
    (sd,) = series_defs(raw).values()
    rec = sd.record
    assert sd.source_unit == "t" and rec["series_id"] == "faostat.qcl.1717.5510"
    assert list(rec)[:2] == ["series_id", "provenance_class"]
    assert rec["label"] == {"en": "Cereal production", "fr": "Production de céréales"}
    assert rec["item"] == {"code": "1717", "taxonomy": "faostat_item"}  # labels come from the code lists
    assert rec["unit"] == {"code": "t", "label": {"en": "tonnes", "fr": "tonnes"}, "multiplier": 1}
    assert rec["period_frequency"] == "annual" and rec["display_precision"] == 0
    assert "aliases" not in rec and "modules" not in rec  # register fields stay out of the contract


def test_release_selection_refuses_a_series_named_twice_or_not_ready(tmp_path: Path) -> None:
    reg = series.load()
    with pytest.raises(series.SeriesRegisterError, match="already selects"):
        series.release_series(reg, ["faostat.qcl.1717.5510", "agriculture.production.cereals"])
    d = _copy_register(tmp_path)
    _edit(d / "faostat-fs.yaml", lambda r: _entry(r, "faostat.fs.210091F.6121").pop("release"))
    with pytest.raises(series.SeriesRegisterError, match="not release-ready"):
        series.release_series(series.load(d), ["faostat.fs.210091F.6121"])


def test_a_release_ready_entry_needs_a_definition_and_a_known_unit(tmp_path: Path) -> None:
    d = _copy_register(tmp_path)

    def strip(r: dict) -> None:
        r.pop("definition_template")
        _entry(r, "faostat.rl.6620.5110")["release"]["label"] = {"en": "x", "fr": "x"}

    _edit(d / "faostat-rl.yaml", strip)

    def bare_cp(r: dict) -> None:
        r.pop("definition_template")
        e = _entry(r, "faostat.cp.23013.6125")
        e.pop("unit_kind")
        e["release"] = {"label": {"en": "x", "fr": "x"}}

    _edit(d / "faostat-cp.yaml", bare_cp)
    with pytest.raises(series.SeriesRegisterError) as exc:
        series.load(d)
    text = str(exc.value)
    assert "faostat.rl.6620.5110 has no definition and its file no definition_template" in text
    assert "faostat.cp.23013.6125 has no definition" in text and "unit '' is not in config/units.yaml" in text
    assert "faostat.cp.23013.6125 needs a unit_kind" in text


def test_a_definition_template_with_an_unknown_placeholder_is_refused(tmp_path: Path) -> None:
    d = _copy_register(tmp_path)
    _edit(d / "faostat-rl.yaml", lambda r: r["definition_template"].update(en="Item {item_name}."))
    with pytest.raises(series.SeriesRegisterError, match="definition_template en has an unknown placeholder"):
        series.load(d)


def test_release_selection_takes_unit_and_precision_from_the_units_register() -> None:
    entry = series.release_series(series.load(), ["faostat.rl.6620.5110"])["series"][0]
    assert entry["source_unit"] == "1000 ha"
    assert entry["unit"] == {
        "code": "1000 ha",
        "label": {"en": "thousand hectares", "fr": "milliers d\u2019hectares"},
        "multiplier": 1000,
    }
    assert entry["display_precision"] == 1
    assert set(entry["definition"]) == {"template"}


def test_definition_text_keeps_french_no_break_spaces() -> None:
    entry = {
        "item": {"code": "56", "label": {"en": "Maize  (corn)", "fr": "Maïs"}},
        "element": {"code": "5510", "label": {"en": "Production", "fr": "Production"}},
        "definition": {
            "template": {"en": "Item\n  {item_label} ({item}).", "fr": "Produit «\u00a0{item_label}\u00a0»."}
        },
    }
    series.definition_text(entry)
    assert entry["definition"] == {"en": "Item Maize (corn) (56).", "fr": "Produit «\u00a0Maïs\u00a0»."}


def test_release_selection_carries_bounds_with_their_type(tmp_path: Path) -> None:
    d = _copy_register(tmp_path)
    ready = {
        "label": {"en": "x", "fr": "x"},
        "definition": {"en": "x", "fr": "x"},
        "unit": {"code": "%"},
        "display_precision": 1,
    }
    _edit(d / "faostat-fs.yaml", lambda r: _entry(r, "faostat.fs.210091.6121").update(release=ready))
    [entry] = series.release_series(series.load(d), ["faostat.fs.210091.6121"])["series"]
    assert entry["bounds"] == {"lower": "61211", "upper": "61212", "type": "confidence_interval"}
    assert entry["uncertainty_type"] == "confidence_interval"


def test_release_selection_carries_fixed_dimensions(tmp_path: Path) -> None:
    d = _copy_register(tmp_path)
    ready = {"label": {"en": "x", "fr": "x"}, "definition": {"en": "x", "fr": "x"}}
    sid = "faostat.oea.21156.6121.sex-1.source-3043"
    _edit(
        d / "faostat-oea.yaml",
        lambda r: _entry(r, sid).update(
            release=ready, period_limit={"last_year": 2024, "basis": "test", "verified": True}
        ),
    )
    (entry,) = series.release_series(series.load(d), [sid])["series"]
    assert entry["dimensions"] == [{"name": "sex", "values": ["1"]}, {"name": "source", "values": ["3043"]}]
    (sd,) = series_defs(
        {"series": [{**entry, "provenance_class": "faostat", "source_id": "faostat"}]}
    ).values()
    assert sd.dims == (("sex", "1"), ("source", "3043")) and sd.series_id == sid


def test_a_real_release_config_may_not_define_series_inline(tmp_path: Path) -> None:
    from agrinexus import inputs

    cfg = yaml.safe_load(
        (REPO / "config" / "releases" / "2026-12-qcl-cereals-1.yaml").read_text(encoding="utf-8")
    )
    cfg["series"] = {"defaults": {}, "series": []}
    p = tmp_path / "r.yaml"
    p.write_text(yaml.safe_dump(cfg), encoding="utf-8")
    with pytest.raises(inputs.InputError, match="must list series ids or aliases"):
        inputs.build_real_release(p, tmp_path / "out", tmp_path / "data")


def test_a_release_must_list_the_domains_of_its_series(tmp_path: Path) -> None:
    from agrinexus import inputs

    d = _copy_register(tmp_path)
    ready = {"label": {"en": "x", "fr": "x"}, "definition": {"en": "x", "fr": "x"}, "unit": {"code": "%"}}
    _edit(
        d / "faostat-fs.yaml",
        lambda r: _entry(r, "faostat.fs.210041.6121").update(release={**ready, "display_precision": 1}),
    )
    cfg = yaml.safe_load(
        (REPO / "config" / "releases" / "2026-12-qcl-cereals-1.yaml").read_text(encoding="utf-8")
    )
    cfg["series"] = ["faostat.qcl.1717.5510", "food_security.pou"]
    p = tmp_path / "r.yaml"
    p.write_text(yaml.safe_dump(cfg), encoding="utf-8")
    with pytest.raises(inputs.InputError, match=r"series from \['FS'\] need those domains listed"):
        inputs.build_real_release(p, tmp_path / "out", tmp_path / "data", series_dir=d)


# -- verification against archives --------------------------------------------------------------------


def _fixture_data(tmp: Path, *domains: str) -> Path:
    data_dir, inbox = tmp / "data", tmp / "inbox"
    inbox.mkdir(parents=True)
    for domain in domains:
        archive = fixture_zip(tmp, domain)
        shutil.copyfile(archive, inbox / archive.name)
        faostat.import_local(registry.faostat(), domain, inbox, data_dir)
    return data_dir


def _register(tmp: Path, entries: dict[str, list[dict]]) -> series.Register:
    d = tmp / "reg"
    d.mkdir()
    for domain, items in entries.items():
        body = {"source_id": "faostat", "domain": domain, "series": items}
        (d / f"{domain.lower()}.yaml").write_text(yaml.safe_dump(body, sort_keys=False), encoding="utf-8")
    return series.load(d)


def _e(domain: str, item: str, element: str, unit: str, period: str, **extra) -> dict:
    return {
        "series_id": series.canonical_id("faostat", domain, item, element),
        "item": item,
        "element": element,
        "source_unit": unit,
        "period_frequency": period,
        "modules": ["agriculture"],
        "aliases": [],
        "upstream": [],
        **extra,
    }


def test_verify_reports_codes_units_and_periods_from_the_archive(tmp_path: Path) -> None:
    data_dir = _fixture_data(tmp_path, "QCL", "FS")
    reg = _register(
        tmp_path,
        {
            "QCL": [_e("QCL", "56", "5510", "t", "annual")],
            "FS": [_e("FS", "210041", "6121", "%", "multi_year")],
        },
    )
    report = series.verify(reg, data_dir)
    assert report["problems"] == []
    assert set(report["archives"]) == {"QCL", "FS"}
    maize = next(s for s in report["series"] if s["series_id"] == "faostat.qcl.56.5510")
    assert maize["item_label"] == "Maize (corn)" and maize["units"] == ["t"] and maize["rows"] > 0
    pou = next(s for s in report["series"] if s["series_id"] == "faostat.fs.210041.6121")
    assert "-" in pou["last_period"]


def test_verify_reports_a_wrong_unit_period_or_missing_code(tmp_path: Path) -> None:
    data_dir = _fixture_data(tmp_path, "QCL", "FS")
    reg = _register(
        tmp_path,
        {
            "QCL": [_e("QCL", "56", "5510", "1000 t", "annual"), _e("QCL", "99999", "5510", "t", "annual")],
            "FS": [_e("FS", "210041", "6121", "%", "annual")],
        },
    )
    problems = series.verify(reg, data_dir)["problems"]
    assert any(p == "faostat.qcl.56.5510: units ['t'] differ from the registered '1000 t'" for p in problems)
    assert any(
        p.startswith("faostat.qcl.99999.5510: item 99999 is not in the Item Code code list") for p in problems
    )
    assert any(p.startswith("faostat.qcl.99999.5510: no rows") for p in problems)
    assert any("faostat.fs.210041.6121" in p and "do not read as annual" in p for p in problems)


def test_verify_reads_the_items_of_an_archive_without_an_item_list(tmp_path: Path) -> None:
    """ET has no ItemCodes.csv: Months Code is the item and its labels come from the data file (M4-01)."""
    data_dir = _fixture_data(tmp_path, "ET")
    reg = _register(
        tmp_path,
        {"ET": [_e("ET", "7020", "7271", "°C", "annual"), _e("ET", "7099", "7271", "°C", "annual")]},
    )
    report = series.verify(reg, data_dir)
    year = next(s for s in report["series"] if s["series_id"] == "faostat.et.7020.7271")
    assert year["item_label"] == "Meteorological year" and year["rows"] == 3
    assert (year["first_period"], year["last_period"]) == ("2022", "2024")
    assert report["problems"] == [
        "faostat.et.7099.7271: item 7099 is not in the Months Code code list",
        "faostat.et.7099.7271: no rows in the data file",
    ]


def test_verify_needs_a_fetched_archive(tmp_path: Path) -> None:
    reg = _register(tmp_path, {"QCL": [_e("QCL", "56", "5510", "t", "annual")]})
    with pytest.raises(series.SeriesRegisterError, match="agrinexus fetch faostat --domain QCL"):
        series.verify(reg, tmp_path / "empty")


def test_committed_verification_report_matches_the_register() -> None:
    """docs/registry holds the runs of `agrinexus series --verify` behind the overlap-matrix statuses:
    the 2026-12-10 run of every M2 domain, and one per domain added since (TCL, M3-03)."""
    verified: set[str] = set()
    for path in sorted((REPO / "docs" / "registry").glob("*-verification*.json")):
        report = json.loads(path.read_text(encoding="utf-8"))
        assert report["problems"] == [], path.name
        verified |= {s["series_id"] for s in report["series"]}
    assert verified == {e.series_id for e in series.load().entries}


# -- command line -----------------------------------------------------------------------------------


def test_cli_series_checks_the_register(capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["series"]) == 0
    out = json.loads(capsys.readouterr().out)
    assert out["status"] == "ok" and out["counts"]["series"] == 229


def test_cli_series_verify_without_archives_is_a_source_problem(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main(["series", "--verify", "--domain", "RP", "--data-dir", str(tmp_path)]) == 3
    assert "agrinexus fetch faostat --domain RP" in json.loads(capsys.readouterr().out)["reason"]


def test_verify_refuses_a_key_column_that_varies_inside_a_series() -> None:
    """OEA publishes total, male, and female rows: a series must fix the sex it holds (R-DATA-06)."""
    import polars as pl

    rows = {
        "Area Code": ["1", "1", "1"],
        "Indicator Code": ["21144"] * 3,
        "Element Code": ["6199"] * 3,
        "Sex Code": ["1", "2", "3"],
        "Source Code": ["3043"] * 3,
        "Year": ["2020"] * 3,
        "Unit": ["1000 No"] * 3,
    }
    df = pl.DataFrame(rows)
    codes = ({"21144": "Employment"}, {"6199": "Value"})

    def check(dimensions: tuple[tuple[str, str], ...]) -> list[str]:
        e = series.Entry(
            "faostat", "OEA", series.canonical_id("faostat", "OEA", "21144", "6199", dimensions), "21144",
            "6199", dimensions, "1000 No", "annual", ("agriculture",), (), (), "t.yaml",
        )  # fmt: skip
        problems: list[str] = []
        series._verify_one(e, df, "Indicator Code", "Year", *codes, problems)
        return problems

    loose = check((("source", "3043"),))
    assert any("Sex Code takes 3 values" in p for p in loose)
    assert any("2 rows repeat an area and period" in p for p in loose)
    assert check((("sex", "1"), ("source", "3043"))) == []


def test_harmonise_and_register_derive_the_same_ids() -> None:
    from agrinexus import harmonise

    for e in series.load().entries:
        if not e.dimensions:
            assert harmonise.canonical_id(e.source_id, e.domain, e.item, e.element) == e.series_id


def test_release_definitions_must_use_the_derived_id() -> None:
    """Fixture and real releases alike: a FAOSTAT series is named by its codes."""
    raw = yaml.safe_load((REPO / "fixtures" / "release" / "series.yaml").read_text(encoding="utf-8"))
    assert series_defs(raw)  # the fixture definitions comply
    raw["series"][0]["series_id"] = "faostat.qcl.maize.production"
    with pytest.raises(ValueError, match=r"should be faostat\.qcl\.56\.5510"):
        series_defs(raw)
