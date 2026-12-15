// Hash URL codec for the view state (ADR 0003, R-UX-04): #/<module>/<geography>?v=1&r=<release>&…
// Parsing never trusts input: each value is checked against a pattern, enum, or range, and every
// rejected value is reported with a reason so the UI can say what was ignored.
// Rejection vectors are ported from AgriClimate Explorer frontend/src/state/url.ts and AgriWorld
// src/utils/url.ts (see tests/unit/state/url.test.ts for citations and SHAs).
import {
  type Camera,
  CATALOGUE_AVAILABILITIES,
  CATALOGUE_COVERAGES,
  CATALOGUE_GROUP_BY,
  CATALOGUE_METHODOLOGIES,
  CATALOGUE_TABS,
  type CatalogueState,
  CLIMATE_PRESETS,
  COMPARE_MAX,
  COMPARE_MIN,
  DEFAULT_CATALOGUE_STATE,
  DEFAULT_VIEW,
  MAP_MODES,
  MAP_PROJECTIONS,
  MAX_CATALOGUE_QUERY_LENGTH,
  MAX_SERIES_ID_LENGTH,
  type ModuleId,
  MODULES,
  PATTERNS,
  PERIOD_POLICIES,
  SCALES,
  STORY_PRESETS,
  type ViewState,
} from './model';

export const URL_VERSION = 1;
/** Links longer than this are refused outright. */
export const MAX_HASH_LENGTH = 2048;

/** Query keys in canonical order. */
export const PARAM_KEYS = [
  'v',
  'r',
  'lang',
  'cmp',
  'p',
  'f',
  'pp',
  'i',
  'c',
  'pt',
  'm',
  'mm',
  'proj',
  's',
  'lite',
  'cam',
  'i2',
  'link',
  'p2',
  'g2',
  'cam2',
  'preset',
  'sx',
  'sy',
  'sa',
  'story',
  'sr',
  'cv',
  'cg',
  'cq',
  'ct',
  'cd',
  'ci',
  'cgeo',
  'cs',
  'cc',
  'ca',
  'cl',
  'cr',
  'cm',
] as const;
export type ParamKey = (typeof PARAM_KEYS)[number];

export type UrlIssueReason =
  | 'too_long'
  | 'unsupported_version'
  | 'unknown_module'
  | 'invalid_geography'
  | 'unknown_parameter'
  | 'duplicate_parameter'
  | 'invalid_value'
  | 'conflict';

export interface UrlIssue {
  /** Path segment ("module", "geography") or query key. Never echoes the rejected value. */
  key: string;
  reason: UrlIssueReason;
}

export interface ParsedUrl {
  state: ViewState;
  issues: UrlIssue[];
}

const isOneOf = <T extends string>(list: readonly T[], v: string): v is T => (list as readonly string[]).includes(v);

function parseCamera(raw: string): Camera | null {
  const parts = raw.split(',');
  if (parts.length !== 3 || parts.some((p) => !/^-?\d{1,3}(\.\d{1,6})?$/.test(p))) return null;
  const [lon, lat, zoom] = parts.map(Number) as [number, number, number];
  if (lon < -180 || lon > 180 || lat < -85 || lat > 85 || zoom < 0 || zoom > 12) return null;
  return { lon, lat, zoom };
}

const round = (x: number, digits: number) => {
  const r = Number(x.toFixed(digits));
  return Object.is(r, -0) ? 0 : r;
};
const serialiseCamera = ({ lon, lat, zoom }: Camera): string => `${round(lon, 4)},${round(lat, 4)},${round(zoom, 2)}`;
const isSeriesId = (id: string): boolean => id.length <= MAX_SERIES_ID_LENGTH && PATTERNS.series.test(id);
const hasControlChar = (s: string): boolean => {
  for (let i = 0; i < s.length; i += 1) {
    const code = s.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
};

/** Parse a location hash ("#/trade/m49:854?v=1&…"). Unknown or invalid parts fall back to defaults. */
export function parseHash(hash: string): ParsedUrl {
  const state: ViewState = { ...DEFAULT_VIEW, compare: [] };
  const issues: UrlIssue[] = [];
  if (hash.length > MAX_HASH_LENGTH) return { state, issues: [{ key: 'url', reason: 'too_long' }] };

  const body = hash.replace(/^#/, '');
  const q = body.indexOf('?');
  const path = q === -1 ? body : body.slice(0, q);
  const query = q === -1 ? '' : body.slice(q + 1);

  // Path: /<module>/<geography>
  const segments = path.split('/').filter(Boolean);
  let decoded: string[] = [];
  try {
    decoded = segments.map((s) => decodeURIComponent(s));
  } catch {
    issues.push({ key: 'module', reason: 'unknown_module' });
  }
  const [mod, secondSeg, ...extra] = decoded;
  if (mod !== undefined) {
    if (isOneOf<ModuleId>(MODULES, mod)) state.module = mod;
    else issues.push({ key: 'module', reason: 'unknown_module' });
  }
  if (secondSeg !== undefined) {
    if (state.module === 'catalogue' && secondSeg === 'examples') {
      state.catalogue = { ...DEFAULT_CATALOGUE_STATE, tab: 'examples' };
    } else if (state.module === 'catalogue' && isSeriesId(secondSeg)) {
      state.catalogueSeries = secondSeg;
    } else if (PATTERNS.geo.test(secondSeg)) {
      state.geography = secondSeg;
    } else {
      issues.push({ key: state.module === 'catalogue' ? 'series' : 'geography', reason: 'invalid_geography' });
    }
  }
  if (extra.length > 0) issues.push({ key: 'path', reason: 'invalid_value' });

  // Query
  const params = new URLSearchParams(query);
  const seen = new Map<string, string>();
  for (const [key, value] of params) {
    if (!isOneOf<ParamKey>(PARAM_KEYS, key)) {
      if (!issues.some((i) => i.key === key && i.reason === 'unknown_parameter')) {
        issues.push({ key: safeKey(key), reason: 'unknown_parameter' });
      }
      continue;
    }
    if (seen.has(key)) {
      issues.push({ key, reason: 'duplicate_parameter' });
      seen.set(key, '\u0000duplicate');
      continue;
    }
    seen.set(key, value);
  }
  const get = (k: ParamKey): string | undefined => {
    const v = seen.get(k);
    return v === '\u0000duplicate' ? undefined : v;
  };
  const bad = (key: ParamKey) => issues.push({ key, reason: 'invalid_value' });

  const v = get('v');
  if (v !== undefined && v !== String(URL_VERSION)) {
    // A future or unknown version: keep the route, ignore every parameter rather than misread it.
    return { state, issues: [...issues, { key: 'v', reason: 'unsupported_version' }] };
  }

  const r = get('r');
  if (r !== undefined) {
    if (PATTERNS.release.test(r)) state.release = r;
    else bad('r');
  }
  const lang = get('lang');
  if (lang !== undefined) {
    if (lang === 'en' || lang === 'fr') state.lang = lang;
    else bad('lang');
  }
  const cmp = get('cmp');
  if (cmp !== undefined) {
    const ids = cmp.split(',');
    const distinct = new Set(ids);
    if (
      ids.length >= COMPARE_MIN &&
      ids.length <= COMPARE_MAX &&
      distinct.size === ids.length &&
      ids.every((id) => PATTERNS.geo.test(id))
    ) {
      state.compare = ids;
    } else bad('cmp');
  }
  const p = get('p');
  if (p !== undefined) {
    if (PATTERNS.period.test(p)) state.period = p;
    else bad('p');
  }
  const f = get('f');
  if (f !== undefined) {
    if (PATTERNS.period.test(f)) state.changeFrom = f;
    else bad('f');
  }
  const pp = get('pp');
  if (pp !== undefined) {
    if (!isOneOf(PERIOD_POLICIES, pp)) bad('pp');
    else if (state.period !== null) issues.push({ key: 'pp', reason: 'conflict' });
    else state.periodPolicy = pp;
  }
  const i = get('i');
  if (i !== undefined) {
    if (isSeriesId(i)) state.indicator = i;
    else bad('i');
  }
  const c = get('c');
  if (c !== undefined) {
    if (PATTERNS.commodity.test(c)) state.commodity = c;
    else bad('c');
  }
  const pt = get('pt');
  if (pt !== undefined) {
    if (PATTERNS.geo.test(pt)) state.partner = pt;
    else bad('pt');
  }
  const m = get('m');
  if (m !== undefined) {
    if (PATTERNS.measure.test(m)) state.measure = m;
    else bad('m');
  }
  const mm = get('mm');
  if (mm !== undefined) {
    if (isOneOf(MAP_MODES, mm)) state.mapMode = mm;
    else bad('mm');
  }
  const proj = get('proj');
  if (proj !== undefined) {
    if (isOneOf(MAP_PROJECTIONS, proj)) state.projection = proj;
    else bad('proj');
  }
  const s = get('s');
  if (s !== undefined) {
    if (isOneOf(SCALES, s)) state.scale = s;
    else bad('s');
  }
  const lite = get('lite');
  if (lite !== undefined) {
    if (lite === '1' || lite === '0') state.lite = lite === '1';
    else bad('lite');
  }
  const cam = get('cam');
  if (cam !== undefined) {
    const parsed = parseCamera(cam);
    if (parsed) state.camera = parsed;
    else bad('cam');
  }
  const second = get('i2');
  if (second !== undefined && !isSeriesId(second)) bad('i2');
  const link = get('link');
  if (link !== undefined && link !== '0') bad('link');
  if (second && isSeriesId(second)) {
    const linked = link !== '0';
    const period = get('p2');
    const geography = get('g2');
    const camera = get('cam2');
    if (period !== undefined && !PATTERNS.period.test(period)) bad('p2');
    if (geography !== undefined && !PATTERNS.geo.test(geography)) bad('g2');
    const parsedCamera = camera === undefined ? null : parseCamera(camera);
    if (camera !== undefined && parsedCamera === null) bad('cam2');
    state.splitMap = {
      indicator: second,
      linked,
      period: !linked && period && PATTERNS.period.test(period) ? period : null,
      geography: !linked && geography && PATTERNS.geo.test(geography) ? geography : null,
      camera: !linked ? parsedCamera : null,
    };
  }
  if (!state.splitMap && link === '0') issues.push({ key: 'link', reason: 'conflict' });
  if (state.splitMap?.linked !== false) {
    for (const key of ['p2', 'g2', 'cam2'] as const) {
      if (get(key) !== undefined && !issues.some((issue) => issue.key === key)) issues.push({ key, reason: 'conflict' });
    }
  }
  const preset = get('preset');
  if (preset !== undefined) {
    if (!isOneOf(CLIMATE_PRESETS, preset)) bad('preset');
    else if (state.module === 'compare') state.preset = preset;
    else issues.push({ key: 'preset', reason: 'conflict' });
  }
  const sx = get('sx');
  const sy = get('sy');
  const sa = get('sa');
  if (sx !== undefined && !isSeriesId(sx)) bad('sx');
  if (sy !== undefined && !isSeriesId(sy)) bad('sy');
  if (sa !== undefined && sa !== 'yt') bad('sa');
  const sxValid = sx !== undefined && isSeriesId(sx);
  const syValid = sy !== undefined && isSeriesId(sy);
  if (sxValid && syValid) {
    if (state.module === 'compare') {
      state.scatter = { x: sx, y: sy, alignment: sa === 'yt' ? 'yield_temperature' : 'strict' };
    } else {
      issues.push({ key: 'sx', reason: 'conflict' }, { key: 'sy', reason: 'conflict' });
      if (sa === 'yt') issues.push({ key: 'sa', reason: 'conflict' });
    }
  } else {
    if (sxValid) issues.push({ key: 'sx', reason: 'conflict' });
    if (syValid) issues.push({ key: 'sy', reason: 'conflict' });
    if (sa === 'yt') issues.push({ key: 'sa', reason: 'conflict' });
  }
  const story = get('story');
  if (story !== undefined) {
    if (!isOneOf(STORY_PRESETS, story)) bad('story');
    else if (state.module === 'compare') state.story = story;
    else issues.push({ key: 'story', reason: 'conflict' });
  }
  const sr = get('sr');
  if (sr !== undefined) {
    if (!/^[1-9]\d{0,2}$/.test(sr)) bad('sr');
    else {
      const pct = Number(sr);
      if (pct < 1 || pct > 100) bad('sr');
      else if (state.story === 'trade-exposure') state.storyReduction = pct;
      else issues.push({ key: 'sr', reason: 'conflict' });
    }
  }

  // Data Catalogue view and 9-facet filters (M5-06, R-EXP-01): valid only inside #/catalogue.
  const catKeys = ['cv', 'cg', 'cq', 'ct', 'cd', 'ci', 'cgeo', 'cs', 'cc', 'ca', 'cl', 'cr', 'cm'] as const;
  const hasAnyCat = catKeys.some((k) => get(k) !== undefined);
  if (hasAnyCat) {
    if (state.module !== 'catalogue') {
      for (const k of catKeys) {
        if (get(k) !== undefined) issues.push({ key: k, reason: 'conflict' });
      }
    } else {
      const cat: CatalogueState = state.catalogue ? { ...state.catalogue } : { ...DEFAULT_CATALOGUE_STATE };
      let anySet = state.catalogue !== null;
      const cv = get('cv');
      if (cv !== undefined) {
        if (isOneOf(CATALOGUE_TABS, cv)) {
          cat.tab = cv;
          if (cv !== DEFAULT_CATALOGUE_STATE.tab) anySet = true;
        } else bad('cv');
      }
      const cg = get('cg');
      if (cg !== undefined) {
        if (isOneOf(CATALOGUE_GROUP_BY, cg)) {
          cat.groupBy = cg;
          if (cg !== DEFAULT_CATALOGUE_STATE.groupBy) anySet = true;
        } else bad('cg');
      }
      const cq = get('cq');
      if (cq !== undefined) {
        const cleaned = cq.trim();
        // Reject control characters and overly long query strings.
        if (cleaned.length > 0 && cleaned.length <= MAX_CATALOGUE_QUERY_LENGTH && !hasControlChar(cleaned)) {
          cat.query = cleaned;
          anySet = true;
        } else bad('cq');
      }
      const ct = get('ct');
      if (ct !== undefined) {
        if (PATTERNS.theme.test(ct)) {
          cat.theme = ct;
          anySet = true;
        } else bad('ct');
      }
      const cd = get('cd');
      if (cd !== undefined) {
        if (PATTERNS.domain.test(cd)) {
          cat.domain = cd;
          anySet = true;
        } else bad('cd');
      }
      const ci = get('ci');
      if (ci !== undefined) {
        const cleaned = ci.trim();
        if (cleaned.length > 0 && cleaned.length <= MAX_CATALOGUE_QUERY_LENGTH && !hasControlChar(cleaned)) {
          cat.item = cleaned;
          anySet = true;
        } else bad('ci');
      }
      const cgeo = get('cgeo');
      if (cgeo !== undefined) {
        if (PATTERNS.geoFilter.test(cgeo)) {
          cat.geography = cgeo;
          anySet = true;
        } else bad('cgeo');
      }
      const cs = get('cs');
      if (cs !== undefined) {
        if (PATTERNS.sourceFilter.test(cs)) {
          cat.source = cs;
          anySet = true;
        } else bad('cs');
      }
      const cc = get('cc');
      if (cc !== undefined) {
        if (isOneOf(CATALOGUE_COVERAGES, cc)) {
          cat.coverage = cc;
          anySet = true;
        } else bad('cc');
      }
      const ca = get('ca');
      if (ca !== undefined) {
        if (isOneOf(CATALOGUE_AVAILABILITIES, ca)) {
          cat.availability = ca;
          anySet = true;
        } else bad('ca');
      }
      const cl = get('cl');
      if (cl !== undefined) {
        if (PATTERNS.licence.test(cl)) {
          cat.licence = cl;
          anySet = true;
        } else bad('cl');
      }
      const cr = get('cr');
      if (cr !== undefined) {
        if (PATTERNS.sourceRelease.test(cr)) {
          cat.release = cr;
          anySet = true;
        } else bad('cr');
      }
      const cm = get('cm');
      if (cm !== undefined) {
        if (isOneOf(CATALOGUE_METHODOLOGIES, cm)) {
          cat.methodology = cm;
          anySet = true;
        } else bad('cm');
      }
      if (anySet) state.catalogue = cat;
    }
  }
  return { state, issues };
}

/** Keys from the URL are shown to the reader; keep only short, plain ones. */
function safeKey(key: string): string {
  return /^[A-Za-z0-9_-]{1,16}$/.test(key) ? key : '…';
}

/** Canonical hash for a state: fixed key order, defaults omitted, version always present. */
export function serialiseHash(state: ViewState): string {
  const path =
    state.module === 'catalogue' && state.catalogueSeries
      ? `#/catalogue/${state.catalogueSeries}`
      : state.module === 'catalogue' && state.catalogue?.tab === 'examples'
        ? '#/catalogue/examples'
        : state.geography
          ? `#/${state.module}/${state.geography}`
          : `#/${state.module}`;
  const p = new URLSearchParams();
  p.set('v', String(URL_VERSION));
  if (state.release) p.set('r', state.release);
  if (state.lang) p.set('lang', state.lang);
  if (state.compare.length > 0) p.set('cmp', state.compare.join(','));
  if (state.period) p.set('p', state.period);
  if (state.changeFrom) p.set('f', state.changeFrom);
  if (!state.period && state.periodPolicy !== DEFAULT_VIEW.periodPolicy) p.set('pp', state.periodPolicy);
  if (state.indicator) p.set('i', state.indicator);
  if (state.commodity) p.set('c', state.commodity);
  if (state.partner) p.set('pt', state.partner);
  if (state.measure) p.set('m', state.measure);
  if (state.mapMode !== DEFAULT_VIEW.mapMode) p.set('mm', state.mapMode);
  if (state.projection !== DEFAULT_VIEW.projection) p.set('proj', state.projection);
  if (state.scale !== null) p.set('s', state.scale);
  if (state.lite !== null) p.set('lite', state.lite ? '1' : '0');
  if (state.camera) p.set('cam', serialiseCamera(state.camera));
  if (state.splitMap) {
    const split = state.splitMap;
    p.set('i2', split.indicator);
    if (!split.linked) {
      p.set('link', '0');
      if (split.period) p.set('p2', split.period);
      if (split.geography) p.set('g2', split.geography);
      if (split.camera) p.set('cam2', serialiseCamera(split.camera));
    }
  }
  if (state.module === 'compare' && state.preset) p.set('preset', state.preset);
  if (state.module === 'compare' && state.scatter) {
    p.set('sx', state.scatter.x);
    p.set('sy', state.scatter.y);
    if (state.scatter.alignment === 'yield_temperature') p.set('sa', 'yt');
  }
  if (state.module === 'compare' && state.story) {
    p.set('story', state.story);
    if (state.story === 'trade-exposure' && state.storyReduction !== null) {
      p.set('sr', String(state.storyReduction));
    }
  }
  if (state.module === 'catalogue' && state.catalogue) {
    const c = state.catalogue;
    if (c.tab !== DEFAULT_CATALOGUE_STATE.tab && c.tab !== 'examples') p.set('cv', c.tab);
    if (c.groupBy !== DEFAULT_CATALOGUE_STATE.groupBy) p.set('cg', c.groupBy);
    if (c.query) p.set('cq', c.query);
    if (c.theme) p.set('ct', c.theme);
    if (c.domain) p.set('cd', c.domain);
    if (c.item) p.set('ci', c.item);
    if (c.geography) p.set('cgeo', c.geography);
    if (c.source) p.set('cs', c.source);
    if (c.coverage) p.set('cc', c.coverage);
    if (c.availability) p.set('ca', c.availability);
    if (c.licence) p.set('cl', c.licence);
    if (c.release) p.set('cr', c.release);
    if (c.methodology) p.set('cm', c.methodology);
  }
  // Commas and colons are safe in a fragment; keep them readable.
  return `${path}?${p.toString().replace(/%2C/g, ',').replace(/%3A/g, ':')}`;
}

/** True when two states differ only in the camera (history uses replace, not push, for those). */
export function onlyCameraChanged(a: ViewState, b: ViewState): boolean {
  const withoutCameras = (state: ViewState) => serialiseHash({
    ...state,
    camera: null,
    splitMap: state.splitMap && { ...state.splitMap, camera: null },
  });
  return withoutCameras(a) === withoutCameras(b);
}

/** Canonical hash URL pinned to `releaseId`, carrying only validated codec parameters (R-UX-04). */
export function pinnedShareHash(view: ViewState, releaseId: string): string {
  const safeRelease = PATTERNS.release.test(releaseId) ? releaseId : view.release;
  return serialiseHash({ ...view, release: safeRelease });
}

/**
 * Full shareable URL built from the current page origin + path, stripping any non-codec query
 * string or existing fragment so transient or secret tokens can never leak into a shared link.
 */
export function buildShareUrl(baseHref: string, view: ViewState, releaseId: string): string {
  const hash = pinnedShareHash(view, releaseId);
  const withoutHash = baseHref.split('#')[0] ?? '';
  const cleanBase = withoutHash.split('?')[0] ?? '';
  return `${cleanBase}${hash}`;
}
