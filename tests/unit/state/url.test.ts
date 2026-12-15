// URL state codec (ADR 0003, R-UX-02, R-UX-04). Rejection vectors are ported from AgriClimate
// Explorer frontend/tests/unit/url_loader.test.ts ("rejects unknown or malicious parameters instead
// of trusting them") and AgriWorld tests/unit/i18n.test.ts ("ignores malicious or unknown values"),
// at the SHAs pinned in docs/UPSTREAM_AUDIT.md, adapted to AgriNexus keys.
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_VIEW,
  effectiveProjection,
  effectiveScale,
  lowBandwidthOn,
  MAX_HASH_LENGTH,
  MODULES,
  onlyCameraChanged,
  parseHash,
  serialiseHash,
  type ViewState,
} from '@/core';

const full: ViewState = {
  module: 'trade',
  lang: 'fr',
  release: '2026.12.0',
  geography: 'm49:854',
  compare: ['m49:854', 'm49:466', 'm49:562'],
  period: '2023',
  changeFrom: '2013',
  periodPolicy: 'latest',
  indicator: 'faostat.QCL.15.5510',
  commodity: '0111',
  partner: 'm49:384',
  measure: 'import_value',
  mapMode: 'symbols',
  projection: 'globe',
  scale: 'quantile',
  lite: true,
  camera: { lon: -1.5, lat: 12.25, zoom: 4.5 },
  splitMap: null,
  preset: null,
  scatter: null,
  story: null,
  storyReduction: null,
  catalogueSeries: null,
  catalogue: null,
};

describe('split maps in the link (M4-05)', () => {
  it('round-trips the right pane and treats changes to either camera as replace-only', () => {
    const hash = '#/compare/m49:854?v=1&p=2023&i=faostat.qcl.56.5510&cam=1,2,3&i2=faostat.qcl.56.5412&link=0&p2=2024&g2=m49:384&cam2=4,5,6';
    const { state, issues } = parseHash(hash);
    expect(issues).toEqual([]);
    expect(serialiseHash(state)).toBe(hash);
    const split = state.splitMap;
    if (!split) throw new Error('The right pane was lost');
    expect(split).toMatchObject({ linked: false, period: '2024', geography: 'm49:384', camera: { lon: 4, lat: 5, zoom: 6 } });
    expect(onlyCameraChanged(state, { ...state, splitMap: { ...split, camera: null } })).toBe(true);
    expect(onlyCameraChanged(state, { ...state, splitMap: { ...split, period: '2023' } })).toBe(false);
  });

  it('reports right settings that are invalid or conflict with linked mode', () => {
    const { state, issues } = parseHash('#/compare?v=1&i2=faostat.qcl.56.5412&p2=2024&g2=nope&cam2=1,2,99');
    expect(state.splitMap).toMatchObject({ linked: true, period: null, geography: null, camera: null });
    expect(issues).toEqual(expect.arrayContaining([
      { key: 'p2', reason: 'conflict' }, { key: 'g2', reason: 'invalid_value' }, { key: 'cam2', reason: 'invalid_value' },
    ]));
  });
});

it('retains a known climate preset only in Compare links', () => {
  const hash = '#/compare/m49:854?v=1&preset=yield-temperature';
  expect(parseHash(hash).issues).toEqual([]);
  expect(serialiseHash(parseHash(hash).state)).toBe(hash);
  expect(parseHash('#/compare?v=1&preset=unsafe')).toMatchObject({ state: { preset: null }, issues: [{ key: 'preset', reason: 'invalid_value' }] });
  expect(parseHash('#/climate?v=1&preset=yield-temperature')).toMatchObject({ state: { preset: null }, issues: [{ key: 'preset', reason: 'conflict' }] });
});

describe('change period (P-SH-21)', () => {
  it('keeps the start of a change view in f, and refuses a malformed one', () => {
    const hash = serialiseHash({ ...DEFAULT_VIEW, module: 'agriculture', period: '2024', changeFrom: '2014' });
    expect(hash).toBe('#/agriculture?v=1&p=2024&f=2014');
    expect(parseHash(hash).state.changeFrom).toBe('2014');
    expect(parseHash('#/agriculture?v=1&f=2014-2016').state.changeFrom).toBe('2014-2016');
    expect(parseHash('#/agriculture?v=1&f=%3Cx%3E')).toMatchObject({ state: { changeFrom: null }, issues: [{ key: 'f', reason: 'invalid_value' }] });
  });
});

describe('low-bandwidth mode and the default scale (P-SH-16)', () => {
  it('keeps the reader\'s choice in lite, and refuses other values', () => {
    expect(serialiseHash({ ...DEFAULT_VIEW, module: 'agriculture', lite: true })).toBe('#/agriculture?v=1&lite=1');
    expect(serialiseHash({ ...DEFAULT_VIEW, module: 'agriculture', lite: false })).toBe('#/agriculture?v=1&lite=0');
    expect(parseHash('#/agriculture?v=1&lite=1').state.lite).toBe(true);
    expect(parseHash('#/agriculture?v=1&lite=0').state.lite).toBe(false);
    expect(parseHash('#/agriculture?v=1').state.lite).toBeNull();
    expect(parseHash('#/agriculture?v=1&lite=yes')).toMatchObject({ state: { lite: null }, issues: [{ key: 'lite', reason: 'invalid_value' }] });
  });

  it('follows Save-Data only while the reader has not chosen', () => {
    expect(lowBandwidthOn({ lite: null }, true)).toBe(true);
    expect(lowBandwidthOn({ lite: null }, false)).toBe(false);
    expect(lowBandwidthOn({ lite: false }, true)).toBe(false);
    expect(lowBandwidthOn({ lite: true }, false)).toBe(true);
  });

  it('a chosen scale is kept in the link, both ways; without one the mode decides', () => {
    expect(serialiseHash({ ...DEFAULT_VIEW, module: 'agriculture', scale: 'fixed' })).toBe('#/agriculture?v=1&s=fixed');
    expect(parseHash('#/agriculture?v=1&s=fixed').state.scale).toBe('fixed');
    expect(parseHash('#/agriculture?v=1').state.scale).toBeNull();
    expect(effectiveScale({ scale: null }, false)).toBe('fixed');
    expect(effectiveScale({ scale: null }, true)).toBe('quantile');
    expect(effectiveScale({ scale: 'fixed' }, true)).toBe('fixed');
    expect(effectiveScale({ scale: 'quantile' }, false)).toBe('quantile');
    // M3-01: with the release's fixed-scale classes, low-bandwidth mode keeps the fixed scale.
    expect(effectiveScale({ scale: null }, true, true)).toBe('fixed');
    expect(effectiveScale({ scale: 'quantile' }, true, true)).toBe('quantile');
  });
});

describe('map projection (P-SH-07)', () => {
  it('round-trips globe projection in proj, omits flat default, and refuses invalid values', () => {
    const globeHash = serialiseHash({ ...DEFAULT_VIEW, module: 'agriculture', projection: 'globe' });
    expect(globeHash).toBe('#/agriculture?v=1&proj=globe');
    expect(parseHash(globeHash)).toMatchObject({ state: { projection: 'globe' }, issues: [] });
    expect(serialiseHash({ ...DEFAULT_VIEW, module: 'agriculture', projection: 'flat' })).toBe('#/agriculture?v=1');
    expect(parseHash('#/agriculture?v=1&proj=flat')).toMatchObject({ state: { projection: 'flat' }, issues: [] });
    expect(parseHash('#/agriculture?v=1&proj=robinson')).toMatchObject({
      state: { projection: 'flat' },
      issues: [{ key: 'proj', reason: 'invalid_value' }],
    });
  });

  it('keeps bilateral trade flow maps flat even when globe projection is requested', () => {
    expect(effectiveProjection('globe', false)).toBe('globe');
    expect(effectiveProjection('flat', false)).toBe('flat');
    expect(effectiveProjection('globe', true)).toBe('flat');
    expect(effectiveProjection('flat', true)).toBe('flat');
  });
});

describe('round trips', () => {
  it('a full state survives serialise → parse unchanged, with no issues', () => {
    const { state, issues } = parseHash(serialiseHash(full));
    expect(issues).toEqual([]);
    expect(state).toEqual(full);
  });

  it('the default state is a short, versioned link', () => {
    expect(serialiseHash(DEFAULT_VIEW)).toBe('#/overview?v=1');
    expect(parseHash('#/overview?v=1')).toEqual({ state: DEFAULT_VIEW, issues: [] });
  });

  it('every module route round-trips', () => {
    for (const module of MODULES) expect(parseHash(serialiseHash({ ...DEFAULT_VIEW, module })).state.module).toBe(module);
  });

  it('a period policy round-trips when no explicit period is set', () => {
    const s = { ...DEFAULT_VIEW, periodPolicy: 'latest_common' as const };
    expect(serialiseHash(s)).toBe('#/overview?v=1&pp=latest_common');
    expect(parseHash(serialiseHash(s)).state).toEqual(s);
  });

  it('keeps keys in a canonical order and identifiers readable', () => {
    expect(serialiseHash(full)).toBe(
      '#/trade/m49:854?v=1&r=2026.12.0&lang=fr&cmp=m49:854,m49:466,m49:562&p=2023&f=2013&i=faostat.QCL.15.5510&c=0111&pt=m49:384&m=import_value&mm=symbols&proj=globe&s=quantile&lite=1&cam=-1.5,12.25,4.5',
    );
  });

  it('an empty hash or a bare slash is the overview', () => {
    expect(parseHash('').state).toEqual(DEFAULT_VIEW);
    expect(parseHash('#/').state).toEqual(DEFAULT_VIEW);
  });

  it('accepts links with no version parameter as version 1', () => {
    expect(parseHash('#/climate?lang=fr')).toEqual({ state: { ...DEFAULT_VIEW, module: 'climate', lang: 'fr' }, issues: [] });
  });

  it('camera values are rounded so links stay short', () => {
    const s = { ...DEFAULT_VIEW, camera: { lon: 1.234567891, lat: -0.00001, zoom: 3.14159 } };
    expect(serialiseHash(s)).toBe('#/overview?v=1&cam=1.2346,0,3.14');
  });
});

describe('rejection of malformed or malicious links', () => {
  it('AgriClimate vectors: script, unknown geography, bad year are refused and reported', () => {
    const { state, issues } = parseHash('#/overview?i=<script>&p=abc def&pt=999&from=x');
    expect(state.indicator).toBeNull();
    expect(state.period).toBeNull();
    expect(state.partner).toBeNull();
    expect(issues).toEqual(
      expect.arrayContaining([
        { key: 'i', reason: 'invalid_value' },
        { key: 'p', reason: 'invalid_value' },
        { key: 'pt', reason: 'invalid_value' },
        { key: 'from', reason: 'unknown_parameter' },
      ]),
    );
  });

  it('AgriWorld vectors: every value is refused and the state stays at defaults', () => {
    const { state, issues } = parseHash('#/<script>?m=<script>&lang=xx&cmp=1,2,javascript:alert(1)&p=%3Cimg%3E');
    expect(state).toEqual(DEFAULT_VIEW);
    expect(issues.map((i) => i.key).sort()).toEqual(['cmp', 'lang', 'm', 'module', 'p']);
  });

  it('refuses unknown modules and malformed geography segments', () => {
    expect(parseHash('#/admin').issues).toEqual([{ key: 'module', reason: 'unknown_module' }]);
    expect(parseHash('#/trade/../../etc').state.geography).toBeNull();
    expect(parseHash('#/trade/BFA').issues).toEqual([{ key: 'geography', reason: 'invalid_geography' }]);
    expect(parseHash('#/trade/m49:854/extra').issues).toEqual([{ key: 'path', reason: 'invalid_value' }]);
    expect(parseHash('#/%E0%A4%A').issues).toEqual([{ key: 'module', reason: 'unknown_module' }]);
  });

  it('comparison sets must hold 2 to 5 distinct valid geographies', () => {
    expect(parseHash('#/compare?cmp=m49:854').state.compare).toEqual([]);
    expect(parseHash('#/compare?cmp=m49:854,m49:854').state.compare).toEqual([]);
    expect(parseHash('#/compare?cmp=m49:1,m49:2,m49:3,m49:4,m49:5,m49:6').state.compare).toEqual([]);
    expect(parseHash('#/compare?cmp=m49:1,m49:2,m49:3,m49:4,m49:5').state.compare).toHaveLength(5);
  });

  it('camera values outside their ranges are refused', () => {
    for (const cam of ['200,0,1', '0,90,1', '0,0,20', '0,0', 'a,b,c', '1e3,0,1', '0,0,1,2']) {
      expect(parseHash(`#/overview?cam=${cam}`).issues, cam).toEqual([{ key: 'cam', reason: 'invalid_value' }]);
    }
    expect(parseHash('#/overview?cam=-180,-85,0').state.camera).toEqual({ lon: -180, lat: -85, zoom: 0 });
  });

  it('enumerations accept only listed values', () => {
    expect(parseHash('#/overview?mm=heatmap&s=log&pp=never').issues.map((i) => i.key)).toEqual(['pp', 'mm', 's']);
  });

  it('an explicit period wins over a period policy, and the conflict is reported', () => {
    const { state, issues } = parseHash('#/overview?p=2020&pp=latest_common');
    expect(state.period).toBe('2020');
    expect(state.periodPolicy).toBe('latest');
    expect(issues).toEqual([{ key: 'pp', reason: 'conflict' }]);
  });

  it('duplicate keys are refused rather than guessed', () => {
    const { state, issues } = parseHash('#/overview?lang=fr&lang=en');
    expect(state.lang).toBeNull();
    expect(issues).toEqual([{ key: 'lang', reason: 'duplicate_parameter' }]);
  });

  it('a different version ignores every parameter but keeps the route', () => {
    const { state, issues } = parseHash('#/trade/m49:854?v=2&lang=fr&i=faostat.QCL.15.5510');
    expect(state).toEqual({ ...DEFAULT_VIEW, module: 'trade', geography: 'm49:854' });
    expect(issues).toEqual([{ key: 'v', reason: 'unsupported_version' }]);
  });

  it('over-long links are refused outright', () => {
    const { state, issues } = parseHash(`#/trade?c=${'1'.repeat(MAX_HASH_LENGTH)}`);
    expect(state).toEqual(DEFAULT_VIEW);
    expect(issues).toEqual([{ key: 'url', reason: 'too_long' }]);
  });

  it('never echoes rejected values, and hides odd parameter names', () => {
    const { issues } = parseHash('#/overview?%3Cimg%20src%3Dx%3E=1&token=abc&i=<b>');
    expect(issues).toEqual([
      { key: '…', reason: 'unknown_parameter' },
      { key: 'token', reason: 'unknown_parameter' },
      { key: 'i', reason: 'invalid_value' },
    ]);
    expect(JSON.stringify(issues)).not.toMatch(/img|abc|<b>/);
  });

  it('the serialised form of a parsed malicious link contains none of its payload', () => {
    const hash = serialiseHash(parseHash('#/trade?i=<script>alert(1)</script>&c=";DROP&pt=javascript:alert(1)').state);
    expect(hash).toBe('#/trade?v=1');
  });

  it('a well-formed but unknown identifier passes the codec; the release catalogue removes it', () => {
    // "javascript:x" matches the GeoId pattern. It is only ever data or part of a "#/" fragment,
    // never a URL scheme, and validateAgainstCatalogue drops it once a release is loaded.
    expect(parseHash('#/trade?pt=javascript:x').state.partner).toBe('javascript:x');
    expect(serialiseHash(parseHash('#/trade?pt=javascript:x').state)).toMatch(/^#\/trade\?/);
  });

  it('round-trips scatter x, y, period, and optional D-117 alignment in Compare, and rejects conflicts', () => {
    const strictState: ViewState = {
      ...DEFAULT_VIEW,
      module: 'compare',
      period: '2023',
      scatter: { x: 'faostat.sdgb.24027-_T.6121', y: 'faostat.rl.6690.5110', alignment: 'strict' },
    };
    const strictHash = serialiseHash(strictState);
    expect(strictHash).toBe('#/compare?v=1&p=2023&sx=faostat.sdgb.24027-_T.6121&sy=faostat.rl.6690.5110');
    expect(parseHash(strictHash)).toEqual({ state: strictState, issues: [] });

    const ytState: ViewState = {
      ...DEFAULT_VIEW,
      module: 'compare',
      period: '2021',
      scatter: { x: 'faostat.qcl.56.5412', y: 'faostat.et.7020.7271', alignment: 'yield_temperature' },
    };
    const ytHash = serialiseHash(ytState);
    expect(ytHash).toBe('#/compare?v=1&p=2021&sx=faostat.qcl.56.5412&sy=faostat.et.7020.7271&sa=yt');
    expect(parseHash(ytHash)).toEqual({ state: ytState, issues: [] });

    // Half-specified scatter or scatter outside Compare is rejected as conflict.
    const loneX = parseHash('#/compare?v=1&sx=faostat.qcl.56.5412&sa=yt');
    expect(loneX.state.scatter).toBeNull();
    expect(loneX.issues).toEqual([
      { key: 'sx', reason: 'conflict' },
      { key: 'sa', reason: 'conflict' },
    ]);

    const wrongModule = parseHash('#/agriculture?v=1&sx=faostat.qcl.56.5412&sy=faostat.et.7020.7271');
    expect(wrongModule.state.scatter).toBeNull();
    expect(wrongModule.issues).toEqual([
      { key: 'sx', reason: 'conflict' },
      { key: 'sy', reason: 'conflict' },
    ]);

    const badAlign = parseHash('#/compare?v=1&sx=faostat.qcl.56.5412&sy=faostat.et.7020.7271&sa=guess');
    expect(badAlign.state.scatter).toEqual({ x: 'faostat.qcl.56.5412', y: 'faostat.et.7020.7271', alignment: 'strict' });
    expect(badAlign.issues).toEqual([{ key: 'sa', reason: 'invalid_value' }]);
  });

  it('round-trips story presets and hypothetical supplier reduction in Compare, and rejects invalid or conflicting values (M5-05)', () => {
    const tradeStory: ViewState = {
      ...DEFAULT_VIEW,
      module: 'compare',
      geography: 'm49:854',
      commodity: '15',
      partner: 'm49:384',
      story: 'trade-exposure',
      storyReduction: 50,
    };
    const hash = serialiseHash(tradeStory);
    expect(hash).toBe('#/compare/m49:854?v=1&c=15&pt=m49:384&story=trade-exposure&sr=50');
    expect(parseHash(hash)).toEqual({ state: tradeStory, issues: [] });

    // Unknown story preset is invalid_value; sr on non-trade-exposure story is conflict; story outside Compare is conflict.
    const badStory = parseHash('#/compare?v=1&story=invented');
    expect(badStory.state.story).toBeNull();
    expect(badStory.issues).toEqual([{ key: 'story', reason: 'invalid_value' }]);

    const wrongModule = parseHash('#/agriculture?v=1&story=trade-exposure&sr=25');
    expect(wrongModule.state.story).toBeNull();
    expect(wrongModule.state.storyReduction).toBeNull();
    expect(wrongModule.issues).toEqual([
      { key: 'story', reason: 'conflict' },
      { key: 'sr', reason: 'conflict' },
    ]);

    const srOnPreset1 = parseHash('#/compare?v=1&story=production-trade-food-security&sr=25');
    expect(srOnPreset1.state.story).toBe('production-trade-food-security');
    expect(srOnPreset1.state.storyReduction).toBeNull();
    expect(srOnPreset1.issues).toEqual([{ key: 'sr', reason: 'conflict' }]);

    const badSr = parseHash('#/compare?v=1&story=trade-exposure&sr=101');
    expect(badSr.state.storyReduction).toBeNull();
    expect(badSr.issues).toEqual([{ key: 'sr', reason: 'invalid_value' }]);
  });

  it('round-trips Data Catalogue series entry links and all 9 filter facets, and rejects conflicts (M5-06)', () => {
    const entryState: ViewState = {
      ...DEFAULT_VIEW,
      module: 'catalogue',
      catalogueSeries: 'faostat.qcl.15.5510',
    };
    const entryHash = serialiseHash(entryState);
    expect(entryHash).toBe('#/catalogue/faostat.qcl.15.5510?v=1');
    expect(parseHash(entryHash)).toEqual({ state: entryState, issues: [] });

    const filteredState: ViewState = {
      ...DEFAULT_VIEW,
      module: 'catalogue',
      catalogue: {
        tab: 'domains',
        groupBy: 'theme',
        query: 'ble',
        theme: 'climate.land_and_irrigation',
        domain: 'LC',
        item: '6974',
        geography: 'm49:854',
        source: 'faostat',
        coverage: 'recent',
        availability: 'in_agrinexus',
        licence: 'L-06',
        release: 'faostat:LC:2026-07-17',
        methodology: 'experimental',
      },
    };
    const filteredHash = serialiseHash(filteredState);
    expect(filteredHash).toBe(
      '#/catalogue?v=1&cv=domains&cg=theme&cq=ble&ct=climate.land_and_irrigation&cd=LC&ci=6974&cgeo=m49:854&cs=faostat&cc=recent&ca=in_agrinexus&cl=L-06&cr=faostat:LC:2026-07-17&cm=experimental',
    );
    expect(parseHash(filteredHash)).toEqual({ state: filteredState, issues: [] });

    // Catalogue parameters outside #/catalogue are rejected as conflicts.
    const wrongMod = parseHash('#/agriculture?v=1&cd=QCL&ca=in_agrinexus');
    expect(wrongMod.state.catalogue).toBeNull();
    expect(wrongMod.issues).toEqual([
      { key: 'cd', reason: 'conflict' },
      { key: 'ca', reason: 'conflict' },
    ]);

    const badAvail = parseHash('#/catalogue?v=1&ca=invented&cl=not-a-licence');
    expect(badAvail.state.catalogue).toBeNull();
    expect(badAvail.issues).toEqual([
      { key: 'ca', reason: 'invalid_value' },
      { key: 'cl', reason: 'invalid_value' },
    ]);
  });

  it('round-trips the Example Gallery canonical route #/catalogue/examples with a release pin (M5-07)', () => {
    const galleryState: ViewState = {
      ...DEFAULT_VIEW,
      module: 'catalogue',
      release: 'fixture-0001',
      catalogue: {
        tab: 'examples',
        groupBy: 'domain',
        query: null,
        theme: null,
        domain: null,
        item: null,
        geography: null,
        source: null,
        coverage: null,
        availability: null,
        licence: null,
        release: null,
        methodology: null,
      },
    };
    const hash = serialiseHash(galleryState);
    expect(hash).toBe('#/catalogue/examples?v=1&r=fixture-0001');
    expect(parseHash(hash)).toEqual({ state: galleryState, issues: [] });
    // Query alias cv=examples also parses to the same gallery state and serialises canonically.
    const alias = parseHash('#/catalogue?v=1&r=fixture-0001&cv=examples');
    expect(alias).toEqual({ state: galleryState, issues: [] });
    expect(serialiseHash(alias.state)).toBe('#/catalogue/examples?v=1&r=fixture-0001');
  });
});

describe('history policy', () => {
  it('camera-only changes are recognised', () => {
    const a = { ...DEFAULT_VIEW, camera: { lon: 0, lat: 0, zoom: 1 } };
    expect(onlyCameraChanged(a, { ...a, camera: { lon: 5, lat: 5, zoom: 2 } })).toBe(true);
    expect(onlyCameraChanged(a, { ...a, module: 'trade' })).toBe(false);
  });
});
