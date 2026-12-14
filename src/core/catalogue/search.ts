// Universal search index built strictly from loaded release catalogues (M5-06; P-SH-09, R-UX-01).
// Covers countries/areas (EN/FR names, ISO3, M49), indicators (EN/FR labels, series ID),
// commodities (EN/FR item labels, item code), and live FAOSTAT catalogue domains (code, name).
// Accent-insensitive and case-insensitive in EN and FR, deterministic tie-breaking, zero network calls.
import type { DomainInventory, Geography, LocalisedText, Series } from '../contracts';
import type { ModuleId, StateLang } from '../state/model';
import { normaliseSearchText, searchTokens } from './normalise';

export type SearchResultKind = 'area' | 'commodity' | 'indicator' | 'domain';

export interface SearchTarget {
  module: ModuleId;
  geography?: string | null;
  indicator?: string | null;
  commodity?: string | null;
  catalogueSeries?: string | null;
  catalogueDomain?: string | null;
}

export interface SearchEntry {
  id: string;
  kind: SearchResultKind;
  label: LocalisedText;
  /** Short secondary identifier (ISO3/M49, item code, series_id, or domain code). */
  code: string;
  /** Exact normalised codes (ISO3, M49, item code, domain code, series_id) for tier-0 exact hits. */
  exactCodes: readonly string[];
  /** Normalised primary labels (en, fr) for exact & prefix ranking. */
  normLabels: { en: string; fr: string };
  /** Full normalised searchable text across both languages and codes. */
  haystack: string;
  target: SearchTarget;
}

export interface SearchIndex {
  entries: readonly SearchEntry[];
  /** Index build duration in milliseconds (measured during construction). */
  buildMs: number;
}

export interface SearchIndexInput {
  geographies: readonly Geography[];
  series: readonly Series[];
  domains: DomainInventory | null;
  /** Item codes that have bilateral trade or TCL trade totals (routes trade-only items to Trade). */
  tradeItemCodes?: ReadonlySet<string>;
}

const KIND_ORDER: Record<SearchResultKind, number> = {
  area: 0,
  commodity: 1,
  indicator: 2,
  domain: 3,
};

const nowMs = (): number => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());

/** Build the universal search index purely from loaded release catalogues. */
export function buildSearchIndex(input: SearchIndexInput): SearchIndex {
  const start = nowMs();
  const entries: SearchEntry[] = [];

  // 1. Countries and areas (by EN/FR name, ISO3, M49, geo_id, source codes) -> Profile.
  for (const g of input.geographies) {
    const exactCodes = [
      g.geo_id,
      g.iso3 ?? '',
      g.m49 ?? '',
      ...(g.source_codes ?? []).map((sc) => sc.code),
    ]
      .map(normaliseSearchText)
      .filter(Boolean);
    const codeDisplay = [g.iso3, g.m49 ? `M49 ${g.m49}` : null].filter(Boolean).join(' · ') || g.geo_id;
    const normEn = normaliseSearchText(g.label.en);
    const normFr = normaliseSearchText(g.label.fr);
    entries.push({
      id: `area:${g.geo_id}`,
      kind: 'area',
      label: g.label,
      code: codeDisplay,
      exactCodes,
      normLabels: { en: normEn, fr: normFr },
      haystack: `${normEn} ${normFr} ${exactCodes.join(' ')}`.trim(),
      target: {
        module: 'profile',
        geography: g.geo_id,
      },
    });
  }

  // 2. Commodities (deduplicated item codes from QCL, TCL, FBS) -> Agriculture or Trade.
  interface CommodityBucket {
    code: string;
    label: LocalisedText;
    qclSeriesId: string | null;
    tclSeriesId: string | null;
    hasTrade: boolean;
  }
  const commodities = new Map<string, CommodityBucket>();
  const tradeCodes = input.tradeItemCodes ?? new Set<string>();
  for (const s of input.series) {
    const dom = (s.domain ?? '').toUpperCase();
    if (dom !== 'QCL' && dom !== 'TCL' && dom !== 'FBS') continue;
    const code = s.item.code;
    const existing = commodities.get(code) ?? {
      code,
      label: s.item.label,
      qclSeriesId: null,
      tclSeriesId: null,
      hasTrade: tradeCodes.has(code),
    };
    if (dom === 'QCL') {
      // Prefer production (5510) as the Agriculture landing indicator for a crop/livestock commodity.
      if (!existing.qclSeriesId || s.element?.code === '5510') {
        existing.qclSeriesId = s.series_id;
      }
    }
    if (dom === 'TCL') {
      existing.hasTrade = true;
      if (!existing.tclSeriesId || s.element?.code === '5622') {
        existing.tclSeriesId = s.series_id;
      }
    }
    commodities.set(code, existing);
  }
  for (const c of commodities.values()) {
    const normEn = normaliseSearchText(c.label.en);
    const normFr = normaliseSearchText(c.label.fr);
    const normCode = normaliseSearchText(c.code);
    const openTrade = !c.qclSeriesId && (c.hasTrade || c.tclSeriesId !== null);
    entries.push({
      id: `commodity:${c.code}`,
      kind: 'commodity',
      label: c.label,
      code: c.code,
      exactCodes: [normCode],
      normLabels: { en: normEn, fr: normFr },
      haystack: `${normEn} ${normFr} ${normCode}`.trim(),
      target: openTrade
        ? { module: 'trade', commodity: c.code, indicator: c.tclSeriesId }
        : { module: 'agriculture', indicator: c.qclSeriesId, commodity: c.code },
    });
  }

  // 3. Indicators (every release series by EN/FR label & series_id) -> Data Catalogue series entry.
  for (const s of input.series) {
    const normEn = normaliseSearchText(s.label.en);
    const normFr = normaliseSearchText(s.label.fr);
    const normId = normaliseSearchText(s.series_id);
    const extra = normaliseSearchText(`${s.domain ?? ''} ${s.item.code} ${s.element?.code ?? ''}`);
    entries.push({
      id: `indicator:${s.series_id}`,
      kind: 'indicator',
      label: s.label,
      code: s.series_id,
      exactCodes: [normId],
      normLabels: { en: normEn, fr: normFr },
      haystack: `${normEn} ${normFr} ${normId} ${extra}`.trim(),
      target: {
        module: 'catalogue',
        catalogueSeries: s.series_id,
      },
    });
  }

  // 4. Live FAOSTAT catalogue domains -> Data Catalogue domain tab filtered to that domain.
  for (const d of input.domains?.domains ?? []) {
    const normCode = normaliseSearchText(d.code);
    const normName = normaliseSearchText(d.name);
    const normGroup = normaliseSearchText(d.group);
    entries.push({
      id: `domain:${d.code}`,
      kind: 'domain',
      label: { en: d.name, fr: d.name },
      code: d.code,
      exactCodes: [normCode],
      normLabels: { en: normName, fr: normName },
      haystack: `${normCode} ${normName} ${normGroup}`.trim(),
      target: {
        module: 'catalogue',
        catalogueDomain: d.code,
      },
    });
  }

  const buildMs = Math.max(0, Number((nowMs() - start).toFixed(3)));
  return { entries, buildMs };
}

function matchTier(entry: SearchEntry, normQuery: string, tokens: readonly string[], lang: StateLang): number | null {
  if (!tokens.every((tok) => entry.haystack.includes(tok))) return null;
  const activeLabel = entry.normLabels[lang];
  const otherLabel = entry.normLabels[lang === 'en' ? 'fr' : 'en'];

  if (entry.exactCodes.includes(normQuery) || activeLabel === normQuery || otherLabel === normQuery) return 0;
  if (activeLabel.startsWith(normQuery) || otherLabel.startsWith(normQuery)) return 1;
  if (entry.exactCodes.some((c) => c.startsWith(normQuery))) return 1;
  if (
    activeLabel.split(/[\s,:/()-]+/).some((w) => w.startsWith(normQuery)) ||
    otherLabel.split(/[\s,:/()-]+/).some((w) => w.startsWith(normQuery))
  ) {
    return 2;
  }
  return 3;
}

/**
 * Search the index accent- and case-insensitively with deterministic ranking and tie-breaking.
 * Returns an empty array for blank queries or queries matching nothing.
 */
export function searchCatalogue(
  index: SearchIndex,
  rawQuery: string,
  lang: StateLang,
  limit = 12,
): SearchEntry[] {
  const normQuery = normaliseSearchText(rawQuery);
  const tokens = searchTokens(rawQuery);
  if (!normQuery || tokens.length === 0 || limit <= 0) return [];

  const scored: { entry: SearchEntry; tier: number }[] = [];
  for (const entry of index.entries) {
    const tier = matchTier(entry, normQuery, tokens, lang);
    if (tier !== null) scored.push({ entry, tier });
  }

  scored.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    const ka = KIND_ORDER[a.entry.kind];
    const kb = KIND_ORDER[b.entry.kind];
    if (ka !== kb) return ka - kb;
    const la = a.entry.normLabels[lang];
    const lb = b.entry.normLabels[lang];
    if (la !== lb) return la < lb ? -1 : 1;
    return a.entry.id < b.entry.id ? -1 : a.entry.id > b.entry.id ? 1 : 0;
  });

  return scored.slice(0, limit).map((s) => s.entry);
}
