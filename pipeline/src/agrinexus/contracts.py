"""Data contracts (R-DATA-05): schema validation and hand-matched record types.

The JSON Schemas in ``schemas/`` are the source of truth. The ``TypedDict`` classes below mirror
them field for field; ``tests/test_contracts.py`` fails if a schema and its ``TypedDict`` drift.
"""

from __future__ import annotations

import json
from functools import cache
from pathlib import Path
from typing import Any, Literal, TypedDict

from jsonschema import Draft202012Validator, FormatChecker
from referencing import Registry, Resource

SCHEMA_FAMILY_VERSION = "1.0.0"
SCHEMA_BASE = "https://bakodramane.github.io/AgriNexus_FAOSTAT/schemas/v1/"
SCHEMA_DIR = Path(__file__).resolve().parents[3] / "schemas"

ENTITY_SCHEMAS = (
    "source-release",
    "geography",
    "period",
    "series",
    "observation",
    "trade-observation",
    "derived-indicator",
    "geometry",
)

NUMERIC_STATUSES = frozenset({"observed", "estimated", "imputed", "modelled", "provisional"})


class ContractError(ValueError):
    """Raised when a record does not satisfy its schema."""


@cache
def _registry() -> Registry:
    resources = []
    for path in sorted(SCHEMA_DIR.glob("*.schema.json")):
        contents = json.loads(path.read_text(encoding="utf-8"))
        resources.append((contents["$id"], Resource.from_contents(contents)))
    return Registry().with_resources(resources)


@cache
def validator(schema: str) -> Draft202012Validator:
    """Return a format-checking validator for ``schemas/<schema>.schema.json``."""
    if schema not in ENTITY_SCHEMAS:
        raise KeyError(f"Unknown schema {schema!r}")
    contents = _registry().contents(f"{SCHEMA_BASE}{schema}.schema.json")
    return Draft202012Validator(contents, registry=_registry(), format_checker=FormatChecker())


def errors(schema: str, record: Any) -> list[str]:
    """Return human-readable validation errors (empty when the record is valid)."""
    return [
        f"{'/'.join(map(str, e.absolute_path)) or '<root>'}: {e.message}"
        for e in sorted(validator(schema).iter_errors(record), key=lambda e: list(e.absolute_path))
    ]


def validate(schema: str, record: Any) -> None:
    """Raise ``ContractError`` if ``record`` does not satisfy ``schema``."""
    problems = errors(schema, record)
    if problems:
        raise ContractError(f"{schema}: " + "; ".join(problems))


# --- Shared pieces -----------------------------------------------------------------------------

ObservationStatus = Literal[
    "observed",
    "estimated",
    "imputed",
    "modelled",
    "provisional",
    "censored",
    "suppressed",
    "missing",
    "not_applicable",
]
UncertaintyType = Literal["confidence_interval", "model_bounds", "standard_error", "coefficient_of_variation"]
ProvenanceClass = Literal["faostat", "supplementary", "derived"]
PermissionStatus = Literal["cleared", "pending", "restricted"]
GeoType = Literal["country", "territory", "aggregate", "historical", "custom"]
Frequency = Literal["annual", "monthly", "multi_year", "census_round", "survey"]
LifecycleStatus = Literal["stable", "experimental", "deprecated"]


class LocalisedText(TypedDict):
    en: str
    fr: str


class Unit(TypedDict):
    code: str
    label: LocalisedText
    multiplier: float


class Qualifier(TypedDict):
    comparator: Literal["<", "<=", ">", ">="]
    bound: float


class ValueFields(TypedDict):
    raw_value: str | None
    numeric_value: float | None
    status: ObservationStatus
    qualifier: Qualifier | None
    flags: list[str]


# --- Entities ----------------------------------------------------------------------------------


class Checksum(TypedDict):
    algorithm: Literal["sha256"]
    value: str


class SourceRelease(TypedDict):
    source_release_id: str
    source_id: str
    publisher: str
    domain: str | None
    source_url: str
    edition: str
    retrieval_utc: str
    checksum: Checksum
    bytes: int
    etag: str | None
    licence_id: str
    licence: str
    citation: str
    permission_status: PermissionStatus
    methodology_url: str | None
    release_id: str


class SourceCode(TypedDict):
    namespace: Literal["faostat_area", "m49", "iso3", "unicef", "natural_earth"]
    code: str


class Boundary(TypedDict):
    boundary_id: str
    vintage: str


class Geography(TypedDict):
    geo_id: str
    source_codes: list[SourceCode]
    iso3: str | None
    m49: str | None
    label: LocalisedText
    geo_type: GeoType
    valid_from: str | None
    valid_to: str | None
    parent_geo_ids: list[str]
    successor_geo_ids: list[str]
    boundary: Boundary | None
    mapping_status: Literal["mapped", "no_geometry", "disputed", "not_mappable_aggregate", "historical"]


class Season(TypedDict):
    name: LocalisedText
    months: list[int]


class Period(TypedDict):
    period_id: str
    start: str
    end: str
    frequency: Frequency
    label: LocalisedText
    reference_year_policy: Literal[
        "calendar_year", "end_year", "mid_year", "start_year", "survey_fieldwork", "not_applicable"
    ]
    window_years: int | None
    calendar: Literal["gregorian", "meteorological_year", "split_year", "crop_season"]
    season: Season | None


class Item(TypedDict):
    code: str
    label: LocalisedText
    taxonomy: str


class Element(TypedDict):
    code: str
    label: LocalisedText


class Dimension(TypedDict):
    name: str
    values: list[str]


class Series(TypedDict):
    series_id: str
    provenance_class: ProvenanceClass
    source_id: str | None
    domain: str | None
    item: Item
    element: Element | None
    label: LocalisedText
    definition: LocalisedText
    unit: Unit
    denominator: LocalisedText | None
    dimensions: list[Dimension]
    allowed_geo_types: list[GeoType]
    period_frequency: Frequency
    aggregation_rule: Literal["sum", "weighted_mean", "publisher_aggregates_only", "none"]
    map_eligible: bool
    rank_eligible: bool
    comparable_series_ids: list[str]
    uncertainty_type: UncertaintyType | None
    baseline: str | None
    display_precision: int
    citation: str
    licence_id: str
    permission_status: PermissionStatus
    derived_method_id: str | None
    status: LifecycleStatus


class Uncertainty(TypedDict):
    type: UncertaintyType
    level: float | None


class Observation(ValueFields):
    series_id: str
    geo_id: str
    period_id: str
    dimensions: dict[str, str]
    source_release_id: str
    lower_bound: float | None
    upper_bound: float | None
    uncertainty: Uncertainty | None
    source_row_ref: str | None
    transformation_id: str | None


class OriginalCodes(TypedDict):
    reporter_code: str
    partner_code: str | None
    item_code: str
    element_code: str


class TradeObservation(ValueFields):
    record_type: Literal["total", "bilateral"]
    reporter_geo_id: str
    partner_geo_id: str | None
    period_id: str
    commodity_id: str
    direction: Literal["import", "export"]
    measure: Literal["quantity", "value"]
    unit: Unit
    source_release_id: str
    original_codes: OriginalCodes


class MethodInput(TypedDict):
    role: str
    series_id: str
    source_release_id: str


class UnitConversion(TypedDict):
    from_unit: str
    to_unit: str
    factor: float


class DerivedIndicator(TypedDict):
    method_id: str
    method_version: str
    output_series_id: str
    label: LocalisedText
    formula: str
    inputs: list[MethodInput]
    unit_conversions: list[UnitConversion]
    denominator: LocalisedText | None
    validity_checks: list[str]
    assumptions: list[LocalisedText]
    status: LifecycleStatus


class FeatureMapping(TypedDict):
    feature_id: str
    geo_id: str | None
    treatment: Literal["value", "disputed_no_value", "no_data"]


class Geometry(TypedDict):
    geometry_id: str
    source_url: str
    boundary_vintage: str
    resolution: Literal["1:10m", "1:50m", "1:110m"]
    format: Literal["topojson", "geojson"]
    checksum: str
    licence_id: str
    attribution: LocalisedText
    disclaimer: LocalisedText
    feature_mapping: list[FeatureMapping]


RECORD_TYPES: dict[str, type] = {
    "source-release": SourceRelease,
    "geography": Geography,
    "period": Period,
    "series": Series,
    "observation": Observation,
    "trade-observation": TradeObservation,
    "derived-indicator": DerivedIndicator,
    "geometry": Geometry,
}

__all__ = [
    "ENTITY_SCHEMAS",
    "NUMERIC_STATUSES",
    "RECORD_TYPES",
    "SCHEMA_FAMILY_VERSION",
    "ContractError",
    "errors",
    "validate",
    "validator",
]
