// Theme preference core & export light-theme tests (M5-10; R-UX-06, P-SH-15, D-132).
import { describe, expect, it } from 'vitest';
import {
  buildShareUrl,
  DEFAULT_VIEW,
  parseHash,
  parseThemePreference,
  pinnedShareHash,
  resolveTheme,
  serialiseHash,
  THEME_PREFERENCES,
  THEME_STORAGE_KEY,
} from '@/core';
import { normaliseChartSvgForLightExport } from '@/ui/exportImage';

describe('theme preference resolution and URL isolation (R-UX-06, P-SH-15)', () => {
  it('resolves System, Light, and Dark against the OS preference', () => {
    expect(THEME_PREFERENCES).toEqual(['system', 'light', 'dark']);
    expect(THEME_STORAGE_KEY).toBe('agrinexus.theme');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('light', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('dark', true)).toBe('dark');
  });

  it('falls back safely to system for missing, unknown, or corrupted values', () => {
    expect(parseThemePreference('system')).toBe('system');
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference(null)).toBe('system');
    expect(parseThemePreference(undefined)).toBe('system');
    expect(parseThemePreference('')).toBe('system');
    expect(parseThemePreference('high-contrast')).toBe('system');
    expect(parseThemePreference('DARK')).toBe('system');
    expect(parseThemePreference('{"theme":"dark"}')).toBe('system');
    expect(parseThemePreference(42)).toBe('system');
  });

  it('never enters share URLs and is rejected as an unknown URL parameter', () => {
    const view = { ...DEFAULT_VIEW, module: 'agriculture' as const, indicator: 'faostat.qcl.1717.5510' };
    const hash = serialiseHash(view);
    const pinned = pinnedShareHash(view, 'fixture-0001');
    const shareUrl = buildShareUrl('https://example.org/atlas/?theme=dark#/agriculture', view, 'fixture-0001');
    expect(hash).not.toContain('theme');
    expect(pinned).not.toContain('theme');
    expect(shareUrl).not.toContain('theme');

    const parsed = parseHash('#/agriculture?v=1&theme=dark');
    expect(parsed.issues).toEqual([{ key: 'theme', reason: 'unknown_parameter' }]);
    expect(serialiseHash(parsed.state)).toBe('#/agriculture?v=1');
  });

  it('remaps dark-mode ECharts SVG ink tokens to light-theme tokens for print-friendly exports (D-132)', () => {
    const darkSvg =
      '<svg><line stroke="#2c322f"/><text fill="#b8c0ba">2024</text><path stroke="#84b9f3" fill="rgba(132, 185, 243, 0.22)"/><circle fill="#5cc4ad" stroke="#141816"/></svg>';
    const lightSvg = normaliseChartSvgForLightExport(darkSvg);
    expect(lightSvg).toContain('stroke="#e4e6e3"');
    expect(lightSvg).toContain('fill="#4a524d"');
    expect(lightSvg).toContain('stroke="#2370cd"');
    expect(lightSvg).toContain('rgba(35, 112, 205, 0.18)');
    expect(lightSvg).toContain('fill="#1b5e50"');
    expect(lightSvg).toContain('stroke="#fbfbf8"');
  });
});
