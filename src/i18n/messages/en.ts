// English interface messages (British English). The French dictionary must have the same shape:
// the `Messages` type makes a missing or extra key a compile error, and tests/unit/i18n checks
// placeholders and typography. Placeholders use i18next syntax: {{name}}.

export const en = {
  app: {
    name: 'AgriNexus',
    subtitle: 'Exploring the Power of FAOSTAT Data',
  },
  shell: {
    noRelease: 'Under construction: no data release is loaded yet.',
    officialPrefix: 'For official statistics, visit',
    officialSuffix: '.',
    officialLinkLabel: 'FAOSTAT',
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
