import { describe, expect, it } from 'vitest';
import { africaIncludes, CLIMATE_PRESETS, CLIMATE_PRESET_PARAMETERS, climatePresetView, DEFAULT_VIEW, type Geography, serialiseHash } from '@/core';
import tradeYaml from '../../../config/trade.yaml?raw';

describe('climate preset parameters (M4-06)', () => {
  const view = { ...DEFAULT_VIEW, module: 'climate' as const, geography: 'm49:854', period: '2024' };

  it('ports the canonical pairs and keeps both rainfall presets unavailable', () => {
    expect(CLIMATE_PRESETS).toHaveLength(8);
    expect(CLIMATE_PRESET_PARAMETERS['yield-temperature']).toMatchObject({ left: 'faostat.qcl.56.5412', right: 'faostat.et.7020.7271', kind: 'temperature-yield' });
    expect(CLIMATE_PRESET_PARAMETERS['sahel-millet']).toMatchObject({ left: 'faostat.qcl.79.5412', africa: true });
    expect(CLIMATE_PRESET_PARAMETERS['irrigation-water-stress']).toMatchObject({ left: 'faostat.rl.6690.7252', right: 'faostat.sdgb.24027-_T.6121' });
    expect(CLIMATE_PRESET_PARAMETERS['production-emissions']).toMatchObject({ left: 'faostat.qcl.56.5510', right: 'faostat.gt.6996.723113.source-3050' });
    for (const id of ['yield-rainfall', 'sorghum-spi'] as const) expect(climatePresetView(view, id, view.geography)).toBeNull();
  });

  it('preserves the cropland baseline and the unlinked comparison year', () => {
    expect(climatePresetView(view, 'cropland-forest-change', view.geography)).toMatchObject({
      changeFrom: '2000', indicator: 'faostat.rl.6620.5110', splitMap: { linked: true, indicator: 'faostat.rl.6646.5110' },
    });
    expect(climatePresetView(view, 'same-indicator-years', view.geography)).toMatchObject({
      geography: 'm49:854', splitMap: { linked: false, period: '2000', geography: 'm49:854' },
    });
  });

  it('opens the selected crop’s published yield with the same area and period', () => {
    const target = climatePresetView(view, 'yield-temperature', view.geography, 'faostat.qcl.79.5412');
    if (!target) throw new Error('The yield comparison is unavailable');
    expect(serialiseHash(target)).toBe('#/compare/m49:854?v=1&p=2024&i=faostat.qcl.79.5412&preset=yield-temperature');
  });

  it('keeps the Africa M49 list aligned with config/trade.yaml regions (M4-07)', () => {
    const members = [...tradeYaml.matchAll(/^\s+'(\d{3})':\s+'(\d{3})'\s*$/gm)];
    expect(members.length).toBeGreaterThan(200);
    for (const [, m49, region] of members) {
      expect(africaIncludes({ m49 } as Geography)).toBe(region === '002');
    }
  });
});
