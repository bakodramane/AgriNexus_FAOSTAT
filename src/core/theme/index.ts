// Pure theme preference model (M5-10; R-UX-06, P-SH-15). Zero React or browser globals.
// Theme is a personal preference stored in localStorage only; it never enters share URLs.

export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'agrinexus.theme';

/**
 * Parse a stored or supplied theme preference; any unknown, missing, or corrupted value falls back
 * safely to `'system'`.
 */
export function parseThemePreference(raw: unknown): ThemePreference {
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  return 'system';
}

/** Resolve the effective light/dark scheme from the user preference and OS `prefers-color-scheme`. */
export function resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  if (preference === 'light') return 'light';
  if (preference === 'dark') return 'dark';
  return systemDark ? 'dark' : 'light';
}
