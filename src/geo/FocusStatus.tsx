// What the keyboard user is on: the focused area's name and value, shown under the map and announced
// politely. The keyboard help sits in a disclosure (UX-05): closed it takes one line under the map, and
// the map's own description still points at it, so a screen reader reads the help with the map.
import type { BoundaryFeature } from '@/core';
import { useLang } from '@/i18n';

export function FocusStatus({ helpId, help, focused, describe }: { helpId: string; help: string; focused: BoundaryFeature | null; describe: (f: BoundaryFeature) => string }) {
  const { t } = useLang();
  return (
    <div className="geo-map__keys">
      <p className="geo-map__focus" aria-live="polite" data-testid="map-focus">
        {focused ? describe(focused) : ''}
      </p>
      <details className="geo-map__help-box" data-testid="map-keys-help">
        <summary>{t('map.keysHelp')}</summary>
        <p id={helpId} className="geo-map__help">
          {help}
        </p>
      </details>
    </div>
  );
}
