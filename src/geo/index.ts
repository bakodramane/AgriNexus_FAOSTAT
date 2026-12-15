// Public surface of src/geo: map renderers, the chooser, legend, and palette.
export { GeoMap, type MapRenderer } from './GeoMap';
export { Legend, type LegendClass, type LegendProps } from './Legend';
export { classColours, type ColourScheme, divergingColours, MAX_CLASSES, type MapFill, type MapPalette, PALETTES } from './palette';
export {
  applyThemePreference,
  getThemePreference,
  resetThemePreferenceForTest,
  setThemePreference,
  useColourScheme,
  useForcedColors,
  useReducedMotion,
  useThemePreference,
} from './scheme';
export { default as SvgMap } from './SvgMap';
export { rewindForD3 } from './rewind';
export { featureColour, isReported, MAX_SYMBOL_RADIUS, type MapText, type MapViewProps, type RendererProps, symbolPoints } from './types';
export { type AreaAnchor, areaAnchors, initialFocus, isMapKey, type MapKey, moveFocus } from './keyboard';
export { webglAvailable } from './webgl';
export { hatchImage } from './hatch';
export { arcEnds, endBearing, type FlowDirection, type FlowLine, flowLines, type FlowPartner, type LonLat, splitAtAntimeridian } from './flows';
export type { FlowOverlay, MapCamera } from './types';
export { CameraSync, type MapSide } from './sync';
