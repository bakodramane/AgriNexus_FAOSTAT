"""Contracts: same fixtures as tests/unit/contracts.test.ts, plus schema/TypedDict drift checks."""

from __future__ import annotations

import json
import types
import typing
from pathlib import Path
from typing import Any, get_args, get_origin, get_type_hints, is_typeddict

import pytest

from agrinexus import contracts

ROOT = Path(__file__).resolve().parents[2]
FIXTURES = ROOT / "fixtures" / "contracts"


def _fixtures(kind: str) -> list[tuple[str, dict[str, Any]]]:
    return [
        (p.name, json.loads(p.read_text(encoding="utf-8"))) for p in sorted((FIXTURES / kind).glob("*.json"))
    ]


VALID = _fixtures("valid")
INVALID = _fixtures("invalid")


def test_schema_files_match_entity_list() -> None:
    found = {p.name.removesuffix(".schema.json") for p in contracts.SCHEMA_DIR.glob("*.schema.json")}
    assert found == {*contracts.ENTITY_SCHEMAS, "common"}


def test_schema_family_version_is_recorded_in_common_schema() -> None:
    common = json.loads((contracts.SCHEMA_DIR / "common.schema.json").read_text(encoding="utf-8"))
    assert f"Schema family version {contracts.SCHEMA_FAMILY_VERSION}." in common["description"]


def test_every_schema_has_valid_and_invalid_fixtures() -> None:
    for schema in [*contracts.ENTITY_SCHEMAS, *contracts.DEF_SCHEMAS]:
        assert any(f["schema"] == schema for _, f in VALID), schema
        assert any(f["schema"] == schema for _, f in INVALID), schema


def test_typescript_suite_lists_the_same_def_schemas() -> None:
    ts = (ROOT / "tests" / "unit" / "contracts.test.ts").read_text(encoding="utf-8")
    for name, ref in contracts.DEF_SCHEMAS.items():
        assert f"'{name}': '{ref}'" in ts


@pytest.mark.parametrize(("name", "fixture"), VALID, ids=[n for n, _ in VALID])
def test_valid_fixture_is_accepted(name: str, fixture: dict[str, Any]) -> None:
    assert fixture["synthetic"] is True
    assert name.startswith(f"{fixture['schema']}--")
    assert contracts.errors(fixture["schema"], fixture["instance"]) == []


@pytest.mark.parametrize(("name", "fixture"), INVALID, ids=[n for n, _ in INVALID])
def test_invalid_fixture_is_rejected(name: str, fixture: dict[str, Any]) -> None:
    assert fixture["synthetic"] is True
    assert name.startswith(f"{fixture['schema']}--")
    assert contracts.errors(fixture["schema"], fixture["instance"]) != []


def test_validate_raises_contract_error() -> None:
    path = FIXTURES / "invalid" / "observation--missing-as-zero.json"
    missing_as_zero = json.loads(path.read_text(encoding="utf-8"))["instance"]
    with pytest.raises(contracts.ContractError, match="observation"):
        contracts.validate("observation", missing_as_zero)


def test_formats_are_checked() -> None:
    record = json.loads((FIXTURES / "valid" / "period--annual.json").read_text())["instance"]
    record["start"] = "2024-02-30"
    assert contracts.errors("period", record) != []


# --- Drift between JSON Schemas and TypedDicts ---------------------------------------------------


def _resolve(schema: dict[str, Any], base: str) -> tuple[dict[str, Any], str]:
    """Follow $ref and oneOf with a single structured branch and scalar alternatives."""
    registry = contracts.schema_registry()
    while "$ref" in schema:
        ref = schema["$ref"]
        url, _, pointer = ref.partition("#")
        doc_url = base if not url else contracts.SCHEMA_BASE + url
        resolved: Any = registry.contents(doc_url)
        for part in [p for p in pointer.split("/") if p]:
            resolved = resolved[part]
        schema, base = resolved, doc_url
    if "oneOf" in schema:
        structured = [
            (s, url)
            for part in schema["oneOf"]
            for s, url in [_resolve(part, base)]
            if "properties" in s or "allOf" in s or s.get("type") == "array"
        ]
        if len(structured) == 1:
            return structured[0]
    return schema, base


def _object_shape(schema: dict[str, Any], base: str) -> tuple[set[str], set[str]] | None:
    schema, base = _resolve(schema, base)
    props: set[str] = set(schema.get("properties", {}))
    required: set[str] = set(schema.get("required", []))
    for part in schema.get("allOf", []):
        sub, _ = _resolve(part, base)
        props |= set(sub.get("properties", {}))
        required |= set(sub.get("required", []))
    if not props:
        return None
    return props, required


def _unwrap(tp: Any) -> Any:
    """Find a TypedDict inside a list or a union with scalar alternatives."""
    origin = get_origin(tp)
    if origin in (typing.Union, types.UnionType):
        records = [inner for arg in get_args(tp) if is_typeddict(inner := _unwrap(arg))]
        return records[0] if len(records) == 1 else tp
    if origin is list:
        return _unwrap(get_args(tp)[0])
    return tp


def _compare(td: type, schema: dict[str, Any], base: str, path: str, problems: list[str]) -> None:
    shape = _object_shape(schema, base)
    assert shape is not None, path
    props, required = shape
    hints = get_type_hints(td)
    if set(hints) != props:
        schema_only, type_only = props - set(hints), set(hints) - props
        problems.append(f"{path}: keys differ, schema-only {schema_only}, type-only {type_only}")
    if set(td.__required_keys__) != required:  # type: ignore[attr-defined]
        problems.append(f"{path}: required keys differ from schema")
    resolved, resolved_base = _resolve(schema, base)
    # Each property keeps the document it was defined in, so its own relative $refs resolve.
    all_props = {k: (v, resolved_base) for k, v in resolved.get("properties", {}).items()}
    for part in resolved.get("allOf", []):
        sub, part_base = _resolve(part, resolved_base)
        all_props.update({k: (v, part_base) for k, v in sub.get("properties", {}).items()})
    for key, (sub_schema, prop_base) in all_props.items():
        inner = _unwrap(hints.get(key))
        sub_resolved, sub_base = _resolve(sub_schema, prop_base)
        if sub_resolved.get("type") == "array" and "items" in sub_resolved:
            sub_resolved, sub_base = _resolve(sub_resolved["items"], sub_base)
        if is_typeddict(inner):
            _compare(inner, sub_resolved, sub_base, f"{path}.{key}", problems)
        elif _object_shape(sub_resolved, sub_base) is not None:
            problems.append(f"{path}.{key}: schema has an object, TypedDict has {inner!r}")


@pytest.mark.parametrize("schema", [*contracts.ENTITY_SCHEMAS, *contracts.DEF_SCHEMAS])
def test_typeddict_matches_schema(schema: str) -> None:
    url = contracts.schema_url(schema)
    contents = contracts.schema_registry().resolver().lookup(url).contents
    problems: list[str] = []
    _compare(contracts.RECORD_TYPES[schema], contents, url.split("#")[0], schema, problems)
    assert problems == []


def test_shard_columns_match_schema_and_typescript() -> None:
    shard = json.loads((ROOT / "schemas" / "shard.schema.json").read_text(encoding="utf-8"))
    assert list(contracts.SHARD_COLUMNS) == shard["properties"]["columns"]["const"]
    ts = (ROOT / "src" / "core" / "contracts" / "constants.ts").read_text(encoding="utf-8")
    block = ts.split("export const SHARD_COLUMNS = [", 1)[1].split("] as const;", 1)[0]
    assert [c.strip().strip(",'") for c in block.split("\n") if c.strip()] == list(contracts.SHARD_COLUMNS)


def test_trade_shard_columns_match_schema_and_typescript() -> None:
    shard = json.loads((ROOT / "schemas" / "shard.schema.json").read_text(encoding="utf-8"))
    columns = shard["$defs"]["TradeShard"]["properties"]["columns"]["const"]
    assert list(contracts.TRADE_SHARD_COLUMNS) == columns
    ts = (ROOT / "src" / "core" / "contracts" / "constants.ts").read_text(encoding="utf-8")
    block = ts.split("export const TRADE_SHARD_COLUMNS = [", 1)[1].split("] as const;", 1)[0]
    assert [c.strip().strip(",'") for c in block.split("\n") if c.strip()] == columns
