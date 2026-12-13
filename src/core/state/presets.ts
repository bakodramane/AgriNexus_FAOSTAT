// Adapted from AgriClimate Explorer frontend/src/state/presets.ts at 91c798385a7ac1ad943e9e23da0d4f5b237becd8 (MIT).
import type { Geography } from '../contracts';
import type { ClimatePresetId, ViewState } from './model';

export const TEMPERATURE_ANOMALY = 'faostat.et.7020.7271';
const MAIZE_YIELD = 'faostat.qcl.56.5412';

export interface AvailablePreset {
  left: string;
  right: string;
  kind: 'temperature-yield' | 'levels' | 'change' | 'two-years';
  from?: string;
  rightPeriod?: string;
  africa?: true;
}

export const CLIMATE_PRESET_PARAMETERS: Readonly<Record<ClimatePresetId, AvailablePreset | null>> = {
  'yield-temperature': { left: MAIZE_YIELD, right: TEMPERATURE_ANOMALY, kind: 'temperature-yield' },
  'sahel-millet': { left: 'faostat.qcl.79.5412', right: TEMPERATURE_ANOMALY, kind: 'temperature-yield', africa: true },
  'yield-rainfall': null,
  'sorghum-spi': null,
  'irrigation-water-stress': { left: 'faostat.rl.6690.7252', right: 'faostat.sdgb.24027-_T.6121', kind: 'levels' },
  'cropland-forest-change': { left: 'faostat.rl.6620.5110', right: 'faostat.rl.6646.5110', kind: 'change', from: '2000' },
  'production-emissions': { left: 'faostat.qcl.56.5510', right: 'faostat.gt.6996.723113.source-3050', kind: 'levels' },
  'same-indicator-years': { left: MAIZE_YIELD, right: MAIZE_YIELD, kind: 'two-years', rightPeriod: '2000' },
};

// UNSD M49 Africa (002), the same reviewed country and territory crosswalk used by config/trade.yaml.
const AFRICA = new Set([
  '012', '024', '072', '086', '108', '120', '132', '140', '148', '174', '175', '178', '180', '204', '226',
  '231', '232', '260', '262', '266', '270', '288', '324', '384', '404', '426', '430', '434', '450', '454',
  '466', '478', '480', '504', '508', '516', '562', '566', '624', '638', '646', '654', '678', '686', '690',
  '694', '706', '710', '716', '728', '729', '732', '748', '768', '788', '800', '818', '834', '854', '894',
]);

export function africaIncludes(geo: Geography | undefined): boolean {
  return Boolean(geo?.m49 && AFRICA.has(geo.m49));
}

export function climatePresetView(
  view: ViewState, id: ClimatePresetId, geography: string | null, yieldSeries?: string,
): ViewState | null {
  const preset = CLIMATE_PRESET_PARAMETERS[id];
  if (!preset) return null;
  const linked = !preset.rightPeriod;
  const camera = preset.africa ? { lon: 18, lat: 5, zoom: 1.4 } : null;
  return {
    ...view,
    module: 'compare',
    geography,
    indicator: yieldSeries ?? preset.left,
    preset: id,
    period: yieldSeries ? view.period : null,
    changeFrom: preset.from ?? null,
    camera,
    splitMap: yieldSeries ? null : {
      indicator: preset.right, linked, period: preset.rightPeriod ?? null,
      geography: linked ? null : geography, camera: null,
    },
  };
}
