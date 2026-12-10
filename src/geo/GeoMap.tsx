// Map chooser (R-UX-06): the interactive MapLibre map where WebGL works, the SVG map otherwise. A
// reader can switch to the simple map at any time (lighter, and the same on every device), and a
// MapLibre failure falls back to the SVG map with a notice instead of an empty frame.
import { Component, lazy, type ReactNode, Suspense, useState } from 'react';
import { useLang } from '@/i18n';
import './geo.css';
import SvgMap from './SvgMap';
import type { MapViewProps } from './types';
import { webglAvailable } from './webgl';

const MapLibreMap = lazy(() => import('./MapLibreMap'));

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

export function GeoMap(props: MapViewProps) {
  const { t } = useLang();
  const canUseGl = webglAvailable();
  const [choice, setChoice] = useState<MapRenderer>(canUseGl ? 'interactive' : 'simple');
  const [failed, setFailed] = useState(false);
  const interactive = choice === 'interactive' && canUseGl && !failed;

  return (
    <div className="geo-frame" data-renderer={interactive ? 'interactive' : 'simple'}>
      {canUseGl && !failed && (
        <div role="group" aria-label={t('map.rendererLabel')} className="geo-frame__switch">
          {(['interactive', 'simple'] as const).map((r) => (
            <button key={r} type="button" aria-pressed={choice === r} onClick={() => setChoice(r)} data-testid={`map-${r}`}>
              {t(`map.renderer.${r}`)}
            </button>
          ))}
        </div>
      )}
      {failed && (
        <p role="status" data-testid="map-fallback">
          {t('map.fallback')}
        </p>
      )}
      {interactive ? (
        <Fallback onError={() => setFailed(true)}>
          <Suspense fallback={<SvgMap {...props} />}>
            <MapLibreMap {...props} controls={{ zoomIn: t('map.zoomIn'), zoomOut: t('map.zoomOut') }} />
          </Suspense>
        </Fallback>
      ) : (
        <SvgMap {...props} />
      )}
    </div>
  );
}
