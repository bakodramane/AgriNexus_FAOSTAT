// Simple map (R-UX-06): an SVG world map drawn with d3-geo in the Equal Earth projection, an
// equal-area projection, so the size of each country is not distorted the way Web Mercator distorts it.
// Used when WebGL is unavailable or fails, and whenever the reader picks the simple map. Ported from
// the d3-geo pattern of Zero Hunger Explorer src/components/map/WorldMap.tsx (geoEqualEarth, fitSize)
// at the SHA pinned in docs/UPSTREAM_AUDIT.md.
import { geoEqualEarth, type GeoPermissibleObjects, geoPath } from 'd3-geo';
import { type KeyboardEvent, type PointerEvent, type RefObject, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { BoundaryCollection, BoundaryFeature } from '@/core';
import { HATCH_DISPUTED, HATCH_REPORTED, PALETTES } from './palette';
import { useForcedColors } from './scheme';
import { rewindForD3 } from './rewind';
import { FocusStatus } from './FocusStatus';
import { MapTooltip, type TooltipState } from './Tooltip';
import { areaAnchors } from './keyboard';
import { FlowLabels, flowLabelLayout } from './FlowLabels';
import type { LonLat } from './flows';
import { featureColour, type FlowOverlay, isReported, type RendererProps, symbolPoints } from './types';
import { useAreaKeyboard } from './useAreaKeyboard';
import { comparisonCamera, MAX_SPLIT_ZOOM } from './sync';

export const SVG_WIDTH = 960;
export const SVG_HEIGHT = 470;
const WIDTH = SVG_WIDTH;
const HEIGHT = SVG_HEIGHT;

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
interface Projected {
  shapes: Shape[];
  evenOdd: boolean;
  point: (lon: number, lat: number) => [number, number] | null;
  /** Path of a line already cut at the antimeridian (flow lines, M3-07). */
  line: (points: readonly LonLat[]) => string;
}

export function projectEqualEarth(collection: BoundaryCollection): Projected {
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
  return {
    shapes,
    evenOdd: planar,
    point: (lon, lat) => projection([lon, lat]) ?? null,
    line: (points) => path({ type: 'LineString', coordinates: points as LonLat[] }) ?? '',
  };
}

function Hatch({ id, angle, background, line }: { id: string; angle: number; background: string; line: string }) {
  return (
    <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform={`rotate(${angle})`}>
      <rect width="6" height="6" fill={background} />
      <line x1="0" y1="0" x2="0" y2="6" stroke={line} strokeWidth="1.5" />
    </pattern>
  );
}

/**
 * Distinct class patterns for forced-colours (Windows High Contrast) mode (R-UX-06, P-SH-15):
 * combines the class colour with a monochrome-safe CanvasText pattern so classes never rely on
 * colour alone. Rendered only when `(forced-colors: active)` matches.
 */
function ForcedClassPattern({ id, index, fill }: { id: string; index: number; fill: string }) {
  const variant = index % 5;
  return (
    <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse">
      <rect width="8" height="8" fill={fill} />
      {variant === 0 && <circle cx="4" cy="4" r="0.9" fill="CanvasText" />}
      {variant === 1 && (
        <>
          <circle cx="2" cy="2" r="1.1" fill="CanvasText" />
          <circle cx="6" cy="6" r="1.1" fill="CanvasText" />
        </>
      )}
      {variant === 2 && <line x1="0" y1="4" x2="8" y2="4" stroke="CanvasText" strokeWidth="1.2" />}
      {variant === 3 && <line x1="4" y1="0" x2="4" y2="8" stroke="CanvasText" strokeWidth="1.2" />}
      {variant === 4 && (
        <>
          <line x1="0" y1="4" x2="8" y2="4" stroke="CanvasText" strokeWidth="1.2" />
          <line x1="4" y1="0" x2="4" y2="8" stroke="CanvasText" strokeWidth="1.2" />
        </>
      )}
    </pattern>
  );
}

export default function SvgMap(props: RendererProps) {
  const { collection, fills, colours, scheme, selected, onSelect, describe, label, text, camera } = props;
  const palette = PALETTES[scheme];
  const forcedColors = useForcedColors();
  const uid = useId().replace(/:/g, '');
  const reportedId = `${HATCH_REPORTED}-${uid}`;
  const disputedId = `${HATCH_DISPUTED}-${uid}`;
  const classPatternId = (i: number) => `agrinexus-hc-class-${i}-${uid}`;
  const { shapes, evenOdd, point, line } = useMemo(() => projectEqualEarth(collection), [collection]);
  const circles = useMemo(() => (props.symbols ? symbolPoints(areaAnchors(collection), props.symbols) : []), [collection, props.symbols]);
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<TooltipState | null>(null);
  const keys = useAreaKeyboard(collection, selected, onSelect);
  const helpId = `${uid}-keys`;
  const width = useWidth(box);
  const current = camera?.view ?? { lon: 0, lat: 0, zoom: 0 };
  const centre = camera?.view ? point(current.lon, current.lat) : null;
  const zoomScale = 2 ** current.zoom;
  const viewWidth = WIDTH / zoomScale;
  const viewHeight = HEIGHT / zoomScale;
  const viewBox = centre
    ? `${centre[0] - viewWidth / 2} ${centre[1] - viewHeight / 2} ${viewWidth} ${viewHeight}`
    : `0 0 ${WIDTH} ${HEIGHT}`;
  const zoom = (step: number) => camera?.onChange(comparisonCamera(current.lon, current.lat, current.zoom + step));

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const pan = 30 / zoomScale;
    const offsets: Record<string, [number, number]> = { ArrowLeft: [-pan, 0], ArrowRight: [pan, 0], ArrowUp: [0, pan], ArrowDown: [0, -pan] };
    const offset = camera && e.shiftKey ? offsets[e.key] : undefined;
    if (camera && offset) {
      camera.onChange(comparisonCamera(current.lon + offset[0], current.lat + offset[1], current.zoom));
    } else if (camera && ['+', '=', '-', '_'].includes(e.key)) {
      zoom(e.key === '+' || e.key === '=' ? 1 : -1);
    } else if (!keys.onKey(e)) {
      return;
    }
    e.preventDefault();
    setTip(null);
  };

  const fillOf = (f: BoundaryFeature): string => {
    if (f.properties.treatment === 'disputed_no_value') return `url(#${disputedId})`;
    if (isReported(f, fills)) return `url(#${reportedId})`;
    if (forcedColors && f.properties.treatment === 'value' && f.properties.geo_id) {
      const fill = fills.get(f.properties.geo_id);
      if (fill?.kind === 'class' && colours[fill.index]) return `url(#${classPatternId(fill.index)})`;
    }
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
        <svg viewBox={viewBox} aria-hidden="true" focusable="false" data-testid="svg-map">
          <defs>
            <Hatch id={reportedId} angle={45} background={palette.noData} line={forcedColors ? 'CanvasText' : palette.hatch} />
            <Hatch id={disputedId} angle={135} background={palette.noData} line={forcedColors ? 'CanvasText' : palette.hatch} />
            {forcedColors &&
              colours.map((c, i) => <ForcedClassPattern key={i} id={classPatternId(i)} index={i} fill={c} />)}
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
          {props.flows && (
            <FlowLayer
              flows={props.flows}
              line={line}
              point={point}
              scheme={scheme}
              uid={uid}
              width={width}
              onHover={(e, text) => {
                const rect = box.current?.getBoundingClientRect();
                if (rect) setTip(text ? { x: e.clientX - rect.left, y: e.clientY - rect.top, text } : null);
              }}
            />
          )}
          {/* A halo under the outline: one of the two lines has 3:1 against any fill (WCAG 1.4.11). */}
          {chosen.map(({ feature: f, d }) => (
            <g key={`sel-${f.id}`} pointerEvents="none">
              <path d={d} fill="none" stroke={palette.surface} strokeWidth={4} data-testid="map-selected-halo" />
              <path d={d} fill="none" stroke={palette.selected} strokeWidth={2} data-testid="map-selected" />
            </g>
          ))}
          {focused.map(({ feature: f, d }) => (
            <g key={`focus-${f.id}`} pointerEvents="none" data-testid="map-focused" data-focused={f.id}>
              <path d={d} fill="none" stroke={palette.surface} strokeWidth={5} />
              <path d={d} fill="none" stroke={palette.selected} strokeWidth={2.5} strokeDasharray="4 2" />
            </g>
          ))}
        </svg>
      </div>
      {camera && (
        <div className="geo-frame__switch">
          <button type="button" aria-label={text.zoomIn} onClick={() => zoom(1)} disabled={current.zoom >= MAX_SPLIT_ZOOM}>+</button>
          <button type="button" aria-label={text.zoomOut} onClick={() => zoom(-1)} disabled={current.zoom === 0}>−</button>
        </div>
      )}
      <FocusStatus helpId={helpId} help={text.help} focused={keys.focused} describe={describe} />
      <MapTooltip tip={tip} />
    </div>
  );
}

/** Rendered width of the map in CSS pixels, so labels keep a readable size on a phone (FTN map.ts). */
function useWidth(box: RefObject<HTMLDivElement | null>): number {
  const [width, setWidth] = useState(WIDTH);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth || WIDTH));
    observer.observe(el);
    return () => observer.disconnect();
  }, [box]);
  return width;
}

interface FlowLayerProps {
  flows: FlowOverlay;
  line: (points: readonly LonLat[]) => string;
  point: (lon: number, lat: number) => [number, number] | null;
  scheme: RendererProps['scheme'];
  uid: string;
  width: number;
  onHover: (e: PointerEvent, text: string | null) => void;
}

/**
 * Flow lines, arrowheads, partner dots, the reporter's ring, and labels (M3-07), after Food Trade Navigator
 * src/map.ts: one arrowhead marker per colour, the smallest lines drawn last so they stay visible, and
 * labels at a readable size on narrow screens (scale = 0.95 / pixels per unit, from 1 to 2.4).
 */
function FlowLayer({ flows, line, point, scheme, uid, width, onHover }: FlowLayerProps) {
  const palette = PALETTES[scheme];
  const unitsPerPixel = WIDTH / Math.max(1, width);
  const scale = Math.min(2.4, Math.max(1, 0.95 * unitsPerPixel));
  const project = (p: LonLat) => point(p[0], p[1]);
  const layout = flowLabelLayout(flows, project, { left: 2, top: 2, right: WIDTH - 2, bottom: HEIGHT - 2 }, scale, scale);
  const origin = project(flows.reporter.lonLat);
  const arrow = `${uid}-arrow`;
  const arrowSelected = `${uid}-arrow-selected`;
  return (
    <g data-testid="flow-layer" data-lines={flows.lines.length}>
      <defs>
        {[
          [arrow, palette.flow],
          [arrowSelected, palette.flowSelected],
        ].map(([id, colour]) => (
          <marker key={id} id={id} viewBox="0 0 10 10" refX={9} refY={5} markerWidth={8 * scale} markerHeight={8 * scale} orient="auto" markerUnits="userSpaceOnUse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill={colour} />
          </marker>
        ))}
      </defs>
      {[...flows.lines].reverse().map((l) => {
        const isSelected = l.geoId === flows.selected;
        const text = flows.describe(l.geoId);
        return (
          <g
            key={l.geoId}
            data-flow={l.geoId}
            data-selected={isSelected ? 'true' : undefined}
            className="geo-map__flow"
            onClick={() => flows.onPartner(l.geoId)}
            onPointerMove={(e) => {
              e.stopPropagation();
              onHover(e, text);
            }}
          >
            {l.parts.map((part, i) => (
              <path
                key={i}
                d={line(part)}
                fill="none"
                stroke={isSelected ? palette.flowSelected : palette.flow}
                strokeOpacity={0.8}
                strokeLinecap="round"
                strokeWidth={l.width * scale * (isSelected ? 1.3 : 1)}
                markerEnd={i === l.parts.length - 1 ? `url(#${isSelected ? arrowSelected : arrow})` : undefined}
              />
            ))}
          </g>
        );
      })}
      {flows.lines.map((l) => {
        const xy = project(l.partnerPoint);
        return xy ? (
          <circle
            key={`dot-${l.geoId}`}
            cx={xy[0]}
            cy={xy[1]}
            r={3.1 * scale}
            fill={l.geoId === flows.selected ? palette.flowSelected : palette.flow}
            stroke={palette.surface}
            strokeWidth={1.2}
            className="geo-map__flow"
            onClick={() => flows.onPartner(l.geoId)}
          />
        ) : null;
      })}
      {origin && (
        <g pointerEvents="none" data-testid="flow-reporter" data-geo={flows.reporter.geoId}>
          <circle cx={origin[0]} cy={origin[1]} r={10 * scale} fill={palette.surface} fillOpacity={0.6} stroke={palette.selected} strokeWidth={1} />
          <circle cx={origin[0]} cy={origin[1]} r={5.6 * scale} fill={palette.selected} stroke={palette.surface} strokeWidth={1.2} />
        </g>
      )}
      <FlowLabels layout={layout} scale={scale} selected={flows.selected} colours={{ text: palette.selected, halo: palette.surface, selected: palette.flowSelected }} />
    </g>
  );
}
