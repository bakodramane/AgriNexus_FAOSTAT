// A part of the app whose code arrives when it is first needed. A failed download (of the chunk, or of the
// CSS and chunks Vite preloads for it) rejects the import, and is marked here so that the reader is not told
// to check their connection when the fault is the application's (ModuleBoundary).
import { type ComponentType, lazy } from 'react';

export class ModuleLoadError extends Error {
  override name = 'ModuleLoadError';
  constructor(cause: unknown) {
    super('A part of the application could not be downloaded.', { cause });
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the constraint React.lazy itself uses
export function lazyModule<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(() =>
    load().catch((cause: unknown) => {
      throw new ModuleLoadError(cause);
    }),
  );
}
