// Ring winding for d3-geo (shared by the SVG map and the keyboard anchors).
import { geoArea } from 'd3-geo';
import type { BoundaryGeometry, PolygonCoords } from '@/core';

/**
 * d3-geo reads rings on the sphere, where a ring's winding says which side is inside. GeoJSON files
 * use the opposite winding from d3, which would turn each country into "the whole world except it".
 * A polygon covering more than a hemisphere is therefore reversed.
 */
export function rewindPolygon(rings: PolygonCoords): PolygonCoords {
  const area = geoArea({ type: 'Polygon', coordinates: rings });
  return area > 2 * Math.PI ? rings.map((r) => [...r].reverse()) : rings;
}

export function rewindForD3(geometry: BoundaryGeometry): BoundaryGeometry {
  return geometry.type === 'Polygon'
    ? { type: 'Polygon', coordinates: rewindPolygon(geometry.coordinates) }
    : { type: 'MultiPolygon', coordinates: geometry.coordinates.map(rewindPolygon) };
}
