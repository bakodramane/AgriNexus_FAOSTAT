// Adapted from AgriClimate Explorer frontend/src/maps/sync.ts at
// 91c798385a7ac1ad943e9e23da0d4f5b237becd8 (MIT). The re-entrancy lock and
// alignTo behaviour operate on renderer adapters and use a camera relative to the world view.
import type { Camera } from '@/core';

export type MapSide = 'left' | 'right';

export interface CameraMap {
  getCamera: () => Camera;
  jumpTo: (camera: Camera) => void;
  onMove: (listener: () => void) => () => void;
}

export class CameraSync {
  private maps = new Map<MapSide, CameraMap>();
  private locked = false;

  constructor(private linked = true) {}

  setLinked(linked: boolean): void {
    this.linked = linked;
  }

  get aligning(): boolean {
    return this.locked;
  }

  register(side: MapSide, map: CameraMap): () => void {
    const leader = this.maps.values().next().value;
    const stop = map.onMove(() => {
      if (this.linked && !this.locked) this.alignTo(side);
    });
    this.maps.set(side, map);
    if (leader && this.linked) this.restore(side, leader.getCamera());
    return () => {
      stop();
      if (this.maps.get(side) === map) this.maps.delete(side);
    };
  }

  /** Re-align followers, for example when the reader links the panes again. */
  alignTo(side: MapSide): void {
    const camera = this.maps.get(side)?.getCamera();
    if (!camera) return;
    const follower = this.maps.get(side === 'left' ? 'right' : 'left');
    this.jump(follower, camera);
  }

  restore(side: MapSide, camera: Camera): void {
    this.jump(this.maps.get(side), camera);
  }

  private jump(map: CameraMap | undefined, camera: Camera): void {
    if (!map || this.locked) return;
    this.locked = true;
    try {
      map.jumpTo(camera);
    } finally {
      this.locked = false;
    }
  }
}

export const MAX_SPLIT_ZOOM = 7;

export function comparisonCamera(lon: number, lat: number, zoom: number): Camera {
  return {
    lon: ((lon + 180) % 360 + 360) % 360 - 180,
    lat: Math.max(-85, Math.min(85, lat)),
    zoom: Math.max(0, Math.min(MAX_SPLIT_ZOOM, zoom)),
  };
}
