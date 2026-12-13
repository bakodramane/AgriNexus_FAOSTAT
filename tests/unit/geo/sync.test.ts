import { describe, expect, it, vi } from 'vitest';
import type { Camera } from '@/core';
import { type CameraMap, CameraSync } from '@/geo/sync';

function cameraMap(initial: Camera) {
  let camera = initial;
  const listeners = new Set<() => void>();
  const move = (next: Camera) => {
    camera = next;
    listeners.forEach((listener) => listener());
  };
  const map = {
    getCamera: () => camera,
    jumpTo: vi.fn(move),
    onMove(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  } satisfies CameraMap;
  return { map, move };
}

describe('split map camera sync (P-SH-06)', () => {
  const home = { lon: 0, lat: 0, zoom: 0 };
  const france = { lon: 2, lat: 46, zoom: 4 };
  const egypt = { lon: 30, lat: 26, zoom: 3 };

  it('aligns a newly registered pane and ignores the follower’s synchronous move event', () => {
    const sync = new CameraSync();
    const left = cameraMap(france);
    const right = cameraMap(home);
    sync.register('left', left.map);
    sync.register('right', right.map);
    expect(right.map.getCamera()).toEqual(france);
    right.move(egypt);
    expect(left.map.jumpTo).toHaveBeenCalledExactlyOnceWith(egypt);
    expect(right.map.jumpTo).toHaveBeenCalledExactlyOnceWith(france);
  });

  it('preserves the unlinked cameras, explicitly aligns on re-link, and deregisters a renderer', () => {
    const sync = new CameraSync(false);
    const left = cameraMap(france);
    const right = cameraMap(home);
    sync.register('left', left.map);
    const unregister = sync.register('right', right.map);
    expect(right.map.getCamera()).toEqual(home);
    right.move(egypt);
    expect(left.map.getCamera()).toEqual(france);
    sync.setLinked(true);
    sync.alignTo('left');
    expect(right.map.getCamera()).toEqual(france);
    unregister();
    right.move(egypt);
    left.move(home);
    expect(right.map.getCamera()).toEqual(egypt);
    expect(left.map.getCamera()).toEqual(home);
  });
});
