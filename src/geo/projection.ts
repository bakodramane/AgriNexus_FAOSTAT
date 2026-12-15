// Native MapLibre GL JS globe projection toggle helper (M5-10; P-SH-07, R-STAT-05).
// Reference: AgriWorld src/maps/WorldMap.tsx (MIT, ee36c4af0673bcd0ce6c13b675715d525d95a63a) and
// AgriClimate Explorer frontend/src/App.tsx (MIT, 91c798385a7ac1ad943e9e23da0d4f5b237becd8).
// Imported only inside the lazy MapLibreMap chunk so cold loads and simple-map sessions pay zero cost.
import type { Map as MLMap } from 'maplibre-gl';
import type { MapProjection } from '@/core';

/**
 * Switch the MapLibre map between Mercator ('flat') and native 3D globe ('globe').
 * Under `prefers-reduced-motion`, stops any in-progress transition and applies immediately with zero animation.
 */
export function applyMapProjection(map: MLMap, projection: MapProjection, reduceMotion: boolean): void {
  if (reduceMotion) map.stop();
  map.setProjection({ type: projection === 'globe' ? 'globe' : 'mercator' });
  if (reduceMotion) {
    // Ensure no camera easing runs when switching projection under reduced motion.
    map.jumpTo({ center: map.getCenter(), zoom: map.getZoom(), bearing: 0, pitch: 0 });
  }
}
