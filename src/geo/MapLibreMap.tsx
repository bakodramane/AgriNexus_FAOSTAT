// Interactive map (R-UX-01): MapLibre GL JS over the release's own boundary file. The style has a
// background layer and the release's GeoJSON only: no tiles, fonts, or other network requests.
// The style, layer stack, and hatch images follow AgriWorld src/maps/WorldMap.tsx at ee36c4a
// (background-only style, attributionControl off, addImage patterns, fill/hatch/border/highlight
// layers); context-loss handling follows Zero Hunger Explorer src/maps/AtlasMap.tsx at 57f67c3.
// Loaded lazily, so the initial shell stays within its size budget.
import { type ExpressionSpecification, Map as MLMap, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// MapLibre 6 derives its worker URL at run time, which the bundler cannot see; the worker file is
// self-contained, so it is emitted as an asset and its URL handed over (same origin, no blob URL).
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useRef, useState } from 'react';
import type { BoundaryCollection, BoundaryFeature } from '@/core';
import { hatchImage } from './hatch';
import { HATCH_DISPUTED, HATCH_REPORTED, type MapPalette, PALETTES } from './palette';
import { MapTooltip, type TooltipState } from './Tooltip';
import type { MapViewProps } from './types';

function bounds(collection: BoundaryCollection): [[number, number], [number, number]] {
  let w = 180;
  let s = 90;
  let e = -180;
  let n = -90;
  const visit = (rings: [number, number][][]) => {
    for (const ring of rings) {
      for (const [x, y] of ring) {
        if (x < w) w = x;
        if (x > e) e = x;
        if (y < s) s = y;
        if (y > n) n = y;
      }
    }
  };
  for (const f of collection.features) {
    if (f.geometry.type === 'Polygon') visit(f.geometry.coordinates);
    else f.geometry.coordinates.forEach(visit);
  }
  // Web Mercator cannot show the poles.
  return [
    [w, Math.max(s, -60)],
    [e, Math.min(n, 84)],
  ];
}

/** Matches no feature; replaced once the fills are known. */
setWorkerUrl(workerUrl);

const MATCH_NONE: ExpressionSpecification = ['in', ['coalesce', ['get', 'geo_id'], ''], ['literal', []]];

function fillExpression(props: MapViewProps, palette: MapPalette): ExpressionSpecification | string {
  const pairs: string[] = [];
  for (const [geoId, fill] of props.fills) {
    const colour = fill.kind === 'class' ? props.colours[fill.index] : undefined;
    if (colour) pairs.push(geoId, colour);
  }
  if (pairs.length === 0) return palette.noData;
  return ['match', ['coalesce', ['get', 'geo_id'], ''], ...pairs, palette.noData] as unknown as ExpressionSpecification;
}

function reportedIds(props: MapViewProps): string[] {
  return [...props.fills].filter(([, f]) => f.kind === 'reported').map(([id]) => id);
}

function paint(map: MLMap, props: MapViewProps): void {
  const palette = PALETTES[props.scheme];
  map.setPaintProperty('background', 'background-color', palette.surface);
  map.setPaintProperty('areas', 'fill-color', fillExpression(props, palette));
  map.setPaintProperty('borders', 'line-color', palette.outline);
  map.setPaintProperty('selected', 'line-color', palette.selected);
  for (const [id, rising] of [
    [HATCH_REPORTED, true],
    [HATCH_DISPUTED, false],
  ] as const) {
    const image = hatchImage(palette.noData, palette.hatch, rising);
    if (map.hasImage(id)) map.updateImage(id, image);
    else map.addImage(id, image, { pixelRatio: 2 });
  }
  map.setFilter('reported', ['in', ['coalesce', ['get', 'geo_id'], ''], ['literal', reportedIds(props)]]);
  // Without a selection nothing is outlined (a null geo_id must never match).
  map.setFilter('selected', props.selected ? ['==', ['get', 'geo_id'], props.selected] : MATCH_NONE);
}

export interface MapLibreMapProps extends MapViewProps {
  /** Labels of the zoom buttons in the interface language. */
  controls: { zoomIn: string; zoomOut: string };
}

export default function MapLibreMap(props: MapLibreMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const latest = useRef(props);
  const [ready, setReady] = useState(false);
  const [tip, setTip] = useState<TooltipState | null>(null);
  const [epoch, setEpoch] = useState(0);
  const [fatal, setFatal] = useState<Error | null>(null);
  if (fatal) throw fatal; // handled by the chooser's error boundary: it falls back to the SVG map

  useEffect(() => {
    latest.current = props;
  });

  const { collection } = props;
  const { zoomIn, zoomOut } = props.controls;

  useEffect(() => {
    if (!container.current) return;
    const palette = PALETTES[latest.current.scheme];
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const map = new MLMap({
      container: container.current,
      style: { version: 8, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': palette.surface } }] },
      bounds: bounds(collection),
      fitBoundsOptions: { padding: 8 },
      // Below zoom 0 so the whole world fits a 360 px screen.
      minZoom: -2,
      maxZoom: 7,
      attributionControl: false,
      renderWorldCopies: false,
      dragRotate: false,
      pitchWithRotate: false,
      locale: { 'NavigationControl.ZoomIn': zoomIn, 'NavigationControl.ZoomOut': zoomOut },
      fadeDuration: reduceMotion ? 0 : 300,
    });
    mapRef.current = map;
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    map.getCanvas().setAttribute('aria-label', latest.current.label);

    let restoreTimer: ReturnType<typeof setTimeout> | undefined;
    map.on('webglcontextlost', () => {
      clearTimeout(restoreTimer);
      restoreTimer = setTimeout(() => setEpoch((n) => n + 1), 3000);
    });
    map.on('webglcontextrestored', () => clearTimeout(restoreTimer));
    map.on('error', (e) => {
      if (!map.loaded()) setFatal(new Error(e.error?.message ?? 'map failed to load'));
    });

    map.on('load', () => {
      map.addSource('boundaries', { type: 'geojson', data: collection as unknown as GeoJSON.FeatureCollection });
      const notDisputed: ExpressionSpecification = ['!=', ['get', 'treatment'], 'disputed_no_value'];
      map.addLayer({ id: 'areas', type: 'fill', source: 'boundaries', filter: notDisputed, paint: { 'fill-color': palette.noData } });
      map.addLayer({ id: 'reported', type: 'fill', source: 'boundaries', filter: MATCH_NONE, paint: { 'fill-pattern': HATCH_REPORTED } });
      map.addLayer({
        id: 'disputed',
        type: 'fill',
        source: 'boundaries',
        filter: ['==', ['get', 'treatment'], 'disputed_no_value'],
        paint: { 'fill-pattern': HATCH_DISPUTED },
      });
      map.addLayer({ id: 'borders', type: 'line', source: 'boundaries', paint: { 'line-color': palette.outline, 'line-width': 0.5 } });
      map.addLayer({ id: 'selected', type: 'line', source: 'boundaries', filter: MATCH_NONE, paint: { 'line-color': palette.selected, 'line-width': 2 } });
      paint(map, latest.current);
      setReady(true);
    });

    const describeAt = (feature: BoundaryFeature | undefined, x: number, y: number) =>
      setTip(feature ? { x, y, text: latest.current.describe(feature) } : null);
    for (const layer of ['areas', 'disputed']) {
      map.on('mousemove', layer, (e) => {
        const f = e.features?.[0] as unknown as BoundaryFeature | undefined;
        map.getCanvas().style.cursor = f?.properties.treatment === 'value' ? 'pointer' : '';
        describeAt(f, e.point.x, e.point.y);
      });
      map.on('mouseleave', layer, () => {
        map.getCanvas().style.cursor = '';
        setTip(null);
      });
    }
    map.on('click', 'areas', (e) => {
      const f = e.features?.[0];
      const geoId = f?.properties.geo_id as unknown;
      if (f?.properties.treatment === 'value' && typeof geoId === 'string') latest.current.onSelect(geoId);
    });

    return () => {
      clearTimeout(restoreTimer);
      setReady(false);
      mapRef.current = null;
      map.remove();
    };
  }, [collection, epoch, zoomIn, zoomOut]);

  const { fills, colours, scheme, selected, label } = props;
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    paint(map, latest.current);
    map.getCanvas().setAttribute('aria-label', label);
  }, [ready, fills, colours, scheme, selected, label]);

  return (
    <div className="geo-map geo-map--gl" data-testid="gl-map" data-ready={ready ? 'true' : 'false'}>
      <div ref={container} className="geo-map__canvas" />
      <MapTooltip tip={tip} />
    </div>
  );
}
