// English interface messages (British English). The French dictionary must have the same shape:
// the `Messages` type makes a missing or extra key a compile error, and tests/unit/i18n checks
// placeholders and typography. Placeholders use i18next syntax: {{name}}.

export const en = {
  app: {
    name: 'AgriNexus',
    subtitle: 'Exploring the Power of FAOSTAT Data',
  },
  shell: {
    skipToMain: 'Skip to main content',
    navLabel: 'Modules',
    notBuilt: 'This module is not built yet. No data is shown until it is.',
    officialPrefix: 'For official statistics, visit',
    officialSuffix: '.',
    officialLinkLabel: 'FAOSTAT',
  },
  modules: {
    overview: 'Overview',
    agriculture: 'Agriculture',
    'food-security': 'Food security',
    trade: 'Trade',
    climate: 'Climate and environment',
    compare: 'Compare',
    profile: 'Country profile',
    catalogue: 'Data catalogue',
    build: 'Build an indicator',
  },
  link: {
    ignored: 'Some settings in this link were not recognised and have been ignored: {{keys}}.',
    unsupportedVersion: 'This link was made for a different version of AgriNexus, so its settings have been ignored.',
    tooLong: 'This link is too long to read, so its settings have been ignored.',
    pinUnavailable: 'This link refers to data release {{pinned}}, which is not available. Showing release {{loaded}} instead; values may differ.',
    dismiss: 'Dismiss',
  },
  data: {
    loading: 'Loading the data release…',
    none: 'No data release is available yet, so no data is shown.',
    staleRelease: 'A newer data release could not be loaded. Still showing release {{id}}.',
    errors: {
      network: 'The data could not be downloaded. Check your connection, then reload the page.',
      http: 'No data release is available yet, so no data is shown.',
      integrity: 'A data file did not match its published checksum, so it was not used. Reload the page; if this continues, a new release is being published.',
      invalid: 'A data file could not be read, so it was not used.',
      mixed_release: 'Files from two different data releases were found, so neither was used. Reload the page.',
      unsupported_version: 'This data release needs a newer version of AgriNexus. Reload the page.',
      insecure_context: 'Data files can only be checked over a secure (https) connection, so no data is shown.',
      not_in_release: 'This data is not part of the loaded release.',
      aborted: 'The request was cancelled.',
    },
    releaseHeading: 'Data release',
    releaseLabel: 'Release',
    builtLabel: 'Built',
    countsLabel: 'Contents',
    counts: '{{series}} series, {{geographies}} geographies, {{observations}} observations',
    synthetic: 'This release holds made-up data for development and testing. Its figures are not real statistics.',
    sourcesHeading: 'Sources and as-of dates',
    sourceName: '{{name}}:',
    sourceEdition: 'edition {{edition}}',
    sourceRetrieved: 'retrieved {{date}}',
    sourceLicence: 'licence {{licence}}',
  },
  language: {
    label: 'Language',
    /** Name of each language in that language, for the switch. */
    names: { en: 'English', fr: 'Français' },
  },
  disclaimer: {
    text: 'AgriNexus is an independent open-source project by {{developer}}. It is not an official product of the Food and Agriculture Organization of the United Nations (FAO) or the United Nations, and is not endorsed by them.',
  },
  value: {
    missing: 'No data',
    suppressed: 'Suppressed by publisher',
    notApplicable: 'Not applicable',
    censoredNote: 'Published as {{raw}}: a reporting threshold, not an exact value',
  },
  units: {
    percentagePoints: 'pp',
  },
} as const;

type Widen<T> = { readonly [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };

/** Shape every language must provide. */
export type Messages = Widen<typeof en>;
