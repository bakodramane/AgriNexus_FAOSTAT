"""Geography crosswalk and release geometry (R-DATA-05, R-DATA-07, R-STAT-05).

FAOSTAT area code -> UN M49 (from the FAOSTAT area code list) -> Natural Earth feature (ISO_N3_EH, with
the overrides in ``config/geography.yaml``). Joins are made on codes only, never on names.

- Areas with codes of 5000 and above, the configured aggregates below 5000 (351 China, 420
  Sub-Saharan Africa), and areas whose M49 code is a UN region are aggregates: never drawn.
- Historical areas (USSR, Yugoslav SFR, and so on) keep their rows and successors but no boundary.
- Every other area is a reporting area of type ``country``; the type implies no view on status.
- Natural Earth features that match no area are drawn as "no data"; the configured breakaway and
  disputed areas are drawn on top, hatched and with no value.

Ported from AgriWorld ``pipelines/agriworld_pipeline/transformation/geography.py`` (ee36c4a):
``classify_area``, ``M49_AGGREGATE_CODES``, and the matching in ``build_geometry``. Differences:
shapely is not needed (features of one area stay separate features with the same ``geo_id`` instead of
being merged), coordinates are rounded with a per-ring fallback so that small islands survive, and the
French labels come from FAOSTAT's own code lists.
"""

from __future__ import annotations

import json
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml

from agrinexus import registry
from agrinexus.harmonise import Issues
from agrinexus.labels import CodeList
from agrinexus.parse import is_m49_variant

# UN M49 codes of geographical regions and groupings (never individual reporting areas). AgriWorld.
M49_AGGREGATE_CODES = frozenset(
    {
        "001", "002", "005", "009", "011", "013", "014", "015", "017", "018", "019", "021", "029", "030",
        "034", "035", "039", "053", "054", "057", "061", "142", "143", "145", "150", "151", "154", "155",
        "202", "419",
    }
)  # fmt: skip
NE_NO_CODE = "-99"


class GeographyError(ValueError):
    """``config/geography.yaml`` is malformed."""


@dataclass(frozen=True)
class GeoConfig:
    boundary: dict[str, Any]
    m49_overrides: dict[str, str]
    disputed_overlay: tuple[str, ...]
    aggregate_areas: dict[str, dict[str, Any]]
    historical_areas: dict[str, dict[str, Any]]
    boundary_notes: dict[str, dict[str, str]] = field(default_factory=dict)

    @property
    def geometry_id(self) -> str:
        return str(self.boundary["geometry_id"])


def load_config(path: Path = registry.CONFIG_DIR / "geography.yaml") -> GeoConfig:
    raw = yaml.safe_load(path.read_text(encoding="utf-8"))
    try:
        cfg = GeoConfig(
            boundary=dict(raw["boundary"]),
            m49_overrides={str(k): str(v).zfill(3) for k, v in (raw.get("m49_overrides") or {}).items()},
            disputed_overlay=tuple(str(x) for x in raw.get("disputed_overlay") or []),
            aggregate_areas={str(k): dict(v) for k, v in (raw.get("aggregate_areas") or {}).items()},
            historical_areas={str(k): dict(v) for k, v in (raw.get("historical_areas") or {}).items()},
            boundary_notes={str(k): dict(v) for k, v in (raw.get("boundary_notes") or {}).items()},
        )
    except (KeyError, TypeError, AttributeError) as exc:
        raise GeographyError(f"{path} is malformed: {exc}") from exc
    for key in ("geometry_id", "vintage", "resolution", "licence_id", "countries_url", "disputed_url"):
        if not cfg.boundary.get(key):
            raise GeographyError(f"{path}: boundary.{key} is required")
    for key in ("attribution", "disclaimer"):
        text = cfg.boundary.get(key) or {}
        if not (text.get("en") and text.get("fr")):
            raise GeographyError(f"{path}: boundary.{key} needs en and fr")
    overlap = set(cfg.aggregate_areas) & set(cfg.historical_areas)
    if overlap:
        raise GeographyError(f"{path}: areas both aggregate and historical: {sorted(overlap)}")
    return cfg


# -- classification ----------------------------------------------------------------------------------


def classify(code: str, m49: str | None, cfg: GeoConfig) -> str:
    """``aggregate``, ``historical``, or ``country`` (a reporting area; no view on status)."""
    if code in cfg.aggregate_areas or int(code) >= 5000 or (m49 or "") in M49_AGGREGATE_CODES:
        return "aggregate"
    if code in cfg.historical_areas:
        return "historical"
    return "country"


@dataclass(frozen=True)
class AreaList:
    """One domain's area code lists, with the edition they come from."""

    domain: str
    edition: str
    en: CodeList
    fr: CodeList


def merge_area_lists(lists: Sequence[AreaList], issues: Issues) -> tuple[CodeList, CodeList]:
    """One area table for a release built from several domains (R-DATA-07, M2-02, D-33).

    Areas are joined on the FAOSTAT area code, never on names. Every domain must give an area the same
    M49 code (or none); a disagreement is an error, so no two areas are silently made one. Labels may
    differ between editions (FAO renames areas and corrects truncated French labels); the label of the
    newest edition is used (ties: the order of the release's domains) and every difference is listed
    as a warning.
    """
    order = {a.domain: i for i, a in enumerate(lists)}
    newest_first = sorted(lists, key=lambda a: (a.edition, -order[a.domain]), reverse=True)
    en: dict[str, str] = {}
    fr: dict[str, str] = {}
    m49: dict[str, str | None] = {}
    source: dict[str, str] = {}
    for a in newest_first:
        for code, label in a.en.labels.items():
            code_m49 = a.en.m49.get(code)
            if code not in source:
                en[code], fr[code], m49[code], source[code] = (
                    label,
                    a.fr.labels.get(code, ""),
                    code_m49,
                    a.domain,
                )
                continue
            if code_m49 != m49[code]:
                issues.error(
                    "area_m49_conflict",
                    "Two domains give one FAOSTAT area code different M49 codes.",
                    f"{code}: {source[code]} {m49[code]} vs {a.domain} {code_m49}",
                )
            for lang, chosen, other in (("en", en[code], label), ("fr", fr[code], a.fr.labels.get(code, ""))):
                if chosen != other:
                    issues.warning(
                        "area_label_differs",
                        "Domains label an area differently; the newest edition's label is used.",
                        f"{code} {lang}: {a.domain} {other!r} -> {source[code]} {chosen!r}",
                    )
    codes = sorted(en, key=int)
    fr_out = {c: fr[c] for c in codes if fr[c]}
    return (
        CodeList({c: en[c] for c in codes}, {c: m49[c] for c in codes}),
        CodeList(fr_out, {c: m49[c] for c in fr_out}),
    )


def area_entries(en: CodeList, fr: CodeList, cfg: GeoConfig, issues: Issues) -> list[dict[str, Any]]:
    """Geography entries (the ``geographies.yaml`` shape read by ``harmonise.geography_table``)."""
    entries: list[dict[str, Any]] = []
    geo_ids: dict[str, str] = {}
    types: dict[str, str] = {}
    for code in sorted(en.labels, key=int):
        m49 = en.m49.get(code)
        geo_type = classify(code, m49, cfg)
        types[code] = geo_type
        if is_m49_variant(m49) and geo_type != "aggregate":
            issues.error(
                "m49_variant_on_area",
                "A regional M49 variant (such as 002.03) is given to a non-aggregate.",
                code,
            )
            continue
        label_fr = fr.labels.get(code)
        if not label_fr:
            issues.error("missing_french_label", "An area has no French label in the code list.", code)
            continue
        if fr.m49.get(code) != m49:
            issues.error(
                "m49_language_mismatch", "English and French code lists give different M49 codes.", code
            )
            continue
        geo_id = f"fao:{code}" if geo_type == "aggregate" or not m49 else f"m49:{m49}"
        if geo_id in geo_ids.values():
            issues.error("duplicate_geo_id", "Two areas would share one geo_id.", f"{geo_id} ({code})")
            continue
        geo_ids[code] = geo_id
        entries.append(
            {
                "faostat_area": code,
                "geo_id": geo_id,
                "iso3": None,
                "m49": m49 if geo_type != "aggregate" else None,
                "label": {"en": en.labels[code], "fr": label_fr},
                "geo_type": geo_type,
                "parent_geo_ids": [],
                "successor_geo_ids": [],
                "boundary": None,
                "mapping_status": {
                    "aggregate": "not_mappable_aggregate",
                    "historical": "historical",
                }.get(geo_type, "no_geometry"),
            }
        )
    for code, spec in cfg.historical_areas.items():
        if code not in geo_ids:
            issues.skip(
                "configured_area_absent", "A configured area is not in this domain's code list.", code
            )
            continue
        entry = next(e for e in entries if e["faostat_area"] == code)
        succ = []
        for s in spec.get("successors") or []:
            if str(s) in geo_ids:
                succ.append(geo_ids[str(s)])
            else:
                issues.warning(
                    "successor_absent", "A successor area is not in this domain's code list.", f"{code}->{s}"
                )
        entry["successor_geo_ids"] = sorted(set(succ))
    for code in cfg.aggregate_areas:
        if code not in geo_ids:
            issues.skip(
                "configured_area_absent", "A configured area is not in this domain's code list.", code
            )
    return entries


def check_historical_years(
    observations: Sequence[Mapping[str, Any]],
    periods: Mapping[str, Mapping[str, Any]],
    entries: Sequence[Mapping[str, Any]],
    cfg: GeoConfig,
    issues: Issues,
) -> None:
    """A historical area with data after its configured last year means the config is out of date."""
    last = {
        e["geo_id"]: int(cfg.historical_areas[e["faostat_area"]]["last_year"])
        for e in entries
        if e["faostat_area"] in cfg.historical_areas
    }
    for o in observations:
        year = int(periods[o["period_id"]]["start"][:4])
        if o["geo_id"] in last and year > last[o["geo_id"]]:
            issues.warning(
                "historical_area_after_last_year",
                "A historical area has data after its configured last year.",
                f"{o['geo_id']}:{year}",
            )


# -- geometry ----------------------------------------------------------------------------------------


def _round_ring(ring: Sequence[Sequence[float]], precision: int) -> list[list[float]] | None:
    """Round a closed ring, dropping repeated points; try finer precision before giving up."""
    for p in (precision, precision + 1, precision + 2, precision + 3):
        out: list[list[float]] = []
        for x, y, *_ in ring:
            pt = [round(float(x), p), round(float(y), p)]
            if not out or pt != out[-1]:
                out.append(pt)
        if out[0] != out[-1]:
            out.append(out[0])
        if len({tuple(pt) for pt in out}) >= 3 and len(out) >= 4:
            return out
    return None


def round_geometry(geom: Mapping[str, Any], precision: int) -> dict[str, Any] | None:
    """Round a Polygon or MultiPolygon. Holes that collapse are dropped; so are polygons whose shell does."""
    if geom["type"] == "Polygon":
        polygons = [geom["coordinates"]]
    elif geom["type"] == "MultiPolygon":
        polygons = geom["coordinates"]
    else:
        raise GeographyError(f"unsupported geometry type {geom['type']}")
    out = []
    for rings in polygons:
        shell = _round_ring(rings[0], precision)
        if shell is None:
            continue
        holes = [h for h in (_round_ring(r, precision) for r in rings[1:]) if h is not None]
        out.append([shell, *holes])
    if not out:
        return None
    if len(out) == 1:
        return {"type": "Polygon", "coordinates": out[0]}
    return {"type": "MultiPolygon", "coordinates": out}


def _names(props: Mapping[str, Any], *keys: str) -> dict[str, str] | None:
    en = next((props.get(k) for k in keys if props.get(k)), None)
    fr = props.get("NAME_FR") or en
    return {"en": str(en), "fr": str(fr)} if en else None


def _label_point(props: Mapping[str, Any]) -> list[float] | None:
    x, y = props.get("LABEL_X"), props.get("LABEL_Y")
    if isinstance(x, (int, float)) and isinstance(y, (int, float)):
        return [round(float(x), 3), round(float(y), 3)]
    return None


@dataclass
class GeometryBuild:
    collection: dict[str, Any]
    feature_mapping: list[dict[str, Any]]
    mapped: dict[str, str]  # geo_id -> iso3 (or "" when Natural Earth gives none)
    report: dict[str, Any]


def build_geometry(
    countries: Mapping[str, Any],
    disputed: Mapping[str, Any],
    entries: Sequence[Mapping[str, Any]],
    cfg: GeoConfig,
    issues: Issues,
) -> GeometryBuild:
    precision = int(cfg.boundary.get("coordinate_precision", 2))
    by_m49 = {e["m49"]: e for e in entries if e["geo_type"] == "country" and e["m49"]}
    features: list[dict[str, Any]] = []
    mapping: list[dict[str, Any]] = []
    mapped: dict[str, str] = {}
    unexpected: list[str] = []
    seen_ids: set[str] = set()

    for feat in countries.get("features") or []:
        p = feat["properties"]
        a3 = str(p.get("ADM0_A3") or "")
        fid = f"ne:{a3}"
        if not a3 or fid in seen_ids:
            issues.error("bad_boundary_feature", "A boundary feature has no or a repeated ADM0_A3.", fid)
            continue
        seen_ids.add(fid)
        iso_n3 = str(p.get("ISO_N3_EH") or NE_NO_CODE)
        m49 = cfg.m49_overrides.get(a3) or (iso_n3.zfill(3) if iso_n3 != NE_NO_CODE else None)
        entry = by_m49.get(m49) if m49 else None
        geom = round_geometry(feat["geometry"], precision)
        if geom is None:
            issues.error("collapsed_boundary", "A boundary feature has no ring left after rounding.", fid)
            continue
        props: dict[str, Any] = {"geo_id": None, "treatment": "no_data"}
        if entry is not None:
            props.update(geo_id=entry["geo_id"], treatment="value")
            iso3 = str(p.get("ISO_A3_EH") or NE_NO_CODE)
            if a3 not in cfg.m49_overrides:
                mapped[entry["geo_id"]] = iso3 if iso3 != NE_NO_CODE else ""
            else:
                mapped.setdefault(entry["geo_id"], "")
        else:
            props["name"] = _names(p, "NAME_EN", "ADMIN")
            unexpected.append(f"{a3} ({p.get('ADMIN') or p.get('NAME_EN')}, M49 {m49})")
        if (point := _label_point(p)) is not None:
            props["label_point"] = point
        features.append({"type": "Feature", "id": fid, "properties": props, "geometry": geom})
        mapping.append({"feature_id": fid, "geo_id": props["geo_id"], "treatment": props["treatment"]})

    wanted = set(cfg.disputed_overlay)
    found: set[str] = set()
    for feat in disputed.get("features") or []:
        p = feat["properties"]
        name = str(p.get("BRK_NAME") or "")
        if name not in wanted:
            continue
        fid = f"ne-brk:{p.get('BRK_A3') or name}"
        if fid in seen_ids:
            issues.error("bad_boundary_feature", "A disputed feature id is repeated.", fid)
            continue
        seen_ids.add(fid)
        found.add(name)
        geom = round_geometry(feat["geometry"], precision)
        if geom is None:
            issues.error("collapsed_boundary", "A boundary feature has no ring left after rounding.", fid)
            continue
        props = {"geo_id": None, "treatment": "disputed_no_value", "name": _names(p, "NAME_EN", "BRK_NAME")}
        features.append({"type": "Feature", "id": fid, "properties": props, "geometry": geom})
        mapping.append({"feature_id": fid, "geo_id": None, "treatment": "disputed_no_value"})

    for name in sorted(wanted - found):
        issues.error("disputed_area_absent", "A configured disputed area is not in the boundary file.", name)
    for item in unexpected:
        issues.skip(
            "boundary_feature_without_area",
            "A boundary feature matches no area of the domain; it is drawn in the no-data style.",
            item,
        )
    unmapped = sorted(
        f"{e['faostat_area']} {e['label']['en']}"
        for e in entries
        if e["geo_type"] == "country" and e["geo_id"] not in mapped
    )
    order = {"value": 0, "no_data": 1, "disputed_no_value": 2}  # overlay drawn last
    features.sort(key=lambda f: (order[f["properties"]["treatment"]], f["id"]))
    mapping.sort(key=lambda m: m["feature_id"])
    report = {
        "features": len(features),
        "mapped_geographies": len(mapped),
        "no_data_features": sum(1 for m in mapping if m["treatment"] == "no_data"),
        "disputed_features": len(found),
        "areas_without_polygon": unmapped,
    }
    return GeometryBuild(
        collection={"type": "FeatureCollection", "features": features},
        feature_mapping=mapping,
        mapped=mapped,
        report=report,
    )


def apply_geometry(entries: list[dict[str, Any]], build: GeometryBuild, cfg: GeoConfig) -> None:
    """Mark mapped areas with their boundary and ISO3 code (from Natural Earth's ISO_A3_EH)."""
    for e in entries:
        if e["geo_id"] in build.mapped:
            e["boundary"] = {"boundary_id": cfg.geometry_id, "vintage": str(cfg.boundary["vintage"])}
            e["mapping_status"] = "mapped"
            e["iso3"] = build.mapped[e["geo_id"]] or None


def geometry_record(cfg: GeoConfig, build: GeometryBuild, checksum: str) -> dict[str, Any]:
    """Contract ``Geometry``. ``checksum`` is the SHA-256 of the published boundary file."""
    b = cfg.boundary
    return {
        "geometry_id": cfg.geometry_id,
        "source_url": str(b["countries_url"]),
        "boundary_vintage": str(b["vintage"]),
        "resolution": str(b["resolution"]),
        "format": "topojson",
        "checksum": checksum,
        "licence_id": str(b["licence_id"]),
        "attribution": dict(b["attribution"]),
        "disclaimer": {k: " ".join(str(v).split()) for k, v in b["disclaimer"].items()},
        "feature_mapping": build.feature_mapping,
    }


def load_geojson(path: Path, max_bytes: int) -> dict[str, Any]:
    if path.stat().st_size > max_bytes:
        raise GeographyError(f"{path.name} is larger than {max_bytes} bytes")
    data = json.loads(path.read_text(encoding="utf-8"))
    if data.get("type") != "FeatureCollection":
        raise GeographyError(f"{path.name} is not a GeoJSON FeatureCollection")
    return data
