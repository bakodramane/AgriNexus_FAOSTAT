// Simple map (R-UX-06): an SVG world map drawn with d3-geo in the Equal Earth projection, an
// equal-area projection, so the size of each country is not distorted the way Web Mercator distorts it.
// Used when WebGL is unavailable or fails, and whenever the reader picks the simple map. Ported from
// the d3-geo pattern of Zero Hunger Explorer src/components/map/WorldMap.tsx (geoEqualEarth, fitSize)
// at the SHA pinned in docs/UPSTREAM_AUDIT.md.
import { geoEqualEarth, type GeoPermissibleObjects, geoPath } from 'd3-geo';
import { type KeyboardEvent, type PointerEvent, useId, useMemo, useRef, useState } from 'react';
import type { BoundaryCollection, BoundaryFeature } from '@/core';
import { HATCH_DISPUTED, HATCH_REPORTED, PALETTES } from './palette';
import { rewindForD3 } from './rewind';
import { FocusStatus } from './FocusStatus';
import { MapTooltip, type TooltipState } from './Tooltip';
import { areaAnchors } from './keyboard';
import { featureColour, isReported, type RendererProps, symbolPoints } from './types';
import { useAreaKeyboard } from './useAreaKeyboard';

const WIDTH = 960;
const HEIGHT = 470;

interface Shape {
  feature: BoundaryFeature;
  d: string;
}

/** True when some boundary edge jumps more than 180° of longitude, so it crosses the antimeridian. */
export function crossesAntimeridian(collection: BoundaryCollection): boolean {
  for (const f of collection.features) {
    const polygons = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const rings of polygons) {
      for (const ring of rings) {
        for (let i = 1; i < ring.length; i++) {
          if (Math.abs((ring[i] as number[])[0] as number - ((ring[i - 1] as number[])[0] as number)) > 180) return true;
        }
      }
    }
  }
  return false;
}

/**
 * Projection cost matters on a phone (R-PERF): the frame is fitted to the outline of the globe, which
 * costs nothing, instead of projecting every feature twice; adaptive resampling is off, because the
 * boundary lines are already dense; and path coordinates keep one decimal of a 960-unit frame.
 * Boundaries already cut at ±180° (Natural Earth) need no antimeridian clipping, and with it none of
 * the spherical rewinding d3 needs to clip: their paths are drawn as they are, filled even-odd so the
 * rings' direction does not matter. Boundaries with an edge across the antimeridian keep both steps.
 */
function project(collection: BoundaryCollection): { shapes: Shape[]; evenOdd: boolean; point: (lon: number, lat: number) => [number, number] | null } {
  const planar = !crossesAntimeridian(collection);
  const features = planar ? collection.features : collection.features.map((f) => ({ ...f, geometry: rewindForD3(f.geometry) }));
  const projection = geoEqualEarth()
    .precision(0)
    .fitExtent(
      [
        [4, 4],
        [WIDTH - 4, HEIGHT - 4],
      ],
      { type: 'Sphere' },
    );
  // After fitting: the globe outline needs the clip to be drawn, the boundaries do not.
  if (planar) projection.preclip((stream) => stream);
  const path = geoPath(projection).digits(1);
  const shapes = features.map((feature) => ({ feature, d: path(feature as unknown as GeoPermissibleObjects) ?? '' }));
  return { shapes, evenOdd: planar, point: (lon, lat) => projection([lon, lat]) ?? null };
}

function Hatch({ id, angle, background, line }: { id: string; angle: number; background: string; line: string }) {
  return (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform={`rotate(${angle})`}>
      <rect width="6" height="6" fill={background} />
      <line x1="0" y1="0" x2="0" y2="6" stroke={line} strokeWidth="1.5" />
    </pattern>
  );
}

export default function SvgMap(props: RendererProps) {
  const { collection, fills, scheme, selected, onSelect, describe, label, text } = props;
  const palette = PALETTES[scheme];
  const uid = useId().replace(/:/g, '');
  const reportedId = `${HATCH_REPORTED}-${uid}`;
  const disputedId = `${HATCH_DISPUTED}-${uid}`;
  const { shapes, evenOdd, point } = useMemo(() => project(collection), [collection]);
  const circles = useMemo(() => (props.symbols ? symbolPoints(areaAnchors(collection), props.symbols) : []), [collection, props.symbols]);
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<TooltipState | null>(null);
  const keys = useAreaKeyboard(collection, selected, onSelect);
  const helpId = `${uid}-keys`;

  const onKeyDown = (e: KeyboardEvent) => {
    if (keys.onKey(e)) {
      e.preventDefault();
      setTip(null);
    }
  };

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
  const focusedId = keys.focused?.id;
  const focused = focusedId !== undefined ? shapes.filter((s) => s.feature.id === focusedId) : [];

  return (
    <div className="geo-map geo-map--svg" ref={box} onPointerLeave={() => setTip(null)}>
      {/* One tab stop; "application" passes the arrow keys to the map instead of the screen reader. */}
      <div
        className="geo-map__focus-target"
        role="application"
        aria-label={label}
        aria-describedby={helpId}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onBlur={keys.clear}
        data-testid="map-keyboard"
      >
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" focusable="false" data-testid="svg-map">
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
                fillRule={evenOdd ? 'evenodd' : undefined}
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
          {circles.length > 0 && (
            <g data-testid="map-symbols" pointerEvents="none">
              {circles.map((c) => {
                const xy = point(c.lon, c.lat);
                return xy ? (
                  <circle key={c.geoId} cx={xy[0]} cy={xy[1]} r={c.radius} fill={palette.symbol} fillOpacity={0.75} stroke={palette.surface} strokeWidth={1} data-geo={c.geoId} />
                ) : null;
              })}
            </g>
          )}
          {chosen.map(({ feature: f, d }) => (
            <path key={`sel-${f.id}`} d={d} fill="none" stroke={palette.selected} strokeWidth={2} pointerEvents="none" data-testid="map-selected" />
          ))}
          {focused.map(({ feature: f, d }) => (
            <g key={`focus-${f.id}`} pointerEvents="none" data-testid="map-focused" data-focused={f.id}>
              <path d={d} fill="none" stroke={palette.surface} strokeWidth={5} />
              <path d={d} fill="none" stroke={palette.selected} strokeWidth={2.5} strokeDasharray="4 2" />
            </g>
          ))}
        </svg>
      </div>
      <FocusStatus helpId={helpId} help={text.help} focused={keys.focused} describe={describe} />
      <MapTooltip tip={tip} />
    </div>
  );
}
