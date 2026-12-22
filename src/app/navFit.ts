// Whether the nine navigation items fit on one row (UX-03, D-151). The row shows flat when it fits and
// collapses into the "Menu" disclosure when it does not. To stop it flipping while a window is resized
// near the edge, a collapsed row comes back only when it fits with `slack` pixels to spare.
export type NavMode = 'flat' | 'menu';

export const NAV_SLACK = 8;

export function navFits(needed: number, available: number, current: NavMode, slack = NAV_SLACK): NavMode {
  if (!(needed > 0) || !(available > 0)) return current;
  if (current === 'flat') return needed <= available ? 'flat' : 'menu';
  return needed + slack <= available ? 'flat' : 'menu';
}
