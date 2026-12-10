import { createContext, type ReactNode, useContext } from 'react';
import { useStore } from 'zustand';
import type { StoreState, ViewStore } from './store';

const StoreContext = createContext<ViewStore | null>(null);

export function ViewStoreProvider({ store, children }: { store: ViewStore; children: ReactNode }) {
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useView<T>(select: (s: StoreState) => T): T {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useView must be used inside ViewStoreProvider');
  return useStore(store, select);
}
