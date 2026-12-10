// Global view store (R-UX-02). Lives in src/app: features receive state and callbacks as props,
// because features may not import the app shell (D-18).
import { createStore } from 'zustand/vanilla';
import { DEFAULT_VIEW, type UrlIssue, type ViewState } from '@/core';

export type HistoryMode = 'push' | 'replace';

export interface StoreState {
  view: ViewState;
  /** Link settings that were ignored, shown to the reader until dismissed. */
  issues: UrlIssue[];
  /** How the next URL update should enter history. */
  historyMode: HistoryMode;
  update: (patch: Partial<ViewState>, mode?: HistoryMode) => void;
  /** Replace the whole view from a URL (no new history entry). */
  load: (view: ViewState, issues: UrlIssue[]) => void;
  dismissIssues: () => void;
}

export function createViewStore(initial: ViewState = DEFAULT_VIEW) {
  return createStore<StoreState>()((set) => ({
    view: { ...initial, compare: [...initial.compare] },
    issues: [],
    historyMode: 'replace',
    update: (patch, mode = 'push') => set((s) => ({ view: { ...s.view, ...patch }, historyMode: mode })),
    load: (view, issues) => set({ view, issues, historyMode: 'replace' }),
    dismissIssues: () => set({ issues: [] }),
  }));
}

export type ViewStore = ReturnType<typeof createViewStore>;
