"""TopoJSON encoding of release boundaries (R-PERF, ADR 0004).

A boundary file is published as a TopoJSON ``Topology`` (https://github.com/topojson/topojson-specification):
every border shared by two areas is stored once, as an *arc*, and coordinates are stored as
integer steps on a grid. The grid is chosen from the data: its step is the finest decimal place any
coordinate uses (the pipeline rounds coordinates, with a finer fallback for small islands, before
this step), so encoding loses nothing and decoding gives back every position exactly, up to
floating-point formatting.

The topology holds one object, ``boundaries``: a ``GeometryCollection`` whose geometries carry the
feature ``id`` and ``properties`` of the GeoJSON features, in the same order. Decoding rebuilds the
same ``FeatureCollection``; a ring may start at a different vertex (rings are rotated to start where
borders meet), which changes neither its shape nor its winding.

``decode`` exists for tests and checks: the web app has its own decoder (``src/core/topology.ts``).
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from decimal import Decimal
from typing import Any

OBJECT = "boundaries"
MAX_DECIMALS = 6

Point = tuple[int, int]


def _decimals(value: float) -> int:
    exp = Decimal(repr(float(value))).normalize().as_tuple().exponent
    return max(0, -exp) if isinstance(exp, int) else 0


def _polygons(geometry: Mapping[str, Any]) -> list[list[list[list[float]]]]:
    if geometry["type"] == "Polygon":
        return [geometry["coordinates"]]
    if geometry["type"] == "MultiPolygon":
        return list(geometry["coordinates"])
    raise ValueError(f"unsupported geometry type {geometry['type']!r}")


def grid_decimals(collection: Mapping[str, Any]) -> int:
    """The finest decimal place used by any coordinate (at most MAX_DECIMALS)."""
    finest = 0
    for f in collection["features"]:
        for poly in _polygons(f["geometry"]):
            for ring in poly:
                for x, y in ring:
                    finest = max(finest, _decimals(x), _decimals(y))
    if finest > MAX_DECIMALS:
        raise ValueError(
            f"coordinates use {finest} decimal places; round them to at most {MAX_DECIMALS} first"
        )
    return finest


def _junctions(rings: Sequence[list[Point]]) -> set[Point]:
    """Points where borders meet: a point seen with different neighbours in different places."""
    neighbours: dict[Point, frozenset[Point]] = {}
    junctions: set[Point] = set()
    for ring in rings:
        body = ring[:-1]
        n = len(body)
        for i, p in enumerate(body):
            pair = frozenset((body[i - 1], body[(i + 1) % n]))
            seen = neighbours.get(p)
            if seen is None:
                neighbours[p] = pair
            elif seen != pair:
                junctions.add(p)
    return junctions


class _Arcs:
    def __init__(self) -> None:
        self.arcs: list[list[Point]] = []
        self._index: dict[tuple[Point, ...], int] = {}

    def add(self, points: list[Point]) -> int:
        key = tuple(points)
        if key in self._index:
            return self._index[key]
        backwards = tuple(reversed(points))
        if backwards in self._index:
            return ~self._index[backwards]
        self._index[key] = len(self.arcs)
        self.arcs.append(points)
        return self._index[key]


def _ring_arcs(ring: list[Point], junctions: set[Point], arcs: _Arcs) -> list[int]:
    body = ring[:-1]
    cuts = [i for i, p in enumerate(body) if p in junctions]
    if not cuts:
        # A ring that meets no other: one arc, rotated to a canonical start so a ring drawn twice
        # (for example an island in both a country and a disputed area) is stored once.
        start = min(range(len(body)), key=lambda i: body[i])
        rotated = body[start:] + body[:start]
        return [arcs.add([*rotated, rotated[0]])]
    rotated = body[cuts[0] :] + body[: cuts[0]]
    rotated.append(rotated[0])
    ids: list[int] = []
    begin = 0
    for i in range(1, len(rotated)):
        if rotated[i] in junctions or i == len(rotated) - 1:
            ids.append(arcs.add(rotated[begin : i + 1]))
            begin = i
    return ids


def encode(collection: Mapping[str, Any]) -> dict[str, Any]:
    """A GeoJSON FeatureCollection of Polygon and MultiPolygon features as a quantised Topology."""
    decimals = grid_decimals(collection)
    k = 10**decimals

    def quantise(ring: Sequence[Sequence[float]]) -> list[Point]:
        out: list[Point] = []
        for x, y in ring:
            p = (round(float(x) * k), round(float(y) * k))
            if not out or out[-1] != p:
                out.append(p)
        if out[0] != out[-1]:
            out.append(out[0])
        if len(out) < 4:
            raise ValueError("a ring has fewer than four positions")
        return out

    shapes = [
        [[quantise(r) for r in poly] for poly in _polygons(f["geometry"])] for f in collection["features"]
    ]
    junctions = _junctions([ring for polys in shapes for poly in polys for ring in poly])
    arcs = _Arcs()
    geometries: list[dict[str, Any]] = []
    for feature, polys in zip(collection["features"], shapes, strict=True):
        encoded = [[_ring_arcs(ring, junctions, arcs) for ring in poly] for poly in polys]
        kind = feature["geometry"]["type"]
        geometries.append(
            {
                "type": kind,
                "id": feature["id"],
                "properties": feature["properties"],
                "arcs": encoded[0] if kind == "Polygon" else encoded,
            }
        )

    def delta(points: list[Point]) -> list[list[int]]:
        out: list[list[int]] = []
        px, py = 0, 0
        for x, y in points:
            out.append([x - px, y - py])
            px, py = x, y
        return out

    step = 1 / k if decimals else 1
    return {
        "type": "Topology",
        "transform": {"scale": [step, step], "translate": [0, 0]},
        "objects": {OBJECT: {"type": "GeometryCollection", "geometries": geometries}},
        "arcs": [delta(a) for a in arcs.arcs],
    }


def decode(topology: Mapping[str, Any]) -> dict[str, Any]:
    """The FeatureCollection a Topology written by ``encode`` stands for."""
    sx, _ = topology["transform"]["scale"]
    k = round(1 / sx)
    decoded: list[list[tuple[float, float]]] = []
    for arc in topology["arcs"]:
        x = y = 0
        pts: list[tuple[float, float]] = []
        for dx, dy in arc:
            x += dx
            y += dy
            pts.append((x / k, y / k))
        decoded.append(pts)

    def ring(ids: Sequence[int]) -> list[list[float]]:
        out: list[list[float]] = []
        for i in ids:
            pts = decoded[i] if i >= 0 else list(reversed(decoded[~i]))
            out.extend([list(p) for p in (pts if not out else pts[1:])])
        return out

    features = []
    for g in topology["objects"][OBJECT]["geometries"]:
        if g["type"] == "Polygon":
            coords: Any = [ring(r) for r in g["arcs"]]
        else:
            coords = [[ring(r) for r in poly] for poly in g["arcs"]]
        features.append(
            {
                "type": "Feature",
                "id": g["id"],
                "properties": g["properties"],
                "geometry": {"type": g["type"], "coordinates": coords},
            }
        )
    return {"type": "FeatureCollection", "features": features}
