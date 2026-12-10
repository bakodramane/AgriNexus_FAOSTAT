// Simple map (R-UX-06): an SVG world map drawn with d3-geo in the Equal Earth projection, an
// equal-area projection, so the size of each country is not distorted the way Web Mercator distorts it.
// Used when WebGL is unavailable or fails, and whenever the reader picks the simple map. Ported from
// the d3-geo pattern of Zero Hunger Explorer src/components/map/WorldMap.tsx (geoEqualEarth, fitSize)
// at the SHA pinned in docs/UPSTREAM_AUDIT.md.
import { geoArea, geoEqualEarth, type GeoPermissibleObjects, geoPath } from 'd3-geo';
import { type PointerEvent, useId, useMemo, useRef, useState } from 'react';
import type { BoundaryCollection, BoundaryFeature, BoundaryGeometry, PolygonCoords } from '@/core';
import { HATCH_DISPUTED, HATCH_REPORTED, PALETTES } from './palette';
import { MapTooltip, type TooltipState } from './Tooltip';
import { featureColour, isReported, type MapViewProps } from './types';

const WIDTH = 960;
const HEIGHT = 470;

/**
 * d3-geo reads rings on the sphere, where a ring's winding says which side is inside. GeoJSON files
 * use the opposite winding from d3, which would turn each country into "the whole world except it".
 * A polygon covering more than a hemisphere is therefore reversed.
 */
function rewindPolygon(rings: PolygonCoords): PolygonCoords {
  const area = geoArea({ type: 'Polygon', coordinates: rings });
  return area > 2 * Math.PI ? rings.map((r) => [...r].reverse()) : rings;
}

export function rewindForD3(geometry: BoundaryGeometry): BoundaryGeometry {
  return geometry.type === 'Polygon'
    ? { type: 'Polygon', coordinates: rewindPolygon(geometry.coordinates) }
    : { type: 'MultiPolygon', coordinates: geometry.coordinates.map(rewindPolygon) };
}

interface Shape {
  feature: BoundaryFeature;
  d: string;
}

function project(collection: BoundaryCollection): Shape[] {
  const features = collection.features.map((f) => ({ ...f, geometry: rewindForD3(f.geometry) }));
  const projection = geoEqualEarth().fitExtent(
    [
      [4, 4],
      [WIDTH - 4, HEIGHT - 4],
    ],
    { type: 'FeatureCollection', features } as unknown as GeoPermissibleObjects,
  );
  const path = geoPath(projection);
  return features.map((feature) => ({ feature, d: path(feature as unknown as GeoPermissibleObjects) ?? '' }));
}

function Hatch({ id, angle, background, line }: { id: string; angle: number; background: string; line: string }) {
  return (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform={`rotate(${angle})`}>
      <rect width="6" height="6" fill={background} />
      <line x1="0" y1="0" x2="0" y2="6" stroke={line} strokeWidth="1.5" />
    </pattern>
  );
}

export default function SvgMap(props: MapViewProps) {
  const { collection, fills, scheme, selected, onSelect, describe, label } = props;
  const palette = PALETTES[scheme];
  const uid = useId().replace(/:/g, '');
  const reportedId = `${HATCH_REPORTED}-${uid}`;
  const disputedId = `${HATCH_DISPUTED}-${uid}`;
  const shapes = useMemo(() => project(collection), [collection]);
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<TooltipState | null>(null);

  const fillOf = (f: BoundaryFeature): string => {
    if (f.properties.treatment === 'disputed_no_value') return `url(#${disputedId})`;
    if (isReported(f, fills)) return `url(#${reportedId})`;
    return featureColour(f, props) ?? palette.noData;
  };

  const hover = (e: PointerEvent, f: BoundaryFeature) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    setTip({ x: e.clientX - rect.left, y: e.clientY - rect.top, text: describe(f) });
  };

  // Disputed shapes overlap the countries they are claimed by, so they are drawn last.
  const ordered = [
    ...shapes.filter((s) => s.feature.properties.treatment !== 'disputed_no_value'),
    ...shapes.filter((s) => s.feature.properties.treatment === 'disputed_no_value'),
  ];
  const chosen = selected ? shapes.filter((s) => s.feature.properties.geo_id === selected) : [];

  return (
    <div className="geo-map geo-map--svg" ref={box} onPointerLeave={() => setTip(null)}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label} data-testid="svg-map">
        <defs>
          <Hatch id={reportedId} angle={45} background={palette.noData} line={palette.hatch} />
          <Hatch id={disputedId} angle={135} background={palette.noData} line={palette.hatch} />
        </defs>
        {ordered.map(({ feature: f, d }) => {
          const clickable = f.properties.treatment === 'value' && f.properties.geo_id !== null;
          return (
            <path
              key={f.id}
              d={d}
              fill={fillOf(f)}
              stroke={palette.outline}
              strokeWidth={0.5}
              data-feature={f.id}
              data-geo={f.properties.geo_id ?? undefined}
              className={clickable ? 'geo-map__area geo-map__area--selectable' : 'geo-map__area'}
              onPointerMove={(e) => hover(e, f)}
              onClick={clickable ? () => onSelect(f.properties.geo_id as string) : undefined}
            />
          );
        })}
        {chosen.map(({ feature: f, d }) => (
          <path key={`sel-${f.id}`} d={d} fill="none" stroke={palette.selected} strokeWidth={2} pointerEvents="none" data-testid="map-selected" />
        ))}
      </svg>
      <MapTooltip tip={tip} />
    </div>
  );
}
