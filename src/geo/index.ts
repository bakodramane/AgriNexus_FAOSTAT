// Public surface of src/geo: map renderers, the chooser, legend, and palette.
export { GeoMap, type MapRenderer } from './GeoMap';
export { Legend, type LegendClass, type LegendProps } from './Legend';
export { classColours, type ColourScheme, MAX_CLASSES, type MapFill, type MapPalette, PALETTES } from './palette';
export { useColourScheme } from './scheme';
export { default as SvgMap, rewindForD3 } from './SvgMap';
export { featureColour, isReported, type MapViewProps } from './types';
export { webglAvailable } from './webgl';
export { hatchImage } from './hatch';
