// WebGL detection for the map chooser (R-UX-06). Without WebGL the SVG map is used from the start.
// Ported from Zero Hunger Explorer src/maps/AtlasMap.tsx (isWebGLAvailable) at 57f67c3: probe once per
// page and release the probe context at once, because browsers cap live contexts and drop the oldest,
// which would be the map's own.
let cached: boolean | null = null;

export function webglAvailable(): boolean {
  if (cached !== null) return cached;
  cached = false;
  // jsdom has no canvas implementation and reports an error on every getContext call.
  if (typeof document === 'undefined' || /jsdom/i.test(navigator.userAgent)) return cached;
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null;
    cached = Boolean(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    cached = false;
  }
  return cached;
}
