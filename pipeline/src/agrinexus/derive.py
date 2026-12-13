"""Derived series and quality checks on published values (M2-06; R-DATA-05, R-STAT-04, R-BRAND-06).

The register is ``config/derived.yaml``. Methods, ported from the upstream apps at the SHAs in
docs/UPSTREAM_AUDIT.md:

- ``share_of_world`` (AgriWorld ``transformation/derive.py``): value / World value of the same series
  and period * 100.
- ``per_capita`` (AgriWorld): value (t) * 1000 / (population (1000 No) * 1000), kg per person.
- ``yield_recomputed`` (AgriClimate Explorer ``build.py``): production (t) * 1000 / area harvested (ha),
  kg/ha, next to FAOSTAT's published yield, never replacing it.
- ``annual_mean_of_months`` (Zero Hunger Explorer ``prepare_food_cpi``): the mean of the 12 monthly values
  of a year; Zero Hunger accepted 6 months, here every month must be present.
- ``trade_balance`` (Food Trade Navigator ``src/metrics.ts`` ``balance``, M3-06): exports - imports of the
  reporter's TCL totals, same item, area, period, and unit; negative when imports exceed exports.
- ``unit_value`` (Food Trade Navigator ``unitValue``): value (1000 USD) * 1000 / quantity (t) of the same
  item and flow, USD per tonne.

- ``import_dependency`` and ``self_sufficiency`` (Food Trade Navigator ``foodRatios``, M3-09): 100 * M and
  100 * P over P + M - X of one FAOSTAT food-balance group (FBS), P, M, X >= 0 and P + M - X > 0, values
  above 100 kept; countries, territories, and historical areas only. Not FAOSTAT's cereal import
  dependency ratio (FS 21035, OV-14).

The two trade methods have one series per item and variant (``value``/``quantity`` balance, ``import``/
``export`` unit value), with ids ``derived.<method>.<domain>.<item>.<variant>`` and labels from the
variant's templates with the item's name.

Rules for every method: a value is computed only where every input observation exists for the same area
and period, has no dimensions, carries a number, and has a usable status (observed, provisional,
estimated, imputed). A zero or missing denominator gives no value. Nothing is imputed, interpolated, or
carried forward; skipped cases are counted in the validation report. A derived observation takes the
weakest status of its inputs (observed < provisional < estimated < imputed), has no publisher flags, no
source row (``source_row_ref`` null), and names its method and version in ``transformation_id``; its
``source_release_id`` is that of its first input. ``raw_value`` is the computed number written with 10
significant digits, and ``numeric_value`` is that number.

Quality checks (:func:`check_yields`) raise warnings only and never change a published value: published
yield against production and area harvested (AgriClimate's tolerance), and yield outliers by a robust
z-score of log yield across areas for the same crop and year (P-CL-10).
"""

from __future__ import annotations

import copy
import json
import math
import statistics
from collections import defaultdict
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import jsonschema
import yaml

from agrinexus import registry
from agrinexus.harmonise import Harmonised, Issues
from agrinexus.parse import parse_period

DERIVED_PATH = registry.CONFIG_DIR / "derived.yaml"
SCHEMA_PATH = registry.CONFIG_DIR / "derived.schema.json"
PREFIX = "derived."
WORLD_AREA = "5000"  # FAOSTAT's World; the share-of-world denominator
USABLE = ("observed", "provisional", "estimated", "imputed")  # in order, weakest last
AREA_TYPES = ("country", "territory", "historical")  # never aggregates (QA statistics)
SIGNIFICANT_DIGITS = 10


class DerivedError(ValueError):
    """The derived register or a release's selection of it is not usable."""


@dataclass(frozen=True)
class Method:
    method_id: str
    version: str
    upstream: str
    roles: tuple[str, ...]
    label: dict[str, str]
    formula: str
    unit: str | None
    unit_conversions: list[dict[str, Any]]
    input_units: dict[str, str]
    denominator: dict[str, str] | None
    validity_checks: list[str]
    assumptions: list[dict[str, str]]
    label_template: dict[str, str] | None
    definition_template: dict[str, str] | None
    display_precision: int
    status: str
    population_series: str | None = None
    theme: str | list[str] | None = None  # Picker groups; otherwise take the first input's themes.
    input_domain: str | None = None  # M3-06: item methods read faostat.<domain>.<item>.<element>
    variants: dict[str, dict[str, Any]] = field(default_factory=dict)
    elements: dict[str, str] = field(default_factory=dict)  # M3-09: role -> element, one series per item
    geo_types: tuple[str, ...] = ()  # M3-09: the area types a value is computed for; empty means all
    item_label: dict[str, str] | None = None
    item_definition: dict[str, str] | None = None

    @property
    def transformation_id(self) -> str:
        return f"{self.method_id}@{self.version}"


@dataclass(frozen=True)
class Spec:
    """One derived series: its method and its input series by role."""

    series_id: str
    method: Method
    inputs: dict[str, str]  # role -> input series id, in method role order
    label: dict[str, str] | None = None  # explicit; otherwise from the method's template
    definition: dict[str, str] | None = None


@dataclass(frozen=True)
class Register:
    methods: dict[str, Method]
    specs: dict[str, Spec]
    qa: dict[str, Any]

    def select(self, names: Sequence[str]) -> list[Spec]:
        out, seen = [], set()
        for name in names:
            if name not in self.specs:
                raise DerivedError(f"{name!r} is not in the derived register (config/derived.yaml)")
            if name in seen:
                raise DerivedError(f"{name!r} is selected twice")
            seen.add(name)
            out.append(self.specs[name])
        return out


def output_id(method_id: str, base_series_id: str) -> str:
    """``derived.<method>.<input series id without its source prefix>``."""
    return PREFIX + method_id + "." + base_series_id.split(".", 1)[1]


def load(path: Path | None = None) -> Register:
    raw = yaml.safe_load((path or DERIVED_PATH).read_text(encoding="utf-8"))
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    try:
        jsonschema.validate(raw, schema)
    except jsonschema.ValidationError as exc:
        raise DerivedError(f"config/derived.yaml: {exc.message}") from exc
    methods = {
        mid: Method(
            method_id=mid,
            version=m["version"],
            upstream=m["upstream"],
            roles=tuple(m["roles"]),
            label=dict(m["label"]),
            formula=m["formula"],
            unit=m.get("unit"),
            unit_conversions=list(m["unit_conversions"]),
            input_units=dict(m.get("input_units") or {}),
            denominator=m["denominator"],
            validity_checks=list(m["validity_checks"]),
            assumptions=list(m["assumptions"]),
            label_template=m.get("label_template"),
            theme=m.get("theme"),
            definition_template=m.get("definition_template"),
            display_precision=int(m["display_precision"]),
            status=m["status"],
            population_series=m.get("population_series"),
            input_domain=m.get("input_domain"),
            variants=dict(m.get("variants") or {}),
            elements={str(k): str(v) for k, v in (m.get("elements") or {}).items()},
            geo_types=tuple(m.get("geo_types") or ()),
            item_label=m.get("item_label"),
            item_definition=m.get("item_definition"),
        )
        for mid, m in raw["methods"].items()
    }
    specs: dict[str, Spec] = {}

    def add(spec: Spec) -> None:
        if spec.series_id in specs:
            raise DerivedError(f"{spec.series_id} is defined twice")
        specs[spec.series_id] = spec

    sel = raw["series"]
    for base in sel.get("share_of_world") or []:
        add(Spec(output_id("share_of_world", base), methods["share_of_world"], {"value": base}))
    pc = methods["per_capita"]
    for base in sel.get("per_capita") or []:
        add(Spec(output_id("per_capita", base), pc, {"value": base, "population": str(pc.population_series)}))
    for entry in sel.get("yield_recomputed") or []:
        item = entry["item"]
        add(
            Spec(
                f"{PREFIX}yield_recomputed.qcl.{item}",
                methods["yield_recomputed"],
                {"production": f"faostat.qcl.{item}.5510", "area": f"faostat.qcl.{item}.5312"},
                label=dict(entry["label"]),
            )
        )
    for entry in sel.get("annual_mean_of_months") or []:
        add(
            Spec(
                output_id("annual_mean_of_months", entry["series"]),
                methods["annual_mean_of_months"],
                {"monthly": entry["series"]},
                label=dict(entry["label"]),
                definition=dict(entry["definition"]),
            )
        )
    for method_id in ("trade_balance", "unit_value"):
        m = methods[method_id]
        for entry in sel.get(method_id) or []:
            item, name = entry["item"], entry["name"]
            for variant, v in m.variants.items():
                if sorted(v["elements"]) != sorted(m.roles):
                    raise DerivedError(f"{method_id}.{variant}: elements must name the roles {list(m.roles)}")
                add(
                    Spec(
                        f"{PREFIX}{method_id}.{m.input_domain}.{item}.{variant}",
                        m,
                        {r: f"faostat.{m.input_domain}.{item}.{v['elements'][r]}" for r in m.roles},
                        label=_named(v["label"], name),
                        definition=_named(v["definition"], name),
                    )
                )
    for method_id in ("import_dependency", "self_sufficiency"):
        m = methods[method_id]
        if sorted(m.elements) != sorted(m.roles):
            raise DerivedError(f"{method_id}: elements must name the roles {list(m.roles)}")
        for entry in sel.get(method_id) or []:
            item, name = entry["item"], entry["name"]
            add(
                Spec(
                    f"{PREFIX}{method_id}.{m.input_domain}.{item}",
                    m,
                    {r: f"faostat.{m.input_domain}.{item}.{m.elements[r]}" for r in m.roles},
                    label=_named(m.item_label or {}, name),
                    definition=_named(m.item_definition or {}, name),
                )
            )
    return Register(methods, specs, dict(raw["qa"]))


def _named(template: Mapping[str, str], name: Mapping[str, str]) -> dict[str, str]:
    return {lang: template[lang].replace("{name}", name[lang]) for lang in ("en", "fr")}


def input_series(specs: Iterable[Spec]) -> list[str]:
    """Every input series the selected derived series need, in first-use order."""
    out: list[str] = []
    for s in specs:
        for sid in s.inputs.values():
            if sid not in out:
                out.append(sid)
    return out


# -- computation ---------------------------------------------------------------------------------------


@dataclass
class Derived:
    """What :func:`derive` adds: series records (without licence fields), method records, observations."""

    series: list[dict[str, Any]] = field(default_factory=list)
    indicators: list[dict[str, Any]] = field(default_factory=list)
    observations: list[dict[str, Any]] = field(default_factory=list)
    inputs: dict[str, list[str]] = field(default_factory=dict)  # derived series id -> input series ids


def _usable(o: Mapping[str, Any] | None) -> bool:
    return o is not None and o["status"] in USABLE and o["numeric_value"] is not None


def _weakest(*obs: Mapping[str, Any]) -> str:
    return max((o["status"] for o in obs), key=USABLE.index)


def _number(x: float) -> tuple[str, float]:
    raw = format(x, f".{SIGNIFICANT_DIGITS}g")
    return raw, float(raw)


def _fill(template: Mapping[str, str], base_label: Mapping[str, str]) -> dict[str, str]:
    return {lang: template[lang].replace("{base_label}", base_label[lang]) for lang in ("en", "fr")}


def _lower_first(label: Mapping[str, str]) -> dict[str, str]:
    """A label used inside a sentence: "Wheat production" -> "wheat production"."""
    return {k: v[:1].lower() + v[1:] for k, v in label.items()}


def _unit_record(code: str, units: Mapping[str, Any]) -> dict[str, Any]:
    if code not in units:
        raise DerivedError(f"unit {code!r} is not in config/units.yaml")
    return {"code": code, "label": dict(units[code]["label"]), "multiplier": units[code]["multiplier"]}


def derive(
    specs: Sequence[Spec],
    h: Harmonised,
    world_geo_id: str | None,
    units: Mapping[str, Any],
    display_units: Any,
    issues: Issues,
) -> Derived:
    """Compute the selected derived series from the harmonised observations ``h`` (which it does not
    change, apart from adding the annual periods it uses). ``display_units(code)`` gives a unit's display
    conversions (contract ``display_units``)."""
    out = Derived()
    wanted = set(input_series(specs))
    index: dict[str, dict[tuple[str, str], dict[str, Any]]] = {sid: {} for sid in wanted}
    for o in h.observations:
        if o["series_id"] in wanted:
            if o["dimensions"]:
                issues.error(
                    "derived_input_dimensions",
                    "A derived series' input has dimensions; derived methods take series without them.",
                    o["series_id"],
                )
                continue
            index[o["series_id"]][(o["geo_id"], o["period_id"])] = o
    for spec in specs:
        missing = [sid for sid in spec.inputs.values() if sid not in h.series]
        if missing:
            issues.error(
                "derived_input_not_in_release",
                "A derived series needs an input series the release does not publish.",
                f"{spec.series_id}: {missing}",
            )
            continue
        records = {role: h.series[sid].record for role, sid in spec.inputs.items()}
        wrong = [
            f"{role} in {records[role]['unit']['code']!r}, not {unit!r}"
            for role, unit in spec.method.input_units.items()
            if records[role]["unit"]["code"] != unit
        ]
        if wrong:
            issues.error(
                "derived_unit_mismatch", "A derived series' input is not in the unit its method needs.",
                f"{spec.series_id}: {', '.join(wrong)}",
            )  # fmt: skip
            continue
        method = spec.method.method_id
        if (
            method == "trade_balance"
            and records["exports"]["unit"]["code"] != records["imports"]["unit"]["code"]
        ):
            issues.error(
                "derived_unit_mismatch", "A trade balance needs exports and imports in the same unit.",
                f"{spec.series_id}: {records['exports']['unit']['code']!r} and "
                f"{records['imports']['unit']['code']!r}",
            )  # fmt: skip
            continue
        if method == "share_of_world":
            obs = _share_of_world(spec, index, world_geo_id, issues)
        elif method == "per_capita":
            obs = _ratio(spec, index, "value", "population", 1.0, issues)
        elif method == "yield_recomputed":
            obs = _ratio(spec, index, "production", "area", 1000.0, issues)
        elif method == "unit_value":
            obs = _ratio(spec, index, "value", "quantity", 1000.0, issues, negative_numerator=False)
        elif method == "trade_balance":
            obs = _difference(spec, index, "exports", "imports", issues)
        elif method in ("import_dependency", "self_sufficiency"):
            num = "imports" if method == "import_dependency" else "production"
            obs = _food_ratio(spec, index, num, h.geographies, issues)
        elif method == "annual_mean_of_months":
            if records["monthly"]["period_frequency"] != "monthly":
                issues.error(
                    "derived_input_frequency", "An annual mean needs a monthly series.", spec.series_id
                )
                continue
            obs = _annual_mean(spec, index, h, issues)
        else:  # pragma: no cover - the schema names every method
            raise DerivedError(f"no implementation for {method}")
        if not obs:
            issues.warning(
                "derived_series_empty", "A derived series has no value in this release and is not published.",
                spec.series_id,
            )  # fmt: skip
            continue
        out.observations.extend(obs)
        out.series.append(_series_record(spec, records, units, display_units))
        out.indicators.append(_indicator(spec, obs, index))
        out.inputs[spec.series_id] = list(spec.inputs.values())
    return out


def _observation(spec: Spec, geo: str, period: str, x: float, *inputs: Mapping[str, Any]) -> dict[str, Any]:
    raw, number = _number(x)
    return {
        "series_id": spec.series_id,
        "geo_id": geo,
        "period_id": period,
        "dimensions": {},
        "source_release_id": inputs[0]["source_release_id"],
        "raw_value": raw,
        "numeric_value": number,
        "status": _weakest(*inputs),
        "qualifier": None,
        "flags": [],
        "lower_bound": None,
        "upper_bound": None,
        "uncertainty": None,
        "source_row_ref": None,
        "transformation_id": spec.method.transformation_id,
    }


def _skip(issues: Issues, code: str, spec: Spec, key: tuple[str, str]) -> None:
    messages = {
        "derived_input_unusable": (
            "An input value is not a usable number (empty, censored, suppressed, not applicable, or "
            "modelled): no derived value."
        ),
        "derived_input_missing": "An input has no value for the same area and period: no derived value.",
        "derived_zero_denominator": "The denominator is zero: no derived value (never zero or infinity).",
        "derived_incomplete_year": "A year without all 12 monthly values has no annual mean.",
        "derived_negative_input": "An input value is negative where the method needs it non-negative.",
        "derived_area_type": "The method is not computed for this type of area (such as an aggregate).",
    }  # fmt: skip
    issues.skip(code, messages[code], f"{spec.series_id}:{key[0]}:{key[1]}")


def _share_of_world(
    spec: Spec,
    index: Mapping[str, Mapping[tuple[str, str], dict[str, Any]]],
    world: str | None,
    issues: Issues,
) -> list[dict[str, Any]]:
    base = index[spec.inputs["value"]]
    out = []
    for (geo, period), o in sorted(base.items()):
        if not _usable(o):
            _skip(issues, "derived_input_unusable", spec, (geo, period))
            continue
        w = base.get((world, period)) if world else None
        if w is None or not _usable(w):
            _skip(issues, "derived_input_missing", spec, (geo, period))
            continue
        if w["numeric_value"] <= 0:
            _skip(issues, "derived_zero_denominator", spec, (geo, period))
            continue
        out.append(_observation(spec, geo, period, o["numeric_value"] / w["numeric_value"] * 100.0, o, w))
    return out


def _ratio(
    spec: Spec,
    index: Mapping[str, Mapping[tuple[str, str], dict[str, Any]]],
    num_role: str,
    den_role: str,
    factor: float,
    issues: Issues,
    negative_numerator: bool = True,
) -> list[dict[str, Any]]:
    """``num * factor / den`` for the same area and period. Per capita: t * 1000 / (1000 No * 1000) is
    t / (1000 No), so the factor is 1; yield: t * 1000 / ha; unit value: 1000 USD * 1000 / t, where a
    negative value is unusable (FTN ``unitValue``)."""
    num, den = index[spec.inputs[num_role]], index[spec.inputs[den_role]]
    out = []
    for key, o in sorted(num.items()):
        d = den.get(key)
        if (
            not _usable(o)
            or (not negative_numerator and o["numeric_value"] < 0)
            or (d is not None and d["status"] not in USABLE)
        ):
            _skip(issues, "derived_input_unusable", spec, key)
            continue
        if d is None or not _usable(d):
            _skip(issues, "derived_input_missing", spec, key)
            continue
        if d["numeric_value"] <= 0:
            _skip(issues, "derived_zero_denominator", spec, key)
            continue
        out.append(_observation(spec, key[0], key[1], o["numeric_value"] * factor / d["numeric_value"], o, d))
    return out


def _difference(
    spec: Spec,
    index: Mapping[str, Mapping[tuple[str, str], dict[str, Any]]],
    plus: str,
    minus: str,
    issues: Issues,
) -> list[dict[str, Any]]:
    """``plus - minus`` for the same area and period (FTN ``balance``). Each side alone is counted as a
    skip; zero is a value, and a negative result is kept."""
    a, b = index[spec.inputs[plus]], index[spec.inputs[minus]]
    out = []
    for key in sorted(set(a) | set(b)):
        x, y = a.get(key), b.get(key)
        if (x is not None and not _usable(x)) or (y is not None and not _usable(y)):
            _skip(issues, "derived_input_unusable", spec, key)
            continue
        if x is None or y is None:
            _skip(issues, "derived_input_missing", spec, key)
            continue
        out.append(_observation(spec, key[0], key[1], x["numeric_value"] - y["numeric_value"], x, y))
    return out


def _food_ratio(
    spec: Spec,
    index: Mapping[str, Mapping[tuple[str, str], dict[str, Any]]],
    num_role: str,
    geographies: Mapping[str, Mapping[str, Any]],
    issues: Issues,
) -> list[dict[str, Any]]:
    """``100 * num / (P + M - X)`` for the same area and period (FTN ``foodRatios``): P, M, and X present,
    usable, and non-negative, and P + M - X > 0. Values above 100 are kept. Only the method's area types."""
    p, m, x = (index[spec.inputs[r]] for r in ("production", "imports", "exports"))
    allowed = set(spec.method.geo_types)
    out = []
    for key in sorted(set(p) | set(m) | set(x)):
        geo = geographies.get(key[0]) or {}
        if allowed and geo.get("geo_type") not in allowed:
            _skip(issues, "derived_area_type", spec, key)
            continue
        obs = [p.get(key), m.get(key), x.get(key)]
        if any(o is not None and not _usable(o) for o in obs):
            _skip(issues, "derived_input_unusable", spec, key)
            continue
        if any(o is None for o in obs):
            _skip(issues, "derived_input_missing", spec, key)
            continue
        vp, vm, vx = (o["numeric_value"] for o in obs)  # type: ignore[index]
        if min(vp, vm, vx) < 0:
            _skip(issues, "derived_negative_input", spec, key)
            continue
        supply = vp + vm - vx
        if supply <= 0:
            _skip(issues, "derived_zero_denominator", spec, key)
            continue
        numerator = vm if num_role == "imports" else vp
        out.append(_observation(spec, key[0], key[1], 100.0 * numerator / supply, *obs))  # type: ignore[arg-type]
    return out


def _annual_mean(
    spec: Spec, index: Mapping[str, Mapping[tuple[str, str], dict[str, Any]]], h: Harmonised, issues: Issues
) -> list[dict[str, Any]]:
    by_year: dict[tuple[str, str], dict[str, dict[str, Any]]] = defaultdict(dict)
    for (geo, period), o in index[spec.inputs["monthly"]].items():
        p = h.periods[period]
        by_year[(geo, p["start"][:4])][p["start"][5:7]] = o
    out = []
    for (geo, year), months in sorted(by_year.items()):
        if sorted(months) != [f"{m:02d}" for m in range(1, 13)] or not all(
            _usable(o) for o in months.values()
        ):
            _skip(issues, "derived_incomplete_year", spec, (geo, year))
            continue
        ordered = [months[f"{m:02d}"] for m in range(1, 13)]
        period = parse_period(year)
        h.periods.setdefault(period["period_id"], period)
        mean = math.fsum(o["numeric_value"] for o in ordered) / 12.0
        out.append(_observation(spec, geo, period["period_id"], mean, *ordered))
    return out


def _series_record(
    spec: Spec, records: Mapping[str, Mapping[str, Any]], units: Mapping[str, Any], display_units: Any
) -> dict[str, Any]:
    m = spec.method
    base = records[m.roles[0]]
    if spec.label is None and m.label_template is None:
        raise DerivedError(f"{spec.series_id}: no label and no label template")
    if spec.definition is None and m.definition_template is None:
        raise DerivedError(f"{spec.series_id}: no definition and no definition template")
    label = dict(spec.label) if spec.label else _fill(m.label_template or {}, base["label"])
    definition = (
        dict(spec.definition)
        if spec.definition
        else _fill(m.definition_template or {}, _lower_first(base["label"]))
    )
    unit = _unit_record(m.unit, units) if m.unit else copy.deepcopy(base["unit"])
    record: dict[str, Any] = {
        "series_id": spec.series_id,
        "provenance_class": "derived",
        "source_id": None,
        "domain": base["domain"],
        "item": copy.deepcopy(base["item"]),
        "element": None,
        "label": label,
        "definition": definition,
        "unit": unit,
        "denominator": copy.deepcopy(m.denominator),
        "dimensions": [],
        "allowed_geo_types": [g for g in base["allowed_geo_types"] if not m.geo_types or g in m.geo_types],
        "period_frequency": "annual",
        "aggregation_rule": "none",
        "map_eligible": True,
        "rank_eligible": True,
        "comparable_series_ids": [],
        "uncertainty_type": None,
        "baseline": None,
        "display_precision": m.display_precision,
        "derived_method_id": m.method_id,
        "status": m.status,
    }
    conversions = display_units(unit["code"]) if m.unit else list(base.get("display_units") or [])
    if conversions:
        record["display_units"] = conversions
    return record


def _indicator(
    spec: Spec,
    obs: Sequence[Mapping[str, Any]],
    index: Mapping[str, Mapping[tuple[str, str], Mapping[str, Any]]],
) -> dict[str, Any]:
    m = spec.method
    inputs = []
    for role in m.roles:
        sid = spec.inputs[role]
        for rel in sorted({o["source_release_id"] for o in index[sid].values()}):
            inputs.append({"role": role, "series_id": sid, "source_release_id": rel})
    return {
        "method_id": m.method_id,
        "method_version": m.version,
        "output_series_id": spec.series_id,
        "label": dict(m.label),
        "formula": m.formula,
        "inputs": inputs,
        "unit_conversions": copy.deepcopy(m.unit_conversions),
        "denominator": copy.deepcopy(m.denominator),
        "validity_checks": list(m.validity_checks),
        "assumptions": copy.deepcopy(m.assumptions),
        "status": m.status,
    }


# -- quality checks on published values ----------------------------------------------------------------


def check_yields(h: Harmonised, qa: Mapping[str, Any], issues: Issues) -> dict[str, int]:
    """Warnings on published QCL yields; returns how many values each check compared. Nothing changes."""
    by_code: dict[tuple[str, str], str] = {}
    for sid, sd in h.series.items():
        r = sd.record
        if r.get("domain") == "QCL" and not r.get("dimensions") and r.get("element"):
            by_code[(str(r["item"]["code"]), str(r["element"]["code"]))] = sid
    items = sorted({item for item, el in by_code if el == "5412"}, key=lambda x: (len(x), x))
    obs: dict[str, dict[tuple[str, str], dict[str, Any]]] = defaultdict(dict)
    wanted = set(by_code.values())
    for o in h.observations:
        if o["series_id"] in wanted:
            obs[o["series_id"]][(o["geo_id"], o["period_id"])] = o
    compared = {"yield_identity": 0, "yield_outlier": 0}
    tol = qa["yield_identity"]
    for item in items:
        y_id, p_id, a_id = by_code[(item, "5412")], by_code.get((item, "5510")), by_code.get((item, "5312"))
        if p_id is None or a_id is None:
            continue
        for key, y in sorted(obs[y_id].items()):
            p, a = obs[p_id].get(key), obs[a_id].get(key)
            if not (_usable(y) and _usable(p) and _usable(a)) or a["numeric_value"] <= 0:  # type: ignore[index]
                continue
            compared["yield_identity"] += 1
            rec = p["numeric_value"] * 1000.0 / a["numeric_value"]  # type: ignore[index]
            pub = y["numeric_value"]
            if abs(rec - pub) > tol["absolute_kg_per_ha"] + tol["relative"] * abs(pub):
                issues.warning(
                    "yield_identity",
                    "Published yield differs from production / area harvested beyond tolerance "
                    "(0.1 kg/ha + 0.5 %); both are kept as published.",
                    f"{y_id} {key[0]} {key[1]}: published {y['raw_value']} kg/ha, recomputed {rec:.1f}",
                )
    out = qa["yield_outlier"]
    for item in items:
        y_id = by_code[(item, "5412")]
        groups: dict[str, list[tuple[str, dict[str, Any]]]] = defaultdict(list)
        for (geo, period), y in obs[y_id].items():
            g = h.geographies.get(geo)
            if _usable(y) and y["numeric_value"] > 0 and g is not None and g["geo_type"] in AREA_TYPES:
                groups[period].append((geo, y))
        for period, members in sorted(groups.items()):
            if len(members) < out["min_areas"]:
                continue
            logs = [math.log(y["numeric_value"]) for _g, y in members]
            med = statistics.median(logs)
            mad = statistics.median(abs(v - med) for v in logs)
            if mad == 0:
                continue
            compared["yield_outlier"] += len(members)
            for (geo, y), v in sorted(zip(members, logs, strict=True), key=lambda t: t[0][0]):
                z = 0.6745 * (v - med) / mad
                if abs(z) > out["max_abs_z"]:
                    issues.warning(
                        "yield_outlier",
                        "Published yield far from the other areas' yields of the same crop and year (robust "
                        "z-score of log yield beyond the register's limit); check it. The value is kept as "
                        "published.",
                        f"{y_id} {geo} {period}: {y['raw_value']} kg/ha, "
                        f"{math.exp(v - med):.3g} times the median of {len(members)} areas (z = {z:.1f})",
                    )
    return compared
