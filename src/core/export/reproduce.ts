// Pure share-URL, reproduce-this-view, recipe-command, and R-EXP-02 metadata helpers (M5-09;
// R-UX-04, R-FAO-04, R-EXP-02, R-BRAND-06, P-SH-11, P-SH-12, D-131). Zero React or DOM imports.
import type { Geometry, LocalisedText, ReleaseManifest, Series, SourceRelease } from '../contracts';
import { examplesForSeries, type GalleryExampleId } from '../catalogue/examples';
import { PATTERNS, serialiseHash, type ViewState } from '../state';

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

/**
 * Deterministic runnable TypeScript recipe commands for the series currently in view (R-FAO-04).
 * Uses strictly validated release and series identifiers from the loaded release and URL state.
 */
export function buildViewRecipeCommand(releaseId: string, seriesIds: readonly string[], maxSeries = 4): string {
  const validRelease = PATTERNS.release.test(releaseId) ? releaseId : null;
  const unique = [...new Set(seriesIds.filter((id) => PATTERNS.series.test(id)))].slice(0, maxSeries);
  const lines: string[] = [];
  if (validRelease) {
    lines.push(`# Release: ${validRelease}`);
  }
  if (unique.length === 0) {
    lines.push('node recipes/typescript/read_release_shard.ts --releases-dir releases');
  } else {
    for (const id of unique) {
      lines.push(`node recipes/typescript/read_release_shard.ts --releases-dir releases --series ${id}`);
    }
  }
  return lines.join('\n');
}

/** Matching M5-07 Example Gallery example IDs for the active view's series and mode. */
export function matchingGalleryExamples(seriesIds: readonly string[], view: ViewState): GalleryExampleId[] {
  const seen = new Set<GalleryExampleId>();
  const add = (id: GalleryExampleId) => {
    seen.add(id);
  };
  if (view.module === 'compare' && view.story === 'production-trade-food-security') {
    add('cereal-production-trade-food-security');
  }
  if (view.module === 'compare' && view.scatter?.alignment === 'yield_temperature') {
    add('temperature-anomaly-crop-yield');
  }
  for (const id of seriesIds) {
    for (const ex of examplesForSeries(id)) {
      add(ex.id);
    }
  }
  return [...seen];
}

export interface ViewMetadataInput {
  viewType: string;
  release: {
    manifest: ReleaseManifest;
    manifestSha256: string;
  };
  shareHash: string;
  series: readonly Series[];
  sources: readonly SourceRelease[];
  filters: Record<string, unknown>;
  transformations: readonly string[];
  boundaries?: Geometry | null;
  disclaimer: LocalisedText;
  exportedAt: string;
  notes?: Record<string, string>;
}

/**
 * R-EXP-02 metadata JSON for views that previously exported CSV without a companion metadata file
 * (Compare trends, Scatter, Stories, Profile, Trade partners). Carries release pin, manifest hash,
 * filters, transformations, series provenance, source licences, citations, and bilingual disclaimer.
 */
export function buildViewMetadataJson(input: ViewMetadataInput): Record<string, unknown> {
  const { viewType, release, shareHash, series, sources, filters, transformations, boundaries, disclaimer, exportedAt, notes } = input;
  const dedupedSources = [...new Map(sources.map((s) => [s.source_release_id, s])).values()].sort((a, b) =>
    a.source_release_id.localeCompare(b.source_release_id),
  );
  return {
    generated_by: 'AgriNexus',
    view_type: viewType,
    exported_at: exportedAt,
    synthetic: release.manifest.synthetic,
    share_hash: shareHash,
    release: {
      release_id: release.manifest.release_id,
      manifest_sha256: release.manifestSha256,
      schema_family_version: release.manifest.schema_family_version,
      built_at: release.manifest.build.built_at,
    },
    filters,
    transformations: [...transformations],
    series: series.map((s) => ({
      series_id: s.series_id,
      label: s.label,
      provenance_class: s.provenance_class,
      derived_method_id: s.derived_method_id ?? null,
      domain: s.domain,
      item: s.item,
      element: s.element,
      dimensions: s.dimensions ?? {},
      unit: s.unit,
      licence_id: s.licence_id,
      citation: s.citation,
      status: s.status,
      baseline: s.baseline ?? null,
      emissions_scope: s.emissions_scope ?? null,
      gwp_basis: s.gwp_basis ?? null,
    })),
    sources: dedupedSources.map((s) => ({
      source_release_id: s.source_release_id,
      publisher: s.publisher,
      domain: s.domain,
      edition: s.edition,
      retrieved_utc: s.retrieval_utc,
      source_url: s.source_url,
      sha256: s.checksum.value,
      licence_id: s.licence_id,
      licence: s.licence,
      citation: s.citation,
    })),
    boundaries: boundaries
      ? {
          geometry_id: boundaries.geometry_id,
          source_url: boundaries.source_url,
          vintage: boundaries.boundary_vintage,
          licence_id: boundaries.licence_id,
          attribution: boundaries.attribution,
          disclaimer: boundaries.disclaimer,
        }
      : null,
    notes: {
      missing_values:
        'Missing, suppressed, not-applicable, and censored values keep their status and published text; they are never zero.',
      ...notes,
    },
    disclaimer,
  };
}
