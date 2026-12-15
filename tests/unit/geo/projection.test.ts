// MapLibre globe projection helper tests (M5-10; P-SH-07, R-STAT-05, R-UX-06).
import type { Map as MLMap } from 'maplibre-gl';
import { describe, expect, it, vi } from 'vitest';
import { applyMapProjection } from '@/geo/projection';

function fakeMap() {
  return {
    setProjection: vi.fn(),
    stop: vi.fn(),
    jumpTo: vi.fn(),
    getCenter: vi.fn(() => ({ lng: 10, lat: 20 })),
    getZoom: vi.fn(() => 1.5),
  };
}

describe('applyMapProjection (P-SH-07)', () => {
  it('applies native MapLibre globe and mercator projections without extra dependencies', () => {
    const map = fakeMap();
    applyMapProjection(map as unknown as MLMap, 'globe', false);
    expect(map.setProjection).toHaveBeenCalledWith({ type: 'globe' });
    expect(map.stop).not.toHaveBeenCalled();

    applyMapProjection(map as unknown as MLMap, 'flat', false);
    expect(map.setProjection).toHaveBeenLastCalledWith({ type: 'mercator' });
  });

  it('cancels animation and jumps immediately under prefers-reduced-motion', () => {
    const map = fakeMap();
    applyMapProjection(map as unknown as MLMap, 'globe', true);
    expect(map.stop).toHaveBeenCalledTimes(1);
    expect(map.setProjection).toHaveBeenCalledWith({ type: 'globe' });
    expect(map.jumpTo).toHaveBeenCalledWith({ center: { lng: 10, lat: 20 }, zoom: 1.5, bearing: 0, pitch: 0 });
  });
});
