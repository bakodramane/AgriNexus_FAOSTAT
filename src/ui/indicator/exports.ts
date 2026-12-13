// Exports of the indicator view (R-EXP-01, R-EXP-02, R-EXP-04): the shown period or the whole series
// as observation CSV, and a metadata file that travels with them: release and manifest hash, series
// definition and citation, every source release used with its licence, the boundary attribution and
// disclaimer, and the independent-project disclaimer in both languages.
import {
  type Geography,
  type LocalisedText,
  type Observation,
  observationsCsv,
  type ObservationExportRow,
  type Period,
  safeFileName,
  type Series,
} from '@/core';
import type { LoadedGeometry, LoadedRelease } from '@/data';

export function exportRows(observations: readonly Observation[], series: Series, release: LoadedRelease): ObservationExportRow[] {
  const rows: ObservationExportRow[] = [];
  for (const o of observations) {
    const geography: Geography | undefined = release.geoById.get(o.geo_id);
    const period: Period | undefined = release.periodById.get(o.period_id);
    if (geography && period) rows.push({ observation: o, series, geography, period });
  }
  return rows;
}

export function csvFor(observations: readonly Observation[], series: Series, release: LoadedRelease, lang: 'en' | 'fr'): string {
  return observationsCsv(exportRows(observations, series, release), lang);
}

export function exportFileName(release: LoadedRelease, series: Series, suffix: string, extension: string): string {
  const synthetic = release.manifest.synthetic ? '_SYNTHETIC' : '';
  return `${safeFileName(`agrinexus_${release.manifest.release_id}_${series.series_id}_${suffix}${synthetic}`)}.${extension}`;
}

export interface MetadataInput {
  release: LoadedRelease;
  series: Series;
  observations: readonly Observation[];
  period: Period | null;
  geometry: LoadedGeometry | null;
  disclaimer: LocalisedText;
  exportedAt: string;
}

export function metadata(input: MetadataInput): Record<string, unknown> {
  const { release, series, observations, period, geometry, disclaimer, exportedAt } = input;
  const used = new Set(observations.map((o) => o.source_release_id));
  const sources = release.sources
    .filter((s) => used.has(s.source_release_id))
    .map((s) => ({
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
    }));
  return {
    generated_by: 'AgriNexus',
    exported_at: exportedAt,
    synthetic: release.manifest.synthetic,
    release: {
      release_id: release.manifest.release_id,
      manifest_sha256: release.pointer.manifest_sha256,
      schema_family_version: release.manifest.schema_family_version,
      built_at: release.manifest.build.built_at,
    },
    series: {
      series_id: series.series_id,
      label: series.label,
      definition: series.definition,
      unit: series.unit,
      domain: series.domain,
      item: series.item,
      element: series.element,
      citation: series.citation,
      licence_id: series.licence_id,
      baseline: series.baseline ?? null,
      emissions_scope: series.emissions_scope ?? null,
      gwp_basis: series.gwp_basis ?? null,
      status: series.status,
    },
    period_shown: period ? { period_id: period.period_id, start: period.start, end: period.end } : null,
    sources,
    boundaries: geometry
      ? {
          geometry_id: geometry.record.geometry_id,
          source_url: geometry.record.source_url,
          vintage: geometry.record.boundary_vintage,
          licence_id: geometry.record.licence_id,
          attribution: geometry.record.attribution,
          disclaimer: geometry.record.disclaimer,
        }
      : null,
    notes: {
      missing_values:
        'Missing, suppressed, not-applicable, and censored values keep their status and published text; they are never zero.',
    },
    disclaimer,
  };
}
