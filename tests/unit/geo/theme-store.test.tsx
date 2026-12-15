// Theme preference persistence and reactive store tests (M5-10; R-UX-06, P-SH-15).
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_STORAGE_KEY } from '@/core';
import {
  getThemePreference,
  resetThemePreferenceForTest,
  setThemePreference,
  useColourScheme,
  useThemePreference,
} from '@/geo';

function ThemeProbe() {
  const pref = useThemePreference();
  const scheme = useColourScheme();
  return (
    <div>
      <span data-testid="pref">{pref}</span>
      <span data-testid="scheme">{scheme}</span>
    </div>
  );
}

describe('theme preference store (localStorage and DOM sync)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetThemePreferenceForTest();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    resetThemePreferenceForTest();
  });

  it('defaults to system, persists Light and Dark to localStorage, and updates document dataset', () => {
    expect(getThemePreference()).toBe('system');
    expect(document.documentElement.dataset.theme).toBeUndefined();

    setThemePreference('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');

    // Simulate reload by clearing in-memory cache and reading from localStorage again.
    resetThemePreferenceForTest();
    expect(getThemePreference()).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');

    setThemePreference('light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');

    setThemePreference('system');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('system');
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(document.documentElement.style.colorScheme).toBe('light dark');
  });

  it('falls back to system when localStorage contains a corrupted value', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'corrupted-value-!!!');
    resetThemePreferenceForTest();
    expect(getThemePreference()).toBe('system');
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it('updates React hooks synchronously when theme changes or system prefers dark', () => {
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn((query: string) => ({
        matches: query === '(prefers-color-scheme: dark)',
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    try {
      render(<ThemeProbe />);
      expect(screen.getByTestId('pref')).toHaveTextContent('system');
      expect(screen.getByTestId('scheme')).toHaveTextContent('dark');

      act(() => {
        setThemePreference('light');
      });
      expect(screen.getByTestId('pref')).toHaveTextContent('light');
      expect(screen.getByTestId('scheme')).toHaveTextContent('light');

      act(() => {
        setThemePreference('dark');
      });
      expect(screen.getByTestId('pref')).toHaveTextContent('dark');
      expect(screen.getByTestId('scheme')).toHaveTextContent('dark');
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    }
  });
});
