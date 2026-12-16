// A module's code arrives when the reader first opens it. If it cannot (offline, or a newer deployment
// replaced the file), React would take down the whole page, so this says what happened in its place.
// The shell keys it by module: modules already loaded still open.
import { Component, type ReactNode } from 'react';
import { useLang } from '@/i18n';

export class ModuleBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? <ModuleFailed /> : this.props.children;
  }
}

function ModuleFailed() {
  const { t } = useLang();
  return (
    <div className="shell__notice" role="alert" data-testid="module-failed">
      <p>{t('shell.moduleFailed')}</p>
      <button type="button" onClick={() => window.location.reload()}>
        {t('shell.reload')}
      </button>
    </div>
  );
}
