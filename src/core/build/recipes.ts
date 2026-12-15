// Pure metadata for the "Build with FAOSTAT" hub (M5-08; R-FAO-03, R-FAO-06, R-BRAND-01 to R-BRAND-07,
// P-BU-01, D-130). Zero React/DOM imports; zero real statistics; zero invented API endpoints.
import type { GalleryExampleId } from '../catalogue/examples';

export const ALLOWED_BUILD_EXTERNAL_HOSTS = ['www.fao.org', 'bulks-faostat.fao.org'] as const;

export interface VerifiedExternalLink {
  id: string;
  url: string;
  /** ISO date when HTTP 200 and target content were verified directly. */
  checkedDate: string;
}

/**
 * Every external URL linked from the Build with FAOSTAT hub. Verified live on 2026-12-15 against
 * allowed FAO hosts only; no API endpoints are described or invented.
 */
export const BUILD_EXTERNAL_LINKS: Record<
  'faostatPortalEn' | 'faostatPortalFr' | 'faostatApiAnnouncement' | 'faostatDeveloperSignIn' | 'faoTerms' | 'bulkCatalogueJson',
  VerifiedExternalLink
> = {
  faostatPortalEn: {
    id: 'faostat-portal-en',
    url: 'https://www.fao.org/faostat/en/',
    checkedDate: '2026-12-15',
  },
  faostatPortalFr: {
    id: 'faostat-portal-fr',
    url: 'https://www.fao.org/faostat/fr/',
    checkedDate: '2026-12-15',
  },
  faostatApiAnnouncement: {
    id: 'faostat-api-announcement',
    url: 'https://www.fao.org/statistics/highlights-archive/highlights-detail/faostat-launches-a-new-api-developer-portal-to-make-data-access-easier/en',
    checkedDate: '2026-12-15',
  },
  faostatDeveloperSignIn: {
    id: 'faostat-developer-sign-in',
    url: 'https://www.fao.org/faostat/en/#developer-portal/sign-in',
    checkedDate: '2026-12-15',
  },
  faoTerms: {
    id: 'fao-terms',
    url: 'https://www.fao.org/contact-us/terms/db-terms-of-use/',
    checkedDate: '2026-12-15',
  },
  bulkCatalogueJson: {
    id: 'bulk-catalogue-json',
    url: 'https://bulks-faostat.fao.org/production/datasets_E.json',
    checkedDate: '2026-12-15',
  },
};

export type BuildRecipeId = 'python' | 'r' | 'typescript';
export type RecipeCiStatus = 'tested_in_ci' | 'manual' | 'blocked';

export interface BuildRecipeSpec {
  id: BuildRecipeId;
  /** Relative folder path inside the repository (`recipes/<id>`). */
  folder: string;
  /** Main executable script path inside the repository. */
  entryFile: string;
  /** Synthetic expected fixture output file path inside the repository. */
  expectedFile: string;
  readmeEn: string;
  readmeFr: string;
  /** Exact pinned toolchain and dependency summary. */
  pinnedToolchain: string;
  /** Automated CI status against synthetic fixtures (never silently skipped). */
  ciStatus: RecipeCiStatus;
  /** Command run in CI against synthetic fixtures (credentials-free, offline). */
  ciCommand: string;
  /** Manual command for live FAOSTAT bulk downloads or a local/published AgriNexus release. */
  manualCommand: string;
  /** Matching Example Gallery example id (`#/catalogue/examples`). */
  galleryExampleId: GalleryExampleId;
}

/**
 * Canonical list of standalone recipes under `recipes/`. Unit-tested against the filesystem so no
 * stale or undocumented recipe entry can drift out of step.
 */
export const BUILD_RECIPES: readonly BuildRecipeSpec[] = [
  {
    id: 'python',
    folder: 'recipes/python',
    entryFile: 'recipes/python/faostat_bulk_check.py',
    expectedFile: 'recipes/python/expected/qcl-fixture-summary.json',
    readmeEn: 'recipes/python/README.md',
    readmeFr: 'recipes/python/README.fr.md',
    pinnedToolchain: 'Python 3.12 (stdlib only; pyproject.toml + uv.lock)',
    ciStatus: 'tested_in_ci',
    ciCommand: 'npm run recipes:test',
    manualCommand: 'uv run --project recipes/python python recipes/python/faostat_bulk_check.py --domain QCL',
    galleryExampleId: 'production-and-yield',
  },
  {
    id: 'r',
    folder: 'recipes/r',
    entryFile: 'recipes/r/faostat_summary.R',
    expectedFile: 'recipes/r/expected/qcl-fixture-summary.json',
    readmeEn: 'recipes/r/README.md',
    readmeFr: 'recipes/r/README.fr.md',
    pinnedToolchain: 'R 4.4.3 in CI (base R only; DESCRIPTION pins R >= 4.4.0)',
    ciStatus: 'tested_in_ci',
    ciCommand: 'AGRINEXUS_REQUIRE_R=1 npm run recipes:test',
    manualCommand: 'Rscript recipes/r/faostat_summary.R --domain QCL',
    galleryExampleId: 'production-and-yield',
  },
  {
    id: 'typescript',
    folder: 'recipes/typescript',
    entryFile: 'recipes/typescript/read_release_shard.ts',
    expectedFile: 'recipes/typescript/expected/fs-fixture-observations.json',
    readmeEn: 'recipes/typescript/README.md',
    readmeFr: 'recipes/typescript/README.fr.md',
    pinnedToolchain: 'Node 24 (native TypeScript execution; package.json, zero dependencies)',
    ciStatus: 'tested_in_ci',
    ciCommand: 'npm run recipes:test',
    manualCommand: 'node recipes/typescript/read_release_shard.ts --releases-dir releases --series faostat.fs.210041.6121',
    galleryExampleId: 'food-security-diet-affordability',
  },
];

export interface CapacityTemplateSpec {
  id: 'series-register' | 'reconciliation-log';
  filename: string;
  /** Skeleton text or CSV header only — contains zero statistics. */
  skeleton: string;
}

/** Data-free skeleton templates for capacity development (R-FAO-06). */
export const CAPACITY_TEMPLATES: readonly CapacityTemplateSpec[] = [
  {
    id: 'series-register',
    filename: 'series-register-template.yaml',
    skeleton: [
      '# National / thematic atlas series register template (skeleton only — no figures)',
      'domain: "<FAOSTAT_DOMAIN_CODE>"',
      'source_url: "https://bulks-faostat.fao.org/production/<OFFICIAL_ZIP_FROM_datasets_E.json>"',
      'licence: "CC-BY-4.0 (verify dataset-specific third-party caveats)"',
      'series:',
      '  - series_id: "<source>.<domain>.<item_code>.<element_code>"',
      '    item_code: "<ITEM_CODE>"',
      '    element_code: "<ELEMENT_CODE>"',
      '    unit: "<EXACT_SOURCE_UNIT>"',
      '    period_frequency: "annual | multi_year | monthly"',
      '    missing_policy: "null (never 0)"',
      '    national_comparison_note: "<Document scope, calendar, or method differences vs NSO release>"',
    ].join('\n'),
  },
  {
    id: 'reconciliation-log',
    filename: 'national-vs-faostat-reconciliation-template.csv',
    skeleton: [
      'area_m49,item_code,element_code,period_id,faostat_value,faostat_flag,faostat_edition,national_value,national_source,national_release_date,method_or_scope_difference_note',
    ].join('\n'),
  },
];

/** Verify a URL uses HTTPS and points exclusively to an allowed FAO host. */
export function isAllowedBuildUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return (ALLOWED_BUILD_EXTERNAL_HOSTS as readonly string[]).includes(parsed.hostname);
  } catch {
    return false;
  }
}
