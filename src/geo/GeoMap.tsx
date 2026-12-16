// Map chooser (R-UX-06): the interactive MapLibre map where WebGL works, the SVG map otherwise. A
// reader can switch to the simple map at any time (lighter, and the same on every device), and a
// MapLibre failure falls back to the SVG map with a notice instead of an empty frame.
import { Component, type ComponentType, type FocusEvent, type ReactNode, useEffect, useId, useState } from 'react';
import { effectiveProjection, type MapProjection } from '@/core';
import { useLang } from '@/i18n';
import './geo.css';
import SvgMap from './SvgMap';
import type { MapText, MapViewProps, RendererProps } from './types';
import { webglAvailable } from './webgl';

/** The interactive renderer once its code has arrived; kept so later maps start with it. */
let loadedRenderer: ComponentType<RendererProps> | null = null;
let pendingRenderer: Promise<ComponentType<RendererProps>> | null = null;

/** One request for the renderer's code; a failed one is forgotten, so that a later map asks again. */
function loadRenderer(): Promise<ComponentType<RendererProps>> {
  pendingRenderer ??= import('./MapLibreMap').then(
    (module) => (loadedRenderer = module.default),
    (error: unknown) => {
      pendingRenderer = null;
      throw error;
    },
  );
  return pendingRenderer;
}

class Fallback extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch() {
    this.props.onError();
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

export type MapRenderer = 'interactive' | 'simple';

export interface GeoMapProps extends MapViewProps {
  /**
   * Start with the simple map even where WebGL works (low-bandwidth mode, P-SH-16): the interactive
   * map's code and worker are then fetched only if the reader asks for it.
   */
  startSimple?: boolean;
}

export function GeoMap({ startSimple = false, projection, onProjectionChange, ...props }: GeoMapProps) {
  const { t } = useLang();
  const canUseGl = webglAvailable();
  const [choice, setChoice] = useState<MapRenderer>(canUseGl && !startSimple ? 'interactive' : 'simple');
  const [localProjection, setLocalProjection] = useState<MapProjection>('flat');
  const [failed, setFailed] = useState(false);
  const flowNoteId = `${useId().replace(/:/g, '')}-globe-flow`;
  const interactive = choice === 'interactive' && canUseGl && !failed;
  // The simple map stands in while the interactive map's code loads. It is not swapped out while it has
  // keyboard focus: that would drop the reader's focus, area, and announcement (WCAG 2.1.1, 2.4.3).
  const [MapLibreMap, setMapLibreMap] = useState(() => loadedRenderer);
  const [inUse, setInUse] = useState(false);
  const Renderer = interactive && !inUse ? MapLibreMap : null;
  // Asked for while rendering, not in the effect below: an effect waits for the stand-in map to be drawn,
  // which held the request back by most of a second on a slow phone (M6-05). The effect reports a failure.
  if (interactive && !MapLibreMap) loadRenderer().catch(() => {});
  useEffect(() => {
    if (!interactive || MapLibreMap) return;
    let current = true;
    loadRenderer().then(
      (renderer) => {
        if (current) setMapLibreMap(() => renderer);
      },
      () => {
        if (current) setFailed(true);
      },
    );
    return () => {
      current = false;
    };
  }, [interactive, MapLibreMap]);
  const leftStandIn = (e: FocusEvent<HTMLDivElement>) => {
    // Switching browser tabs blurs the element but leaves it focused: that is not leaving the map.
    if (e.target === document.activeElement || e.currentTarget.contains(e.relatedTarget)) return;
    setInUse(false);
  };
  const hasFlows = Boolean(props.flows);
  const requestedProjection = projection ?? localProjection;
  const activeProjection = effectiveProjection(requestedProjection, hasFlows);
  const setProjection = (next: MapProjection) => {
    if (hasFlows && next === 'globe') return;
    if (onProjectionChange) onProjectionChange(next);
    else setLocalProjection(next);
  };
  const text: MapText = {
    help: t(Renderer || props.camera ? 'map.keys.interactive' : 'map.keys.simple'),
    zoomIn: t('map.zoomIn'),
    zoomOut: t('map.zoomOut'),
    move: t('map.move.label'),
    moveLeft: t('map.move.left'),
    moveUp: t('map.move.up'),
    moveDown: t('map.move.down'),
    moveRight: t('map.move.right'),
  };

  return (
    <div className="geo-frame" data-renderer={interactive ? 'interactive' : 'simple'}>
      {canUseGl && !failed && (
        <>
          <div className="geo-frame__controls">
            <div role="group" aria-label={t('map.rendererLabel')} className="geo-frame__switch">
              {(['interactive', 'simple'] as const).map((r) => (
                <button key={r} type="button" aria-pressed={choice === r} onClick={() => setChoice(r)} data-testid={`map-${r}`}>
                  {t(`map.renderer.${r}`)}
                </button>
              ))}
            </div>
            {interactive && (
              <div role="group" aria-label={t('map.projectionLabel')} className="geo-frame__switch" data-testid="map-projection-switch">
                <button
                  type="button"
                  aria-pressed={activeProjection === 'flat'}
                  onClick={() => setProjection('flat')}
                  data-testid="map-proj-flat"
                >
                  {t('map.projection.flat')}
                </button>
                <button
                  type="button"
                  aria-pressed={activeProjection === 'globe'}
                  disabled={hasFlows}
                  aria-describedby={hasFlows ? flowNoteId : undefined}
                  onClick={() => setProjection('globe')}
                  data-testid="map-proj-globe"
                >
                  {t('map.projection.globe')}
                </button>
              </div>
            )}
          </div>
          {interactive && hasFlows && (
            <p className="geo-frame__note" id={flowNoteId} data-testid="map-globe-flow-note">
              {t('map.globeFlowDisabled')}
            </p>
          )}
        </>
      )}
      {failed && (
        <p role="status" data-testid="map-fallback">
          {t('map.fallback')}
        </p>
      )}
      {Renderer ? (
        <Fallback onError={() => setFailed(true)}>
          <Renderer {...props} projection={activeProjection} text={text} />
        </Fallback>
      ) : (
        <div onFocus={() => setInUse(true)} onBlur={leftStandIn}>
          <SvgMap {...props} text={text} />
        </div>
      )}
    </div>
  );
}
