// Hatch tiles for the MapLibre map, built as raw RGBA so no 2D canvas is needed.
const SIZE = 16;

function hexRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** A 16 px tile of diagonal lines on the no-data grey; `rising` picks 45° rather than 135°. */
export function hatchImage(background: string, line: string, rising: boolean) {
  const data = new Uint8Array(SIZE * SIZE * 4);
  const bg = hexRgb(background);
  const fg = hexRgb(line);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const d = ((rising ? x + y : x - y) % 8 + 8) % 8;
      const c = d < 2 ? fg : bg;
      data.set([c[0], c[1], c[2], 255], (y * SIZE + x) * 4);
    }
  }
  return { width: SIZE, height: SIZE, data };
}

/**
 * A 24 px arrowhead pointing north, for the flow lines of the interactive map (M3-07), built as raw RGBA
 * like the hatch tiles; MapLibre turns it to each line's bearing. Edges are softened by coverage sampling.
 */
export function arrowImage(colour: string) {
  const size = 24;
  const data = new Uint8Array(size * size * 4);
  const [r, g, b] = hexRgb(colour);
  // Triangle (12, 2) → (22, 22) → (2, 22), sampled 4 × 4 per pixel.
  const inside = (x: number, y: number) => y <= 22 && y >= 2 && Math.abs(x - 12) <= ((y - 2) / 20) * 10;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let hits = 0;
      for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) if (inside(x + (sx + 0.5) / 4, y + (sy + 0.5) / 4)) hits++;
      data.set([r, g, b, Math.round((hits / 16) * 255)], (y * size + x) * 4);
    }
  }
  return { width: size, height: size, data };
}
