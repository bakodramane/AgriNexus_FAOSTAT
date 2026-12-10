// Supported interface languages and their formatting locales (R-UX-07).
// Ported from AgriWorld src/i18n.ts (LANGUAGES) and Food Trade Navigator src/i18n/index.ts
// (resolveLocale), at the SHAs pinned in docs/UPSTREAM_AUDIT.md.

export const LANGS = ['en', 'fr'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'en';

/** BCP 47 tags used for Intl formatting: British English and metropolitan French. */
export const LOCALE_TAGS: Readonly<Record<Lang, string>> = { en: 'en-GB', fr: 'fr-FR' };

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANGS as readonly string[]).includes(value);
}

/** An explicit language code, or English. Unknown values ("de", "toString") are never trusted. */
export function resolveLang(requested: string | null | undefined): Lang {
  return isLang(requested) ? requested : DEFAULT_LANG;
}

/**
 * First supported language in the reader's preferences (for example navigator.languages),
 * matching on the primary subtag: "fr-CA" gives French. Falls back to English.
 */
export function preferredLang(preferences: readonly string[] | null | undefined): Lang {
  for (const tag of preferences ?? []) {
    const primary = tag.toLowerCase().split('-')[0];
    if (isLang(primary)) return primary;
  }
  return DEFAULT_LANG;
}
