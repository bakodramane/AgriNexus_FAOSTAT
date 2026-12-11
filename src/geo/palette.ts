// Choropleth colours (R-STAT-05, R-UX-06). One blue hue, light to dark, in five classes; on a dark
// surface the same steps run the other way, so small values recede into the background in both modes.
// "No data" is a plain neutral grey. A reported value without a number (missing, suppressed, not
// applicable, censored) is grey plus a 45° hatch, and a disputed area is grey plus a 135° hatch, so
// neither can be read as zero. Checked with the dataviz palette validator (decision D-24): each grey
// is at least ΔE 15 from every class in normal vision and ΔE 8 under colour-vision deficiency.

export type ColourScheme = 'light' | 'dark';

/** Steps 200, 300, 400, 550, and 700 of the reference blue ramp. */
const BLUE_5 = ['#9dc8f7', '#6aabf1', '#338ced', '#1b64be', '#0e3d7e'] as const;
/** Steps 650, 500, 350, 250, and 100: low values stay dark on a dark surface. */
const BLUE_5_DARK = ['#0f4a96', '#2370cd', '#519ced', '#84b9f3', '#cce3fd'] as const;

export const MAX_CLASSES = BLUE_5.length;

export interface MapPalette {
  surface: string;
  /** Colours for 1 to MAX_CLASSES classes, lowest first. */
  ramp: readonly string[];
  noData: string;
  hatch: string;
  outline: string;
  selected: string;
  /** Areas with a value under proportional symbols (P-SH-05): ΔE ≥ 15 from "No data", also under CVD. */
  symbolBase: string;
  /** Circle fill; circles carry a 1 px ring of the surface colour where they overlap. */
  symbol: string;
  /**
   * Flow lines and the selected partner's line (M3-07). Checked with the dataviz palette validator: the
   * pair passes every check against its surface, and each is at least 4.2:1 against the land grey.
   */
  flow: string;
  flowSelected: string;
}

export const PALETTES: Readonly<Record<ColourScheme, MapPalette>> = {
  light: {
    surface: '#fbfbf8',
    ramp: BLUE_5,
    noData: '#eeeeea',
    hatch: '#767b77',
    outline: '#fbfbf8',
    selected: '#1b1f1d',
    symbolBase: '#b3b6ae',
    symbol: '#1b64be',
    flow: '#1b64be',
    flowSelected: '#b4520f',
  },
  dark: {
    surface: '#141816',
    ramp: BLUE_5_DARK,
    noData: '#262a28',
    hatch: '#a3aaa5',
    outline: '#141816',
    selected: '#ecefea',
    symbolBase: '#525850',
    symbol: '#84b9f3',
    flow: '#519ced',
    flowSelected: '#cf7433',
  },
};

/** Colours for `n` classes: the whole ramp for five, evenly spaced steps for fewer. */
export function classColours(n: number, scheme: ColourScheme): string[] {
  const ramp = PALETTES[scheme].ramp;
  if (n <= 0) return [];
  if (n >= ramp.length) return [...ramp];
  if (n === 1) return [ramp[Math.floor(ramp.length / 2)] as string];
  return Array.from({ length: n }, (_, i) => ramp[Math.round((i * (ramp.length - 1)) / (n - 1))] as string);
}

/**
 * Zero-centred diverging classes (R-STAT-05, M2-07): red below zero, blue above, a neutral grey class
 * around zero, lowest first. The grey is darker than "No data" on a light surface and lighter on a dark
 * one. Checked with the dataviz palette validator: adjacent classes at least ΔE 15 apart in normal vision
 * and 8 under colour-vision deficiency, and every class at least ΔE 15 and 8 from the "No data" grey.
 */
const DIVERGING_5: Readonly<Record<ColourScheme, readonly string[]>> = {
  light: ['#8f1d1a', '#d94a48', '#abada8', '#2f7fd6', '#0e3d7e'],
  dark: ['#f19a98', '#b83535', '#626764', '#2370cd', '#84b9f3'],
};

/** Colours of diverging classes: always five (two per arm and the neutral one). */
export function divergingColours(n: number, scheme: ColourScheme): string[] {
  const ramp = DIVERGING_5[scheme];
  return n === ramp.length ? [...ramp] : classColours(n, scheme);
}

/** What the map shows for one geography. */
export type MapFill =
  | { kind: 'class'; index: number }
  /** An observation exists but carries no number to colour (missing, suppressed, n/a, censored). */
  | { kind: 'reported' };

export const HATCH_REPORTED = 'agrinexus-hatch-reported';
export const HATCH_DISPUTED = 'agrinexus-hatch-disputed';
