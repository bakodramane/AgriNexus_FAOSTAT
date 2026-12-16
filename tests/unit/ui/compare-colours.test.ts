// Comparison lines must stand out from their surface (WCAG 1.4.11, M6-04).
import { describe, expect, it } from 'vitest';
import { PALETTES } from '@/geo/palette';
import { COMPARE_COLOURS } from '@/ui/compare';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
};

describe('comparison line colours', () => {
  it.each(['light', 'dark'] as const)('are at least 3:1 against the %s surface', (scheme) => {
    for (const colour of COMPARE_COLOURS[scheme]) expect(contrast(colour, PALETTES[scheme].surface), colour).toBeGreaterThanOrEqual(3);
  });
});
