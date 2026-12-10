"""TopoJSON encoding of boundaries (R-PERF, ADR 0004): lossless, shared borders stored once."""

from __future__ import annotations

import json
from typing import Any

import pytest

from agrinexus import geography, inputs, topology
from agrinexus.harmonise import Issues


def box(x: float, y: float, w: float = 1.0, h: float = 1.0) -> list[list[float]]:
    return [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]


def feature(fid: str, geometry: dict[str, Any], **props: Any) -> dict[str, Any]:
    return {
        "type": "Feature",
        "id": fid,
        "properties": {"geo_id": None, "treatment": "no_data", **props},
        "geometry": geometry,
    }


def cyclic(ring: list[list[float]]) -> list[tuple[float, float]]:
    """A closed ring as a canonical cycle: rotation-free, winding kept."""
    body = [tuple(p) for p in ring[:-1]]
    start = body.index(min(body))
    return body[start:] + body[:start]


def same_shapes(a: dict[str, Any], b: dict[str, Any]) -> None:
    assert [f["id"] for f in a["features"]] == [f["id"] for f in b["features"]]
    for fa, fb in zip(a["features"], b["features"], strict=True):
        assert fa["properties"] == fb["properties"]
        assert fa["geometry"]["type"] == fb["geometry"]["type"]
        polys_a = topology._polygons(fa["geometry"])
        polys_b = topology._polygons(fb["geometry"])
        assert [[cyclic(r) for r in p] for p in polys_a] == [[cyclic(r) for r in p] for p in polys_b]
        for poly in polys_b:
            for ring in poly:
                assert ring[0] == ring[-1]


# Two squares sharing an edge, a country of two parts with a hole, and an island drawn twice.
COLLECTION = {
    "type": "FeatureCollection",
    "features": [
        feature(
            "A", {"type": "Polygon", "coordinates": [box(0, 0, 2, 2)]}, geo_id="m49:001", treatment="value"
        ),
        feature("B", {"type": "Polygon", "coordinates": [box(2, 0, 2, 2)]}),
        feature(
            "C",
            {
                "type": "MultiPolygon",
                "coordinates": [
                    [box(10, 10, 4, 4), list(reversed(box(11, 11, 1, 1)))],
                    [box(-20.25, 5.5, 0.25, 0.5)],
                ],
            },
            label_point=[12.0, 12.0],
        ),
        feature("D", {"type": "Polygon", "coordinates": [box(-20.25, 5.5, 0.25, 0.5)]}),
    ],
}


def test_round_trip_is_lossless():
    topo = topology.encode(COLLECTION)
    assert topo["type"] == "Topology"
    assert topo["transform"]["scale"] == [0.01, 0.01]
    same_shapes(COLLECTION, topology.decode(topo))


def test_shared_borders_and_repeated_rings_are_stored_once():
    topo = topology.encode(COLLECTION)
    a, b = topo["objects"]["boundaries"]["geometries"][:2]
    # A and B share the edge x = 2: one arc, used forwards by one and backwards by the other.
    shared = {i if i >= 0 else ~i for i in a["arcs"][0]} & {i if i >= 0 else ~i for i in b["arcs"][0]}
    assert len(shared) == 1
    (arc,) = shared
    assert arc in a["arcs"][0] + b["arcs"][0] and ~arc in a["arcs"][0] + b["arcs"][0]
    # The island in C and the disputed copy D are one arc.
    c, d = topo["objects"]["boundaries"]["geometries"][2:]
    assert c["arcs"][1][0] == d["arcs"][0]


def test_grid_follows_the_finest_decimal_place():
    fine = {
        "type": "FeatureCollection",
        "features": [feature("I", {"type": "Polygon", "coordinates": [box(1.001, 2.0, 0.002, 0.003)]})],
    }
    topo = topology.encode(fine)
    assert topo["transform"]["scale"] == [0.001, 0.001]
    same_shapes(fine, topology.decode(topo))
    whole = {
        "type": "FeatureCollection",
        "features": [feature("W", {"type": "Polygon", "coordinates": [box(1, 2, 3, 4)]})],
    }
    assert topology.encode(whole)["transform"]["scale"] == [1, 1]
    too_fine = {
        "type": "FeatureCollection",
        "features": [feature("T", {"type": "Polygon", "coordinates": [box(0.1234567, 0, 1, 1)]})],
    }
    with pytest.raises(ValueError, match="decimal places"):
        topology.encode(too_fine)


def test_smaller_than_geojson_for_the_fixture_boundaries():
    d = inputs.FIXTURE_RELEASE_DIR
    entries = list(inputs._yaml(d / "geographies.yaml")["geographies"])
    issues = Issues()
    build = inputs.geometry_for(
        geography.load_config(d / "geography.yaml"),
        geography.load_geojson(d / "boundaries-countries.geojson", 1_000_000),
        geography.load_geojson(d / "boundaries-disputed.geojson", 1_000_000),
        entries,
        issues,
    ).collection
    assert not issues.errors
    topo = topology.encode(build)
    same_shapes(build, topology.decode(topo))
    assert len(json.dumps(topo, separators=(",", ":"))) < len(json.dumps(build, separators=(",", ":")))
