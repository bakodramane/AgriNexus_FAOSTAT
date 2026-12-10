// What the keyboard user is on: the focused area's name and value, shown under the map and announced
// politely. The keyboard help stays visible, so sighted keyboard users can read it too.
import type { BoundaryFeature } from '@/core';

export function FocusStatus({ helpId, help, focused, describe }: { helpId: string; help: string; focused: BoundaryFeature | null; describe: (f: BoundaryFeature) => string }) {
  return (
    <div className="geo-map__keys">
      <p id={helpId} className="geo-map__help">
        {help}
      </p>
      <p className="geo-map__focus" aria-live="polite" data-testid="map-focus">
        {focused ? describe(focused) : ''}
      </p>
    </div>
  );
}
