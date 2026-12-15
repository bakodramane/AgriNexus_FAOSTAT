// Reader appearance preferences (M5-10; R-UX-06, P-SH-15): in-app theme choice (System / Light /
// Dark) stored in localStorage only, plus OS colour scheme, forced-colours high contrast, and
// reduced-motion queries. Shared through src/geo so maps, legends, charts, and the shell stay in sync.
import { useSyncExternalStore } from 'react';
import { parseThemePreference, resolveTheme, THEME_STORAGE_KEY, type ThemePreference } from '@/core';
import type { ColourScheme } from './palette';

const DARK_QUERY = '(prefers-color-scheme: dark)';
const FORCED_COLORS_QUERY = '(forced-colors: active)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function matchQuery(query: string): MediaQueryList | null {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query) : null;
}

function readStoredPreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    return parseThemePreference(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'system';
  }
}

export function applyThemePreference(preference: ThemePreference): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (preference === 'light' || preference === 'dark') {
    root.dataset.theme = preference;
    root.style.colorScheme = preference;
  } else {
    delete root.dataset.theme;
    root.style.colorScheme = 'light dark';
  }
}

let cachedPreference: ThemePreference | null = null;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const listener of listeners) listener();
}

export function getThemePreference(): ThemePreference {
  if (cachedPreference === null) {
    cachedPreference = readStoredPreference();
    applyThemePreference(cachedPreference);
  }
  return cachedPreference;
}

export function setThemePreference(next: ThemePreference): void {
  const valid = parseThemePreference(next);
  cachedPreference = valid;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, valid);
    } catch {
      // Private browsing or blocked storage: apply in-memory for this session without failing.
    }
  }
  applyThemePreference(valid);
  notifyListeners();
}

/** Reset cached module state between unit tests; re-reads localStorage on next access. */
export function resetThemePreferenceForTest(): void {
  cachedPreference = null;
  if (typeof document !== 'undefined') {
    delete document.documentElement.dataset.theme;
    document.documentElement.style.colorScheme = '';
  }
}

function subscribeTheme(onChange: () => void): () => void {
  listeners.add(onChange);
  const darkMedia = matchQuery(DARK_QUERY);
  darkMedia?.addEventListener('change', onChange);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) {
      cachedPreference = readStoredPreference();
      applyThemePreference(cachedPreference);
      notifyListeners();
    }
  };
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(onChange);
    darkMedia?.removeEventListener('change', onChange);
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
  };
}

function currentScheme(): ColourScheme {
  const pref = getThemePreference();
  const systemDark = matchQuery(DARK_QUERY)?.matches ?? false;
  return resolveTheme(pref, systemDark);
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(subscribeTheme, getThemePreference, () => 'system');
}

export function useColourScheme(): ColourScheme {
  return useSyncExternalStore(subscribeTheme, currentScheme, () => 'light');
}

function subscribeMedia(query: string) {
  return (onChange: () => void): (() => void) => {
    const m = matchQuery(query);
    m?.addEventListener('change', onChange);
    return () => m?.removeEventListener('change', onChange);
  };
}

export function useForcedColors(): boolean {
  return useSyncExternalStore(
    subscribeMedia(FORCED_COLORS_QUERY),
    () => matchQuery(FORCED_COLORS_QUERY)?.matches ?? false,
    () => false,
  );
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeMedia(REDUCED_MOTION_QUERY),
    () => matchQuery(REDUCED_MOTION_QUERY)?.matches ?? false,
    () => false,
  );
}
