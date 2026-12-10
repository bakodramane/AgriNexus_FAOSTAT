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
