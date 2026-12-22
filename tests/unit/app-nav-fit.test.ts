// When the nine navigation items sit on one row and when they collapse into the Menu (UX-03, D-151).
import { describe, expect, it } from 'vitest';
import { NAV_SLACK, navFits } from '@/app/navFit';

describe('navFits', () => {
  it('shows the flat row when the items fit, and the menu when they do not', () => {
    expect(navFits(985, 1248, 'flat')).toBe('flat');
    expect(navFits(1197, 1248, 'flat')).toBe('flat');
    expect(navFits(1197, 1184, 'flat')).toBe('menu');
    expect(navFits(1300, 1248, 'menu')).toBe('menu');
  });

  it('keeps the flat row while it fits exactly, and drops it one pixel over', () => {
    expect(navFits(1000, 1000, 'flat')).toBe('flat');
    expect(navFits(1001, 1000, 'flat')).toBe('menu');
  });

  it('comes back from the menu only with the slack to spare, so a resize at the edge does not flip it', () => {
    expect(NAV_SLACK).toBeGreaterThan(0);
    expect(navFits(1000, 1000, 'menu')).toBe('menu');
    expect(navFits(1000, 1000 + NAV_SLACK - 1, 'menu')).toBe('menu');
    expect(navFits(1000, 1000 + NAV_SLACK, 'menu')).toBe('flat');
    // Walking the width across the edge flips once each way, not on every pixel.
    let mode: 'flat' | 'menu' = 'flat';
    const flips: number[] = [];
    for (let width = 1010; width >= 990; width -= 1) {
      const next = navFits(1000, width, mode);
      if (next !== mode) flips.push(width);
      mode = next;
    }
    for (let width = 990; width <= 1010; width += 1) {
      const next = navFits(1000, width, mode);
      if (next !== mode) flips.push(width);
      mode = next;
    }
    expect(flips).toEqual([999, 1008]);
  });

  it('keeps the current state when nothing has been measured yet', () => {
    expect(navFits(0, 1000, 'flat')).toBe('flat');
    expect(navFits(1000, 0, 'menu')).toBe('menu');
  });
});
