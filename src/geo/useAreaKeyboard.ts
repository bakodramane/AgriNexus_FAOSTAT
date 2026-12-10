// Keyboard focus on map areas, shared by both renderers (R-UX-06). The map is one tab stop; inside it
// the arrow keys move a visible focus between areas, Enter or Space selects the focused area, and
// Escape leaves it. The focused area's name and value are shown and announced.
import { type KeyboardEvent, useCallback, useMemo, useState } from 'react';
import type { BoundaryCollection, BoundaryFeature } from '@/core';
import { type AreaAnchor, areaAnchors, initialFocus, isMapKey, moveFocus } from './keyboard';

export interface AreaKeyboard {
  /** The focused feature, or null when no area has keyboard focus. */
  focused: BoundaryFeature | null;
  focusedAnchor: AreaAnchor | null;
  /** Handles a key; returns true when the key was used (the caller then prevents its default). */
  onKey: (e: Pick<KeyboardEvent, 'key'>) => boolean;
  /** Clears the area focus (when the map loses focus). */
  clear: () => void;
}

interface Anchors {
  collection: BoundaryCollection;
  anchors: AreaAnchor[];
  byId: Map<string, AreaAnchor>;
}

export function useAreaKeyboard(collection: BoundaryCollection, selected: string | null, onSelect: (geoId: string) => void): AreaKeyboard {
  const features = useMemo(() => new Map(collection.features.map((f) => [String(f.id), f])), [collection]);
  // Anchors take a pass over every polygon, so they are worked out on the first key press, not on the
  // first render of the map (R-PERF: time to a usable map).
  const [cache, setCache] = useState<Anchors | null>(null);
  const known = cache?.collection === collection ? cache : null;
  const anchorsFor = useCallback((): Anchors => {
    if (known) return known;
    const anchors = areaAnchors(collection);
    const next = { collection, anchors, byId: new Map(anchors.map((a) => [a.id, a])) };
    setCache(next);
    return next;
  }, [collection, known]);
  const [focusId, setFocusId] = useState<string | null>(null);
  // A new boundary file drops a focus that no longer exists.
  const current = focusId !== null && features.has(focusId) ? focusId : null;

  const onKey = useCallback(
    (e: Pick<KeyboardEvent, 'key'>): boolean => {
      if (isMapKey(e.key)) {
        const { anchors } = anchorsFor();
        setFocusId(current === null ? initialFocus(anchors, selected) : moveFocus(anchors, current, e.key));
        return true;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        const anchor = current !== null ? anchorsFor().byId.get(current) : undefined;
        if (anchor?.selectable && anchor.geoId) {
          onSelect(anchor.geoId);
          return true;
        }
        return false;
      }
      if (e.key === 'Escape' && current !== null) {
        setFocusId(null);
        return true;
      }
      return false;
    },
    [anchorsFor, current, selected, onSelect],
  );

  const clear = useCallback(() => setFocusId(null), []);

  return {
    focused: current !== null ? (features.get(current) ?? null) : null,
    // Set only after a key press, so the anchors are already worked out.
    focusedAnchor: current !== null ? (known?.byId.get(current) ?? null) : null,
    onKey,
    clear,
  };
}
