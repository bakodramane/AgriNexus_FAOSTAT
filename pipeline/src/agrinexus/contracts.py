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

SCHEMA_FAMILY_VERSION = "1.16.0"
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
    "domain-inventory",
    "geometry",
    "release-manifest",
    "shard",
)

# Definitions inside a schema file that are validated on their own (name -> path from SCHEMA_BASE).
DEF_SCHEMAS = {
    "validation-report": "release-manifest.schema.json#/$defs/ValidationReport",
    "release-pointer": "release-manifest.schema.json#/$defs/ReleasePointer",
    "series-index": "release-manifest.schema.json#/$defs/SeriesIndex",  # 1.9.0 (M3-02, ADR 0006)
    "latest-index": "release-manifest.schema.json#/$defs/LatestIndex",  # 1.9.0
    "area-latest": "shard.schema.json#/$defs/AreaLatest",  # 1.9.0
    "trade-shard": "shard.schema.json#/$defs/TradeShard",  # 1.10.0 (M3-04)
    "trade-index": "release-manifest.schema.json#/$defs/TradeIndex",  # 1.10.0
    "trade-regions": "release-manifest.schema.json#/$defs/TradeRegions",  # 1.11.0 (M3-08)
}


def schema_url(schema: str) -> str:
    """Absolute URL of an entity schema or a named definition."""
    if schema in DEF_SCHEMAS:
        return SCHEMA_BASE + DEF_SCHEMAS[schema]
    if schema in ENTITY_SCHEMAS:
        return f"{SCHEMA_BASE}{schema}.schema.json"
    raise KeyError(f"Unknown schema {schema!r}")


NUMERIC_STATUSES = frozenset({"observed", "estimated", "imputed", "modelled", "provisional"})


class ContractError(ValueError):
    """Raised when a record does not satisfy its schema."""


@cache
def schema_registry() -> Registry:
    """Local schema resources, including definitions reused by config schemas."""
    resources = []
    for path in sorted(SCHEMA_DIR.glob("*.schema.json")):
        contents = json.loads(path.read_text(encoding="utf-8"))
        resources.append((contents["$id"], Resource.from_contents(contents)))
    return Registry().with_resources(resources)


@cache
def validator(schema: str) -> Draft202012Validator:
    """Return a format-checking validator for ``schemas/<schema>.schema.json``."""
    url = schema_url(schema)
    contents = {"$ref": url} if schema in DEF_SCHEMAS else schema_registry().contents(url)
    return Draft202012Validator(contents, registry=schema_registry(), format_checker=FormatChecker())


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


class DisplayUnit(TypedDict):
    code: str
    label: LocalisedText
    factor: float


class ClimateBaseline(TypedDict):
    id: str
    period: str
    provider: str


EmissionsScope = Literal["farm_gate", "agrifood_systems"]
GwpBasis = Literal["AR4", "AR5", "AR6"]


class _SeriesRequired(TypedDict):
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
    display_precision: int
    citation: str
    licence_id: str
    permission_status: PermissionStatus
    derived_method_id: str | None
    status: LifecycleStatus


class Theme(TypedDict):
    id: str
    label: LocalisedText
    order: int


class FixedClasses(TypedDict):
    method: str
    max_classes: int
    diverging_arm_classes: int
    breaks: list[float]
    min: float
    max: float
    diverging: bool
    values: int


class Series(_SeriesRequired, total=False):
    display_units: list[DisplayUnit]  # 1.4.0, display only (M2-03)
    themes: list[Theme]  # 1.7.0, groups of the indicator picker (M2-07)
    fixed_classes: FixedClasses  # 1.8.0, fixed-scale legend classes (M3-01)
    baseline: ClimateBaseline | str | None  # text/null accepted from older releases
    emissions_scope: EmissionsScope
    gwp_basis: GwpBasis


class Uncertainty(TypedDict):
    type: UncertaintyType
    level: float | None


class BoundQualifiers(TypedDict):
    lower: Qualifier | None
    upper: Qualifier | None


class _ObservationRequired(ValueFields):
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


class Observation(_ObservationRequired, total=False):
    bound_qualifiers: BoundQualifiers | None  # 1.5.0, censored bounds (M2-04)
    source_note: str  # 1.10.0, the source row's Note cell (M3-04)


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


class BoundaryNote(TypedDict):
    geo_id: str
    text: LocalisedText


class _GeometryRequired(TypedDict):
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


class Geometry(_GeometryRequired, total=False):
    notes: list[BoundaryNote]


# --- Releases (1.1.0; geometry files and reconciliation 1.2.0) -----------------------------------


class Build(TypedDict):
    built_at: str
    source_date_epoch: int | None
    repository_commit: str | None
    pipeline_version: str


class Upstream(TypedDict):
    name: str
    repository: str
    commit: str


class ManifestSource(TypedDict):
    source_release_id: str
    domain: str | None
    edition: str
    retrieval_utc: str
    licence_id: str
    permission_status: PermissionStatus
    checksum: str


class ManifestLicence(TypedDict):
    licence_id: str
    licence: str
    permission_status: PermissionStatus


class _CountsRequired(TypedDict):
    series: int
    geographies: int
    periods: int
    observations: int
    by_status: dict[str, int]


class Counts(_CountsRequired, total=False):
    trade_observations: int  # 1.10.0 (M3-04)


class ValidationSummary(TypedDict):
    path: str
    errors: int
    warnings: int


class Coverage(TypedDict):
    series_id: str
    geographies: int
    periods: int
    observations: int
    first_period: str | None
    last_period: str | None


class ReleaseFile(TypedDict):
    path: str
    kind: Literal["catalogue", "shard", "report", "geometry", "index"]
    schema: Literal[
        "series",
        "geography",
        "period",
        "source-release",
        "shard",
        "derived-indicator",
        "validation-report",
        "geometry",
        "geojson",
        "topojson",
        "release-manifest",
        "series-index",
        "latest-index",
        "area-latest",
        "trade-shard",
        "trade-index",
        "trade-regions",
        "domain-inventory",
    ]
    sha256: str
    bytes: int


class ShardEntry(TypedDict):
    shard_id: str
    path: str
    series_id: str
    period_start: str
    period_end: str
    rows: int


class _ReleaseManifestRequired(TypedDict):
    schema_family_version: str
    release_id: str
    synthetic: bool
    title: LocalisedText
    disclaimer: LocalisedText
    build: Build
    upstreams: list[Upstream]
    sources: list[ManifestSource]
    licences: list[ManifestLicence]
    counts: Counts
    validation: ValidationSummary
    coverage: list[Coverage]
    files: list[ReleaseFile]
    shards: list[ShardEntry]


class _TradeCommodityRequired(TypedDict):
    commodity_id: str
    item_code: str
    index: str
    reporters: int
    partitions: int
    rows: int


class FoodBalanceLink(TypedDict):
    """1.12.0 (M3-09): the food-balance group (FBS) a traded item stands for, and its series."""

    group_code: str | None
    items: list[str]  # the traded items that share the group
    series: dict[str, str]  # role -> series id, only the series the release publishes
    note: LocalisedText | None  # why an item has no group


class ProductionLink(TypedDict):
    """1.13.0 (M3-10): how the traded item relates to production (QCL element 5510) in the release."""

    relation: str  # same | related | none
    items: list[str]  # production item codes the release carries: the item itself, or reviewed related items
    note: LocalisedText | None  # why the commodities differ, or why there is no production series


class TradeCommodity(_TradeCommodityRequired, total=False):
    regions: str  # 1.11.0 (M3-08): index/trade/<item code>-regions.json
    food_balance: FoodBalanceLink  # 1.12.0 (M3-09)
    production: ProductionLink  # 1.13.0 (M3-10)


class ReleaseManifest(_ReleaseManifestRequired, total=False):
    scope: Literal["complete", "entry"]  # 1.9.0 (M3-02, ADR 0006)
    trade: list[TradeCommodity]  # 1.10.0 (M3-04)


class Issue(TypedDict):
    code: str
    message: str
    count: int
    examples: list[str]


class Stratum(TypedDict):
    stratum: str
    population: int
    sampled: int


class Reconciliation(TypedDict):
    method: str
    seed: int
    population: int
    sample_size: int
    strata: list[Stratum]
    checked_fields: list[str]
    mismatches: int
    examples: list[str]


class DerivedCheck(TypedDict):
    method: str
    series: int
    checked: int
    mismatches: int
    examples: list[str]


class CoverageCounts(TypedDict):
    tcl_country_rows: int
    tcl_null_or_nonpositive: int
    positive_tcl_without_identified_tm: int
    matched_positive_tcl: int
    below_90: int
    from_90_to_100: int
    above_100: int
    tm_keys_without_tcl_country_row: int


class CoverageRule(TypedDict):
    rule: str
    counts: CoverageCounts
    median_coverage_pct: float | None


class CoverageExample(TypedDict):
    key: str
    identified: float | None
    total: float | None
    total_flags: list[str]
    coverage_pct: float | None


class TradeCoverage(TypedDict):
    method: str
    totals_source_release_id: str
    matrix_source_release_id: str
    first_year: int
    rules: list[CoverageRule]
    self_pair_rows: int
    other_partner_rows: int
    examples: list[CoverageExample]


class _ValidationReportRequired(TypedDict):
    release_id: str
    synthetic: bool
    errors: list[Issue]
    warnings: list[Issue]
    skipped: list[Issue]


class ValidationReport(_ValidationReportRequired, total=False):
    reconciliation: Reconciliation
    derived_check: DerivedCheck  # 1.6.0 (M2-06)
    trade_reconciliation: Reconciliation  # 1.10.0 (M3-04)
    trade_coverage: TradeCoverage  # 1.10.0


class _ReleasePointerRequired(TypedDict):
    schema_family_version: str
    release_id: str
    synthetic: bool
    manifest: str
    manifest_sha256: str


class ReleasePointer(_ReleasePointerRequired, total=False):
    entry: str  # 1.9.0 (M3-02, ADR 0006): with entry_sha256
    entry_sha256: str


class SeriesIndex(TypedDict):
    """index/series/<series_id, lower case>.json (1.9.0): one series' shard files with hashes."""

    schema_family_version: str
    release_id: str
    synthetic: bool
    series_id: str
    files: list[ReleaseFile]


class LatestArea(TypedDict):
    geo_id: str
    path: str
    sha256: str
    bytes: int


class LatestIndex(TypedDict):
    """index/latest.json (1.9.0): the per-area latest-value files with hashes."""

    schema_family_version: str
    release_id: str
    synthetic: bool
    areas: list[LatestArea]


SHARD_COLUMNS = (
    "geo_id",
    "period_id",
    "raw_value",
    "numeric_value",
    "status",
    "comparator",
    "bound",
    "flags",
    "lower_bound",
    "upper_bound",
    "uncertainty_type",
    "uncertainty_level",
    "dimensions",
    "source_release_id",
    "source_row_ref",
    "transformation_id",
)


class _ShardRequired(TypedDict):
    shard_id: str
    release_id: str
    synthetic: bool
    series_id: str
    period_start: str
    period_end: str
    columns: list[str]
    rows: list[list[Any]]


class Shard(_ShardRequired, total=False):
    bound_qualifiers: list[list[Any]]  # 1.5.0: [row index, side, comparator, bound] (M2-04)
    notes: list[list[Any]]  # 1.10.0: [row index, note] (M3-04)


class _AreaLatestRequired(TypedDict):
    schema_family_version: str
    release_id: str
    synthetic: bool
    geo_id: str
    columns: list[str]
    series_ids: list[str]
    rows: list[list[Any]]


class AreaLatest(_AreaLatestRequired, total=False):
    """index/latest/<area>.json (1.9.0): the latest observation of each series for one area."""

    bound_qualifiers: list[list[Any]]
    notes: list[list[Any]]  # 1.10.0: [row index, note]


TRADE_SHARD_COLUMNS = (
    "partner_geo_id",
    "partner_code",
    "period_id",
    "element_code",
    "direction",
    "measure",
    "unit",
    "raw_value",
    "numeric_value",
    "status",
    "comparator",
    "bound",
    "flags",
)


class TradeShard(TypedDict):
    """A bilateral trade shard (1.10.0, M3-04): one commodity, one reporter, one decade."""

    schema_family_version: str
    shard_id: str
    release_id: str
    synthetic: bool
    record_type: Literal["bilateral"]
    commodity_id: str
    item_code: str
    reporter_geo_id: str
    reporter_code: str
    source_release_id: str
    period_start: str
    period_end: str
    units: dict[str, Unit]
    columns: list[str]
    rows: list[list[Any]]


class TradeIndexFile(TypedDict):
    path: str
    reporter_geo_id: str
    period_start: str
    period_end: str
    rows: int
    sha256: str
    bytes: int


class TradeIndex(TypedDict):
    """index/trade/<item code>.json (1.10.0): one commodity's trade shards with hashes."""

    schema_family_version: str
    release_id: str
    synthetic: bool
    commodity_id: str
    item_code: str
    source_release_id: str
    files: list[TradeIndexFile]


class RegionLabel(TypedDict):
    code: str
    label: LocalisedText


class RegionFlow(TypedDict):
    period_id: str
    direction: Literal["import", "export"]
    measure: Literal["quantity", "value"]
    reporter_region: str
    partner_region: str
    value: float
    reporters: int
    negative_rows: int


class RegionTotal(TypedDict):
    period_id: str
    direction: Literal["import", "export"]
    measure: Literal["quantity", "value"]
    region: str
    value: float | None
    reporters: int
    matrix_reporters: int


class RegionsExcluded(TypedDict):
    self_pair_rows: int
    missing_value_rows: int
    historical_partner_rows: int
    no_region_rows: int
    no_region_geo_ids: list[str]


class TradeRegions(TypedDict):
    """index/trade/<item code>-regions.json (1.11.0, M3-08): bilateral trade summed by M49 region."""

    schema_family_version: str
    release_id: str
    synthetic: bool
    commodity_id: str
    item_code: str
    source_release_id: str
    totals_source_release_id: str | None
    method: str
    regions: list[RegionLabel]
    flows: list[RegionFlow]
    totals: list[RegionTotal]
    excluded: RegionsExcluded


DomainAvailability = Literal["in_agrinexus", "at_source_not_integrated", "restricted_or_pending"]
RoadmapPriority = Literal["integrated", "high", "medium", "low", "deferred"]


class DomainCounts(TypedDict):
    total_live: int
    in_agrinexus: int
    at_source_not_integrated: int
    restricted_or_pending: int


class DomainRoadmapReasons(TypedDict):
    demand: LocalisedText
    coverage: LocalisedText
    quality: LocalisedText
    relevance: LocalisedText
    licence: LocalisedText
    size: LocalisedText


class DomainRoadmap(TypedDict):
    priority: RoadmapPriority
    proposed: Literal[True]
    reasons: DomainRoadmapReasons


class DomainEntry(TypedDict):
    code: str
    name: str
    group: str
    topic: str
    fao_date: str
    official_url: str
    bulk_url: str
    file_size: str
    file_rows: int | None
    availability: DomainAvailability
    reason: LocalisedText | None
    owner_actions: list[int]
    decisions: list[str]
    series_count: int
    themes: list[str]
    licence_ids: list[str]
    experimental: bool
    roadmap: DomainRoadmap


class SupplementarySourceNote(TypedDict):
    source_id: str
    name: LocalisedText
    availability: DomainAvailability
    licence_id: str
    official_url: str
    reason: LocalisedText
    owner_actions: list[int]
    decisions: list[str]


class DomainInventory(TypedDict):
    """catalogue/domains.json (1.16.0, M5-06): live FAOSTAT domain inventory and proposed roadmap."""

    schema_family_version: str
    release_id: str
    synthetic: bool
    catalogue_date: str
    catalogue_url: str
    catalogue_sha256: str
    roadmap_status: Literal["proposed"]
    non_faostat_note: LocalisedText
    counts: DomainCounts
    domains: list[DomainEntry]
    supplementary_sources: list[SupplementarySourceNote]


RECORD_TYPES: dict[str, type] = {
    "source-release": SourceRelease,
    "geography": Geography,
    "period": Period,
    "series": Series,
    "observation": Observation,
    "trade-observation": TradeObservation,
    "derived-indicator": DerivedIndicator,
    "domain-inventory": DomainInventory,
    "geometry": Geometry,
    "release-manifest": ReleaseManifest,
    "shard": Shard,
    "validation-report": ValidationReport,
    "release-pointer": ReleasePointer,
    "series-index": SeriesIndex,
    "latest-index": LatestIndex,
    "area-latest": AreaLatest,
    "trade-shard": TradeShard,
    "trade-index": TradeIndex,
    "trade-regions": TradeRegions,
}

__all__ = [
    "DEF_SCHEMAS",
    "ENTITY_SCHEMAS",
    "NUMERIC_STATUSES",
    "RECORD_TYPES",
    "SCHEMA_FAMILY_VERSION",
    "SHARD_COLUMNS",
    "TRADE_SHARD_COLUMNS",
    "ContractError",
    "errors",
    "schema_url",
    "validate",
    "validator",
]
