// A module's code arrives when the reader first opens it. If it cannot (offline, or a newer deployment
// replaced the file), React would take down the whole page, so this says what happened in its place. Only a
// failed download (ModuleLoadError) is blamed on the connection; any other error is the application's, and
// the reader is told so. The shell keys it by module: modules already loaded still open. Nothing is sent
// anywhere: React reports the caught error on the console.
import { Component, type ReactNode } from 'react';
import { useLang } from '@/i18n';
import { ModuleLoadError } from '@/ui/lazyModule';

type Failure = 'load' | 'render';

export class ModuleBoundary extends Component<{ children: ReactNode }, { failure: Failure | null }> {
  override state: { failure: Failure | null } = { failure: null };
  static getDerivedStateFromError(error: unknown): { failure: Failure } {
    return { failure: error instanceof ModuleLoadError ? 'load' : 'render' };
  }
  override render() {
    return this.state.failure ? <ModuleFailed failure={this.state.failure} /> : this.props.children;
  }
}

function ModuleFailed({ failure }: { failure: Failure }) {
  const { t } = useLang();
  return (
    <div className="shell__notice" role="alert" data-testid="module-failed">
      <p>{t(failure === 'load' ? 'shell.moduleFailed' : 'shell.moduleError')}</p>
      <button type="button" onClick={() => window.location.reload()}>
        {t('shell.reload')}
      </button>
    </div>
  );
}
