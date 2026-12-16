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
import { useEffect, useId, useRef, useState } from 'react';
import { type BoundaryCollection, type BoundaryFeature, effectiveProjection } from '@/core';
import { arrowImage, hatchImage } from './hatch';
import { FlowLabels, flowLabelLayout } from './FlowLabels';
import { HATCH_DISPUTED, HATCH_REPORTED, PALETTES } from './palette';
import { applyMapProjection } from './projection';
import { FocusStatus } from './FocusStatus';
import { MapTooltip, type TooltipState } from './Tooltip';
import { areaAnchors } from './keyboard';
import { type FlowOverlay, type MapViewProps, type RendererProps, symbolPoints } from './types';
import { useAreaKeyboard } from './useAreaKeyboard';
import { comparisonCamera, MAX_SPLIT_ZOOM } from './sync';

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

const ARROW = 'agrinexus-flow-arrow';
const ARROW_SELECTED = 'agrinexus-flow-arrow-selected';
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

/** The buttons that move the map with one click or tap, with the key whose pan each one does. */
const MOVES = [
  ['moveLeft', 'ArrowLeft', '←'],
  ['moveUp', 'ArrowUp', '↑'],
  ['moveDown', 'ArrowDown', '↓'],
  ['moveRight', 'ArrowRight', '→'],
] as const;

/** Flow lines, arrow tips, and dots as GeoJSON for the interactive map (M3-07). */
function flowData(flows: FlowOverlay | null | undefined) {
  if (!flows) return { lines: EMPTY, tips: EMPTY, dots: EMPTY, reporter: EMPTY };
  // Largest first in the data, so the smallest lines are drawn last and stay visible (FTN map.ts).
  const ordered = [...flows.lines].reverse();
  const feature = (geometry: GeoJSON.Geometry, properties: Record<string, unknown>): GeoJSON.Feature => ({ type: 'Feature', geometry, properties });
  return {
    lines: {
      type: 'FeatureCollection',
      features: ordered.map((l) =>
        feature({ type: 'MultiLineString', coordinates: l.parts as unknown as number[][][] }, { geo_id: l.geoId, width: l.width, selected: l.geoId === flows.selected }),
      ),
    } as GeoJSON.FeatureCollection,
    tips: {
      type: 'FeatureCollection',
      features: ordered.map((l) =>
        feature({ type: 'Point', coordinates: l.tip }, { geo_id: l.geoId, bearing: l.bearing, size: 0.5 + 0.12 * l.width, selected: l.geoId === flows.selected }),
      ),
    } as GeoJSON.FeatureCollection,
    dots: {
      type: 'FeatureCollection',
      features: ordered.map((l) => feature({ type: 'Point', coordinates: l.partnerPoint }, { geo_id: l.geoId, selected: l.geoId === flows.selected })),
    } as GeoJSON.FeatureCollection,
    reporter: { type: 'FeatureCollection', features: [feature({ type: 'Point', coordinates: flows.reporter.lonLat }, { geo_id: flows.reporter.geoId })] } as GeoJSON.FeatureCollection,
  };
}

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
    map.setPaintProperty('selected-halo', 'line-color', palette.surface);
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
    for (const [id, colour] of [
      [ARROW, palette.flow],
      [ARROW_SELECTED, palette.flowSelected],
    ] as const) {
      const image = arrowImage(colour);
      if (map.hasImage(id)) map.updateImage(id, image);
      else map.addImage(id, image, { pixelRatio: 2 });
    }
    map.setPaintProperty('flow-lines', 'line-color', ['case', ['get', 'selected'], palette.flowSelected, palette.flow]);
    map.setPaintProperty('flow-dots', 'circle-color', ['case', ['get', 'selected'], palette.flowSelected, palette.flow]);
    map.setPaintProperty('flow-dots', 'circle-stroke-color', palette.surface);
    map.setPaintProperty('flow-reporter', 'circle-color', palette.selected);
    map.setPaintProperty('flow-reporter', 'circle-stroke-color', palette.surface);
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
  const chosen: ExpressionSpecification = props.selected ? ['==', ['get', 'geo_id'], props.selected] : MATCH_NONE;
  setFilter('selected-halo', chosen);
  setFilter('selected', chosen);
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
  const [moved, setMoved] = useState(0);
  const [loadedMap, setLoadedMap] = useState<MLMap | null>(null);
  /** Flow lines on screen once the map is idle after their data was set (a marker for tests and npm run perf). */
  const [flowsDrawn, setFlowsDrawn] = useState<number | null>(null);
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
      locale: { 'NavigationControl.ZoomIn': latest.current.text.zoomIn, 'NavigationControl.ZoomOut': latest.current.text.zoomOut },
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
    // Flow labels are placed in screen space, so they follow the camera (one placement per frame).
    let frame = 0;
    map.on('move', () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setMoved((n) => n + 1);
      });
    });
    map.on('resize', () => setMoved((n) => n + 1));
    map.on('sourcedata', (e) => {
      if (e.sourceId === 'flow-lines' && e.isSourceLoaded) setMoved((n) => n + 1);
    });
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
      // Bilateral flows (M3-07): lines, arrowheads turned to each line's bearing, partner dots, and the reporter.
      for (const id of ['flow-lines', 'flow-tips', 'flow-dots', 'flow-reporter']) map.addSource(id, { type: 'geojson', data: EMPTY });
      map.addLayer({
        id: 'flow-lines',
        type: 'line',
        source: 'flow-lines',
        layout: { 'line-cap': 'round' },
        paint: { 'line-color': palette.flow, 'line-opacity': 0.8, 'line-width': ['*', ['get', 'width'], ['case', ['get', 'selected'], 1.3, 1]] },
      });
      map.addLayer({
        id: 'flow-tips',
        type: 'symbol',
        source: 'flow-tips',
        layout: {
          'icon-image': ['case', ['get', 'selected'], ARROW_SELECTED, ARROW],
          'icon-rotate': ['get', 'bearing'],
          'icon-rotation-alignment': 'map',
          'icon-size': ['get', 'size'],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      });
      map.addLayer({
        id: 'flow-dots',
        type: 'circle',
        source: 'flow-dots',
        paint: { 'circle-radius': 3.5, 'circle-color': palette.flow, 'circle-stroke-color': palette.surface, 'circle-stroke-width': 1.2 },
      });
      map.addLayer({
        id: 'flow-reporter',
        type: 'circle',
        source: 'flow-reporter',
        paint: { 'circle-radius': 5.6, 'circle-color': palette.selected, 'circle-stroke-color': palette.surface, 'circle-stroke-width': 1.5 },
      });
      map.addLayer({ id: 'selected-halo', type: 'line', source: 'boundaries', filter: MATCH_NONE, paint: { 'line-color': palette.surface, 'line-width': 4 } });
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
      setLoadedMap(map);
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
    for (const layer of ['flow-lines', 'flow-dots']) {
      map.on('mousemove', layer, (e) => {
        const geoId = e.features?.[0]?.properties.geo_id as unknown;
        const flows = latest.current.flows;
        if (!flows || typeof geoId !== 'string') return;
        map.getCanvas().style.cursor = 'pointer';
        setTip({ x: e.point.x, y: e.point.y, text: flows.describe(geoId) });
      });
      map.on('click', layer, (e) => {
        const geoId = e.features?.[0]?.properties.geo_id as unknown;
        if (typeof geoId === 'string') latest.current.flows?.onPartner(geoId);
      });
    }
    map.on('click', 'areas', (e) => {
      // A click on a flow line or dot above the area picks the partner, not the area.
      if (latest.current.flows && map.queryRenderedFeatures(e.point, { layers: ['flow-lines', 'flow-dots'] }).length) return;
      const f = e.features?.[0];
      const geoId = f?.properties.geo_id as unknown;
      if (f?.properties.treatment === 'value' && typeof geoId === 'string') latest.current.onSelect(geoId);
    });

    return () => {
      canvas.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('blur', onBlur);
      clearTimeout(restoreTimer);
      setReady(false);
      setLoadedMap(null);
      mapRef.current = null;
      map.remove();
    };
  }, [collection, epoch, helpId]);

  useEffect(() => {
    const el = container.current;
    if (!ready || !el) return;
    const zin = el.querySelector<HTMLButtonElement>('.maplibregl-ctrl-zoom-in');
    const zout = el.querySelector<HTMLButtonElement>('.maplibregl-ctrl-zoom-out');
    if (zin) {
      zin.setAttribute('aria-label', zoomIn);
      zin.title = zoomIn;
    }
    if (zout) {
      zout.setAttribute('aria-label', zoomOut);
      zout.title = zoomOut;
    }
  }, [ready, zoomIn, zoomOut]);

  const { fills, colours, scheme, selected, label } = props;
  const activeProjection = effectiveProjection(props.projection ?? 'flat', Boolean(props.flows));
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    paint(map, latest.current, focusId);
    map.getCanvas().setAttribute('aria-label', label);
  }, [ready, fills, colours, scheme, selected, label, focusId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    applyMapProjection(map, activeProjection, reduceMotion);
  }, [ready, activeProjection]);

  const { symbols } = props;
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const points = symbols ? symbolPoints(areaAnchors(collection), symbols) : [];
    const source = map.getSource('symbols') as GeoJSONSource | undefined;
    source?.setData({
      type: 'FeatureCollection',
      features: points.map((p) => ({ type: 'Feature', properties: { geo_id: p.geoId, radius: p.radius }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } })),
    });
    const palette = PALETTES[scheme];
    map.setPaintProperty('symbols', 'circle-color', palette.symbol);
    map.setPaintProperty('symbols', 'circle-stroke-color', palette.surface);
  }, [ready, symbols, collection, scheme]);

  const { flows } = props;
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const data = flowData(flows);
    (map.getSource('flow-lines') as GeoJSONSource | undefined)?.setData(data.lines);
    (map.getSource('flow-tips') as GeoJSONSource | undefined)?.setData(data.tips);
    (map.getSource('flow-dots') as GeoJSONSource | undefined)?.setData(data.dots);
    (map.getSource('flow-reporter') as GeoJSONSource | undefined)?.setData(data.reporter);
    let current = true;
    const count = flows ? flows.lines.length : null;
    map.once('idle', () => {
      if (current) setFlowsDrawn(count);
    });
    map.triggerRepaint();
    return () => {
      current = false;
    };
  }, [ready, flows]);

  const { side, sync, view: splitView } = props.camera ?? {};
  const home = useRef<{ lon: number; lat: number; zoom: number } | null>(null);
  useEffect(() => {
    const map = loadedMap;
    if (!map || !sync || !side) return;
    const { lng, lat } = map.getCenter();
    const zoom = map.getZoom();
    const base = { lon: lng, lat, zoom };
    home.current = base;
    map.setMinZoom(zoom);
    map.setMaxZoom(zoom + MAX_SPLIT_ZOOM);
    const getCamera = () => {
      const { lng, lat } = map.getCenter();
      return comparisonCamera(lng, lat, map.getZoom() - base.zoom);
    };
    const unregister = sync.register(side, {
      getCamera,
      jumpTo: (camera) => map.jumpTo({ center: [camera.lon, camera.lat], zoom: base.zoom + camera.zoom }),
      onMove: (listener) => {
        map.on('move', listener);
        return () => { map.off('move', listener); };
      },
    });
    const settled = () => {
      const camera = getCamera();
      map.getCanvas().dataset.zoom = camera.zoom.toFixed(2);
      if (!sync.aligning) latest.current.camera?.onChange(camera);
    };
    map.on('moveend', settled);
    return () => {
      unregister();
      map.off('moveend', settled);
      home.current = null;
    };
  }, [loadedMap, side, sync]);

  const splitLon = splitView?.lon;
  const splitLat = splitView?.lat;
  const splitZoom = splitView?.zoom;
  useEffect(() => {
    if (!loadedMap || !side || !sync || !home.current) return;
    const { lon, lat } = home.current;
    sync.restore(side, comparisonCamera(splitLon ?? lon, splitLat ?? lat, splitZoom ?? 0));
  }, [loadedMap, side, sync, splitLon, splitLat, splitZoom]);

  const panBy = (key: keyof typeof PAN) => {
    const offset = PAN[key];
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (offset) mapRef.current?.panBy(offset, { duration: reduceMotion ? 0 : 300 });
  };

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
    <div
      className="geo-map geo-map--gl"
      data-testid="gl-map"
      data-ready={ready ? 'true' : 'false'}
      data-projection={activeProjection}
      data-flows-drawn={flowsDrawn === null ? undefined : flowsDrawn}
    >
      <div ref={container} className="geo-map__canvas" />
      {ready && flows && loadedMap && <GlFlowLabels map={loadedMap} flows={flows} scheme={props.scheme} epoch={moved} />}
      {/* A pan needs no drag (WCAG 2.5.7). */}
      <div role="group" aria-label={props.text.move} className="geo-frame__switch geo-map__move">
        {MOVES.map(([name, key, arrow]) => (
          <button key={name} type="button" aria-label={props.text[name]} title={props.text[name]} onClick={() => panBy(key)} data-testid={`map-${name}`}>
            {arrow}
          </button>
        ))}
      </div>
      <FocusStatus helpId={helpId} help={props.text.help} focused={keys.focused} describe={props.describe} />
      <MapTooltip tip={tip} />
    </div>
  );
}

/** Flow labels over the interactive map, in CSS pixels; the map style has no fonts, so they are SVG text. */
function GlFlowLabels({ map, flows, scheme, epoch }: { map: MLMap; flows: FlowOverlay; scheme: MapViewProps['scheme']; epoch: number }) {
  const canvas = map.getCanvas();
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const palette = PALETTES[scheme];
  const project = (p: [number, number]): [number, number] | null => {
    const xy = map.project(p);
    return Number.isFinite(xy.x) && Number.isFinite(xy.y) ? [xy.x, xy.y] : null;
  };
  // The zoom buttons (top right) stay clear of labels.
  const layout = flowLabelLayout(flows, project, { left: 2, top: 2, right: Math.max(2, width - 44), bottom: height - 2 });
  return (
    <svg className="geo-map__flow-labels" width={width} height={height} aria-hidden="true" focusable="false" data-epoch={epoch}>
      <FlowLabels layout={layout} scale={1} selected={flows.selected} colours={{ text: palette.selected, halo: palette.surface, selected: palette.flowSelected }} />
    </svg>
  );
}
