// Shared "Reproduce this view" panel (M5-09; R-FAO-04, R-EXP-02, R-BRAND-06, D-131).
// Shown across Agriculture, Food Security, Trade, Climate, Compare (trends, split, scatter, stories),
// and Profile. Lazily loads ReproducePanelBody only when expanded so Example Gallery metadata stays
// off the cold map critical path (M5-12, R-PERF).
import { Suspense, useState } from 'react';
import { lazyModule } from './lazyModule';
import type { Series, ViewState } from '@/core';
import type { LoadedRelease } from '@/data';
import { useLang } from '@/i18n';

const ReproducePanelBody = lazyModule(() => import('./ReproducePanelBody'));

export interface ReproduceDownloadAction {
  id: string;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}

export interface ReproducePanelProps {
  release: LoadedRelease;
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
  /** Series displayed in this view (deduplicated automatically). */
  seriesList: readonly Series[];
  /** Optional observed source release IDs for exact provenance; falls back to matching domain sources. */
  observedSourceIds?: ReadonlySet<string> | undefined;
  /** Existing view CSV and metadata JSON download handlers (single export path per view). */
  downloads: readonly ReproduceDownloadAction[];
  /** Trade bilateral-absent notice when TM bilateral shards are excluded (owner action 12, D-123). */
  bilateralAbsent?: boolean;
  /** Optional extra note shown inside the panel (e.g. partial load error warning). */
  extraNote?: string | null;
}

export function ReproducePanel(props: ReproducePanelProps) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  return (
    <details
      className="reproduce-panel"
      data-testid="reproduce-panel"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="reproduce-panel__summary" data-testid="reproduce-toggle">
        {t('reproduce.heading')}
      </summary>
      {open && (
        <Suspense fallback={<p role="status">{t('data.loading')}</p>}>
          <ReproducePanelBody {...props} />
        </Suspense>
      )}
    </details>
  );
}
