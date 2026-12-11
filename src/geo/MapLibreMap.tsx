// Interactive map (R-UX-01): MapLibre GL JS over the release's own boundary file. The style has a
// background layer and the release's GeoJSON only: no tiles, fonts, or other network requests.
// The style, layer stack, and hatch images follow AgriWorld src/maps/WorldMap.tsx at ee36c4a
// (background-only style, attributionControl off, addImage patterns, fill/hatch/border/highlight
// layers); context-loss handling follows Zero Hunger Explorer src/maps/AtlasMap.tsx at 57f67c3.
// Loaded lazily, so the initial shell stays within its size budget.
import { type ExpressionSpecification, type GeoJSONSource, Map as MLMap, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
// MapLibre 6 derives its worker URL at run time, which the bundler cannot see; the worker file is
// self-contained, so it is emitted as an asset and its URL handed over (same origin, no blob URL).
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { BoundaryCollection, BoundaryFeature } from '@/core';
import { hatchImage } from './hatch';
import { HATCH_DISPUTED, HATCH_REPORTED, PALETTES } from './palette';
import { FocusStatus } from './FocusStatus';
import { MapTooltip, type TooltipState } from './Tooltip';
import { areaAnchors } from './keyboard';
import { type MapViewProps, type RendererProps, symbolPoints } from './types';
import { useAreaKeyboard } from './useAreaKeyboard';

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

/** What was last sent to a map, so a repaint sends only what changed (R-PERF, filter response). */
interface Applied {
  scheme: MapViewProps['scheme'] | null;
  colours: Map<string, string | null>;
  filters: Map<string, string>;
}

const applied = new WeakMap<MLMap, Applied>();

/**
 * Brings the map in line with the props. Area colours are feature state, which MapLibre applies
 * without re-processing the boundary geometry; a changed colour expression or layer filter would
 * make it rebuild every tile. Filters (hatched, selected, focused) are set only when they change.
 */
function paint(map: MLMap, props: MapViewProps, focusId: string | null): void {
  const palette = PALETTES[props.scheme];
  let mem = applied.get(map);
  if (!mem) {
    mem = { scheme: null, colours: new Map(), filters: new Map() };
    applied.set(map, mem);
  }
  if (mem.scheme !== props.scheme) {
    map.setPaintProperty('background', 'background-color', palette.surface);
    map.setPaintProperty('areas', 'fill-color', ['coalesce', ['feature-state', 'colour'], palette.noData]);
    map.setPaintProperty('borders', 'line-color', palette.outline);
    map.setPaintProperty('selected', 'line-color', palette.selected);
    map.setPaintProperty('focus-halo', 'line-color', palette.surface);
    map.setPaintProperty('focused', 'line-color', palette.selected);
    for (const [id, rising] of [
      [HATCH_REPORTED, true],
      [HATCH_DISPUTED, false],
    ] as const) {
      const image = hatchImage(palette.noData, palette.hatch, rising);
      if (map.hasImage(id)) map.updateImage(id, image);
      else map.addImage(id, image, { pixelRatio: 2 });
    }
    mem.scheme = props.scheme;
  }

  const reported: string[] = [];
  for (const f of props.collection.features) {
    const { geo_id: geoId, treatment } = f.properties;
    if (treatment !== 'value' || !geoId) continue;
    const fill = props.fills.get(geoId);
    if (fill?.kind === 'reported') reported.push(geoId);
    const colour = fill?.kind === 'class' ? (props.colours[fill.index] ?? null) : null;
    const id = String(f.id);
    if (!mem.colours.has(id) || mem.colours.get(id) !== colour) {
      map.setFeatureState({ source: 'boundaries', id }, { colour });
      mem.colours.set(id, colour);
    }
  }
  const setFilter = (layer: string, filter: ExpressionSpecification) => {
    const key = JSON.stringify(filter);
    if (mem.filters.get(layer) === key) return;
    map.setFilter(layer, filter);
    mem.filters.set(layer, key);
  };
  setFilter('reported', ['in', ['coalesce', ['get', 'geo_id'], ''], ['literal', reported.sort()]]);
  // Without a selection nothing is outlined (a null geo_id must never match).
  setFilter('selected', props.selected ? ['==', ['get', 'geo_id'], props.selected] : MATCH_NONE);
  const focus: ExpressionSpecification = focusId !== null ? ['==', ['get', 'feature_id'], focusId] : MATCH_NONE;
  setFilter('focus-halo', focus);
  setFilter('focused', focus);
}

/** Feature ids are strings, which MapLibre does not keep, so each feature carries its id as a property. */
function withFeatureIds(collection: BoundaryCollection): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: collection.features.map((f) => ({ ...f, properties: { ...f.properties, feature_id: String(f.id) } })),
  } as unknown as GeoJSON.FeatureCollection;
}

/** Keys that move the camera, since the arrow keys move between areas. */
const PAN: Record<string, [number, number]> = { ArrowLeft: [-120, 0], ArrowRight: [120, 0], ArrowUp: [0, -120], ArrowDown: [0, 120] };

export default function MapLibreMap(props: RendererProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const latest = useRef(props);
  const [ready, setReady] = useState(false);
  const [tip, setTip] = useState<TooltipState | null>(null);
  const [epoch, setEpoch] = useState(0);
  const [fatal, setFatal] = useState<Error | null>(null);
  const helpId = `${useId().replace(/:/g, '')}-keys`;
  const keys = useAreaKeyboard(props.collection, props.selected, props.onSelect);
  const focusId = keys.focused ? String(keys.focused.id) : null;
  const onKeyRef = useRef<(e: KeyboardEvent) => void>(() => undefined);
  const clearRef = useRef(keys.clear);
  if (fatal) throw fatal; // handled by the chooser's error boundary: it falls back to the SVG map

  useEffect(() => {
    latest.current = props;
    clearRef.current = keys.clear;
    onKeyRef.current = (e: KeyboardEvent) => {
      const map = mapRef.current;
      if (!map || e.altKey || e.ctrlKey || e.metaKey) return;
      const pan = e.shiftKey ? PAN[e.key] : undefined;
      let used = true;
      if (pan) map.panBy(pan);
      else if (e.key === '+' || e.key === '=') map.zoomIn();
      else if (e.key === '-' || e.key === '_') map.zoomOut();
      else used = keys.onKey(e);
      if (used) {
        e.preventDefault();
        setTip(null);
      }
    };
  });

  const { collection } = props;
  const { zoomIn, zoomOut } = props.text;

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
    // The map's own arrow-key panning gives way to moving between areas (handled below).
    map.keyboard.disable();
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    const canvas = map.getCanvas();
    canvas.setAttribute('aria-label', latest.current.label);
    // "application" passes the arrow keys to the map instead of the screen reader.
    canvas.setAttribute('role', 'application');
    canvas.setAttribute('aria-describedby', helpId);
    canvas.setAttribute('tabindex', '0');
    const onKeyDown = (e: KeyboardEvent) => onKeyRef.current(e);
    const onBlur = () => clearRef.current();
    canvas.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('blur', onBlur);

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
      // promoteId: feature state is keyed by the boundary file's own feature ids.
      map.addSource('boundaries', { type: 'geojson', data: withFeatureIds(collection), promoteId: 'feature_id' });
      const notDisputed: ExpressionSpecification = ['!=', ['get', 'treatment'], 'disputed_no_value'];
      map.addLayer({ id: 'areas', type: 'fill', source: 'boundaries', filter: notDisputed, paint: { 'fill-color': ['coalesce', ['feature-state', 'colour'], palette.noData] } });
      map.addLayer({ id: 'reported', type: 'fill', source: 'boundaries', filter: MATCH_NONE, paint: { 'fill-pattern': HATCH_REPORTED } });
      map.addLayer({
        id: 'disputed',
        type: 'fill',
        source: 'boundaries',
        filter: ['==', ['get', 'treatment'], 'disputed_no_value'],
        paint: { 'fill-pattern': HATCH_DISPUTED },
      });
      map.addLayer({ id: 'borders', type: 'line', source: 'boundaries', paint: { 'line-color': palette.outline, 'line-width': 0.5 } });
      // Proportional symbols (P-SH-05): radius from the data, no floor; a ring of the surface colour.
      map.addSource('symbols', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({
        id: 'symbols',
        type: 'circle',
        source: 'symbols',
        paint: { 'circle-radius': ['get', 'radius'], 'circle-color': palette.symbol, 'circle-opacity': 0.75, 'circle-stroke-color': palette.surface, 'circle-stroke-width': 1 },
      });
      map.addLayer({ id: 'selected', type: 'line', source: 'boundaries', filter: MATCH_NONE, paint: { 'line-color': palette.selected, 'line-width': 2 } });
      // Keyboard focus: a dashed line on a halo of the surface colour, visible on every fill.
      map.addLayer({ id: 'focus-halo', type: 'line', source: 'boundaries', filter: MATCH_NONE, paint: { 'line-color': palette.surface, 'line-width': 5 } });
      map.addLayer({
        id: 'focused',
        type: 'line',
        source: 'boundaries',
        filter: MATCH_NONE,
        paint: { 'line-color': palette.selected, 'line-width': 2.5, 'line-dasharray': [2, 1] },
      });
      paint(map, latest.current, null);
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
      canvas.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('blur', onBlur);
      clearTimeout(restoreTimer);
      setReady(false);
      mapRef.current = null;
      map.remove();
    };
  }, [collection, epoch, zoomIn, zoomOut, helpId]);

  const { fills, colours, scheme, selected, label } = props;
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    paint(map, latest.current, focusId);
    map.getCanvas().setAttribute('aria-label', label);
  }, [ready, fills, colours, scheme, selected, label, focusId]);

  const { symbols } = props;
  const anchors = useMemo(() => areaAnchors(collection), [collection]);
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const points = symbols ? symbolPoints(anchors, symbols) : [];
    const source = map.getSource('symbols') as GeoJSONSource | undefined;
    source?.setData({
      type: 'FeatureCollection',
      features: points.map((p) => ({ type: 'Feature', properties: { geo_id: p.geoId, radius: p.radius }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } })),
    });
    const palette = PALETTES[scheme];
    map.setPaintProperty('symbols', 'circle-color', palette.symbol);
    map.setPaintProperty('symbols', 'circle-stroke-color', palette.surface);
  }, [ready, symbols, anchors, scheme]);

  // Bring the focused area into view when it is off screen.
  const anchor = keys.focusedAnchor;
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !anchor) return;
    if (map.getBounds().contains([anchor.lon, anchor.lat])) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    map.easeTo({ center: [anchor.lon, anchor.lat], duration: reduceMotion ? 0 : 300 });
  }, [ready, anchor]);

  return (
    <div className="geo-map geo-map--gl" data-testid="gl-map" data-ready={ready ? 'true' : 'false'}>
      <div ref={container} className="geo-map__canvas" />
      <FocusStatus helpId={helpId} help={props.text.help} focused={keys.focused} describe={props.describe} />
      <MapTooltip tip={tip} />
    </div>
  );
}
