// Pure Data Catalogue filtering, grouping, domain-inventory summaries, and view linking
// (M5-06; R-FAO-01, R-FAO-05, R-EXP-01, R-BRAND-06, P-CA-01, P-SH-19).
import type {
  DerivedIndicator,
  DomainAvailability,
  DomainEntry,
  DomainInventory,
  Geography,
  LocalisedText,
  ReleaseManifest,
  Series,
  SourceRelease,
} from '../contracts';
import type { CatalogueGroupBy, CatalogueState, ModuleId } from '../state/model';
import { normaliseSearchText, searchTokens } from './normalise';

export interface CatalogueContext {
  series: readonly Series[];
  geographies: readonly Geography[];
  geoById: ReadonlyMap<string, Geography>;
  sources: readonly SourceRelease[];
  sourceById: ReadonlyMap<string, SourceRelease>;
  domains: DomainInventory | null;
  derivedBySeriesId: ReadonlyMap<string, DerivedIndicator>;
  coverageBySeriesId: ReadonlyMap<string, ReleaseManifest['coverage'][number]>;
}

export interface DomainCountSummary {
  totalLive: number;
  inAgriNexus: number;
  atSourceNotIntegrated: number;
  restrictedOrPending: number;
}

export interface SeriesGroup {
  id: string;
  label: LocalisedText;
  order: number;
  domainCode: string | null;
  availability: DomainAvailability | null;
  series: Series[];
}

export interface SeriesViewTarget {
  module: ModuleId;
  labelKey: string;
  indicator?: string;
  commodity?: string;
}

/**
 * Exact live FAOSTAT domain counts from `catalogue/domains.json` (never implying complete FAOSTAT
 * coverage: R-FAO-01). Verifies counts directly from `domains` entries when present.
 */
export function domainSummaryCounts(inventory: DomainInventory | null): DomainCountSummary | null {
  if (!inventory) return null;
  let inAgriNexus = 0;
  let atSourceNotIntegrated = 0;
  let restrictedOrPending = 0;
  for (const d of inventory.domains) {
    if (d.availability === 'in_agrinexus') inAgriNexus += 1;
    else if (d.availability === 'at_source_not_integrated') atSourceNotIntegrated += 1;
    else if (d.availability === 'restricted_or_pending') restrictedOrPending += 1;
  }
  return {
    totalLive: inventory.domains.length,
    inAgriNexus,
    atSourceNotIntegrated,
    restrictedOrPending,
  };
}

/** Source releases that back a series (direct source match, or inputs of a derived series). */
export function sourceReleasesForSeries(series: Series, ctx: CatalogueContext): SourceRelease[] {
  const derived = ctx.derivedBySeriesId.get(series.series_id);
  if (derived) {
    const ids = new Set(derived.inputs.map((inp) => inp.source_release_id));
    return ctx.sources.filter((s) => ids.has(s.source_release_id));
  }
  return ctx.sources.filter((src) => {
    if (series.source_id && src.source_id !== series.source_id) return false;
    if (series.domain && src.domain && src.domain.toUpperCase() !== series.domain.toUpperCase()) return false;
    return true;
  });
}

function yearOfPeriod(periodId: string | null | undefined): number | null {
  if (!periodId) return null;
  const matches = periodId.match(/\d{4}/g);
  if (!matches || matches.length === 0) return null;
  return Number(matches[matches.length - 1]);
}

function domainAvailabilityOf(series: Series, domainsByCode: ReadonlyMap<string, DomainEntry>): DomainAvailability {
  if (series.domain) {
    const entry = domainsByCode.get(series.domain.toUpperCase());
    if (entry) return entry.availability;
  }
  // A series published in the active release without a domain entry is in AgriNexus.
  return 'in_agrinexus';
}

function matchesGeographyFacet(series: Series, geoFilter: string, geoById: ReadonlyMap<string, Geography>): boolean {
  const geo = geoById.get(geoFilter);
  if (geo) {
    return series.allowed_geo_types.includes(geo.geo_type);
  }
  return (series.allowed_geo_types as readonly string[]).includes(geoFilter);
}

/**
 * Filter release series across all 9 R-EXP-01 facets:
 * theme, item, geography, source, coverage, availability, licence, release, methodology (+ domain & text query).
 */
export function filterCatalogueSeries(
  ctx: CatalogueContext,
  filter: Partial<CatalogueState>,
): Series[] {
  const tokens = filter.query ? searchTokens(filter.query) : [];
  const itemNorm = filter.item ? normaliseSearchText(filter.item) : null;
  const domainsByCode = new Map((ctx.domains?.domains ?? []).map((d) => [d.code.toUpperCase(), d]));

  return ctx.series.filter((s) => {
    if (filter.domain) {
      if ((s.domain ?? '').toUpperCase() !== filter.domain.toUpperCase()) return false;
    }
    if (filter.theme) {
      const themes = s.themes ?? [];
      const wanted = filter.theme;
      const hit = themes.some((t) => t.id === wanted || t.id.startsWith(`${wanted}.`));
      if (!hit) return false;
    }
    if (itemNorm) {
      const itemHaystack = normaliseSearchText(`${s.item.code} ${s.item.label.en} ${s.item.label.fr}`);
      if (!itemHaystack.includes(itemNorm)) return false;
    }
    if (filter.geography) {
      if (!matchesGeographyFacet(s, filter.geography, ctx.geoById)) return false;
    }
    if (filter.source) {
      const sf = filter.source.toLowerCase();
      const matchProv = s.provenance_class.toLowerCase() === sf;
      const matchSourceId = (s.source_id ?? '').toLowerCase() === sf;
      if (!matchProv && !matchSourceId) return false;
    }
    if (filter.coverage) {
      const cov = ctx.coverageBySeriesId.get(s.series_id);
      if (!cov) return false;
      if (filter.coverage === 'high' && cov.geographies < 100) return false;
      if (filter.coverage === 'medium' && (cov.geographies < 20 || cov.geographies >= 100)) return false;
      if (filter.coverage === 'low' && cov.geographies >= 20) return false;
      if (filter.coverage === 'recent') {
        const lastY = yearOfPeriod(cov.last_period);
        if (lastY === null || lastY < 2020) return false;
      }
    }
    if (filter.availability) {
      if (domainAvailabilityOf(s, domainsByCode) !== filter.availability) return false;
    }
    if (filter.licence) {
      if (s.licence_id !== filter.licence) return false;
    }
    if (filter.release) {
      const srcs = sourceReleasesForSeries(s, ctx);
      if (!srcs.some((src) => src.source_release_id === filter.release)) return false;
    }
    if (filter.methodology) {
      const m = filter.methodology;
      if (m === 'experimental' && s.status !== 'experimental') return false;
      else if (m === 'derived' && s.provenance_class !== 'derived') return false;
      else if (m === 'has_uncertainty' && s.uncertainty_type === null) return false;
      else if (m === 'has_baseline' && !s.baseline) return false;
      else if (m === 'emissions' && !s.emissions_scope) return false;
      else if (
        (m === 'annual' || m === 'multi_year' || m === 'monthly' || m === 'census_round' || m === 'survey') &&
        s.period_frequency !== m
      ) {
        return false;
      }
    }
    if (tokens.length > 0) {
      const hay = normaliseSearchText(
        [
          s.series_id,
          s.domain ?? '',
          s.label.en,
          s.label.fr,
          s.item.code,
          s.item.label.en,
          s.item.label.fr,
          s.element?.code ?? '',
          s.element?.label.en ?? '',
          s.element?.label.fr ?? '',
          s.definition.en,
          s.definition.fr,
        ].join(' '),
      );
      if (!tokens.every((tok) => hay.includes(tok))) return false;
    }
    return true;
  });
}

/** Group filtered series by verified FAOSTAT domain or by theme. */
export function groupCatalogueSeries(
  series: readonly Series[],
  groupBy: CatalogueGroupBy,
  domains: DomainInventory | null,
): SeriesGroup[] {
  const domainsByCode = new Map((domains?.domains ?? []).map((d) => [d.code.toUpperCase(), d]));
  const groups = new Map<string, SeriesGroup>();

  if (groupBy === 'theme') {
    for (const s of series) {
      const primary = s.themes?.[0];
      const id = primary?.id ?? 'other';
      const existing = groups.get(id);
      if (existing) {
        existing.series.push(s);
      } else {
        groups.set(id, {
          id,
          label: primary?.label ?? { en: 'Other themes', fr: 'Autres thèmes' },
          order: primary?.order ?? 9999,
          domainCode: null,
          availability: null,
          series: [s],
        });
      }
    }
    return [...groups.values()].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  }

  for (const s of series) {
    const code = s.domain ? s.domain.toUpperCase() : (s.source_id ?? 'OTHER').toUpperCase();
    const domEntry = domainsByCode.get(code);
    const existing = groups.get(code);
    if (existing) {
      existing.series.push(s);
    } else {
      const label: LocalisedText = domEntry
        ? { en: `${code} — ${domEntry.name}`, fr: `${code} — ${domEntry.name}` }
        : { en: code, fr: code };
      groups.set(code, {
        id: code,
        label,
        order: 0,
        domainCode: domEntry?.code ?? code,
        availability: domEntry?.availability ?? 'in_agrinexus',
        series: [s],
      });
    }
  }
  return [...groups.values()].sort((a, b) => a.id.localeCompare(b.id));
}

/** Filter live FAOSTAT domain inventory entries across availability, domain, theme, licence, methodology, and query. */
export function filterCatalogueDomains(
  inventory: DomainInventory | null,
  filter: Partial<CatalogueState>,
): DomainEntry[] {
  if (!inventory) return [];
  const tokens = filter.query ? searchTokens(filter.query) : [];
  return inventory.domains.filter((d) => {
    if (filter.availability && d.availability !== filter.availability) return false;
    if (filter.domain && d.code.toUpperCase() !== filter.domain.toUpperCase()) return false;
    if (filter.theme) {
      const wanted = filter.theme;
      if (!d.themes.some((t) => t === wanted || t.startsWith(`${wanted}.`))) return false;
    }
    if (filter.licence && !d.licence_ids.includes(filter.licence)) return false;
    if (filter.methodology === 'experimental' && !d.experimental) return false;
    if (tokens.length > 0) {
      const hay = normaliseSearchText(
        [
          d.code,
          d.name,
          d.group,
          d.topic,
          d.reason?.en ?? '',
          d.reason?.fr ?? '',
          d.roadmap.priority,
        ].join(' '),
      );
      if (!tokens.every((tok) => hay.includes(tok))) return false;
    }
    return true;
  });
}

/**
 * The series the map views can show for a catalogue entry: itself, or, for a series that is not mappable
 * (a monthly index), the annual means derived from it. Null when the release has neither.
 */
export function seriesShownInViews(
  series: Series,
  seriesById: ReadonlyMap<string, Series>,
  derived: Iterable<DerivedIndicator>,
): Series | null {
  if (series.map_eligible) return series;
  for (const d of derived) {
    if (d.method_id !== 'annual_mean_of_months' || !d.inputs.some((i) => i.series_id === series.series_id)) continue;
    const annual = seriesById.get(d.output_series_id);
    if (annual?.map_eligible) return annual;
  }
  return null;
}

/** Views in AgriNexus that render a given series (for stable deep links from `#/catalogue/<series_id>`). */
export function seriesViewLinks(series: Series): SeriesViewTarget[] {
  const targets: SeriesViewTarget[] = [];
  const seen = new Set<ModuleId>();
  const add = (t: SeriesViewTarget) => {
    if (seen.has(t.module)) return;
    seen.add(t.module);
    targets.push(t);
  };

  const themes = (series.themes ?? []).map((t) => t.id);
  const dom = (series.domain ?? '').toUpperCase();

  if (themes.some((t) => t.startsWith('agriculture.')) || dom === 'QCL' || dom === 'RFN' || dom === 'RP' || dom === 'WCAD') {
    add({ module: 'agriculture', labelKey: 'catalogue.links.openAgriculture', indicator: series.series_id });
  }
  if (themes.some((t) => t.startsWith('food_security.')) || dom === 'FS' || dom === 'CAHD' || dom === 'CP' || series.source_id === 'unicef_jme') {
    add({ module: 'food-security', labelKey: 'catalogue.links.openFoodSecurity', indicator: series.series_id });
  }
  if (themes.some((t) => t.startsWith('trade.')) || dom === 'TCL' || dom === 'FBS' || dom === 'TM') {
    add({
      module: 'trade',
      labelKey: 'catalogue.links.openTrade',
      indicator: series.series_id,
      ...(dom === 'TCL' ? { commodity: series.item.code } : {}),
    });
  }
  if (themes.some((t) => t.startsWith('climate.')) || dom === 'ET' || dom === 'GT' || dom === 'SDGB' || dom === 'LC' || dom === 'RL') {
    add({ module: 'climate', labelKey: 'catalogue.links.openClimate', indicator: series.series_id });
  }
  add({ module: 'compare', labelKey: 'catalogue.links.openCompare', indicator: series.series_id });
  add({ module: 'profile', labelKey: 'catalogue.links.openProfile' });
  return targets;
}
