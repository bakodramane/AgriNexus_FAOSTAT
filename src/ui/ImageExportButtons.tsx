// Lightweight lazy-loading SVG and PNG image export controls (M5-09; R-EXP-04, P-SH-13, R-PERF).
// Dynamically imports `./exportImage` only when clicked, keeping initial shell and map renders fast.
import { useState } from 'react';
import { useLang } from '@/i18n';
import type { ImageExportFormat } from './exportImage';

export interface ImageExportButtonsProps {
  /** 'map' or 'chart' — picks accessible EN/FR labels. */
  kind: 'map' | 'chart';
  /** Test ID prefix, e.g. 'export-map' -> 'export-map-svg' and 'export-map-png'. */
  testIdPrefix: string;
  disabled?: boolean;
  onExport: (format: ImageExportFormat) => Promise<void>;
}

export function ImageExportButtons({ kind, testIdPrefix, disabled = false, onExport }: ImageExportButtonsProps) {
  const { t } = useLang();
  const [busy, setBusy] = useState<ImageExportFormat | null>(null);
  const [error, setError] = useState<boolean>(false);

  const run = async (format: ImageExportFormat) => {
    setBusy(format);
    setError(false);
    try {
      await onExport(format);
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="export-image-bar" data-testid={`${testIdPrefix}-bar`}>
      <button
        type="button"
        disabled={disabled || busy !== null}
        data-testid={`${testIdPrefix}-svg`}
        onClick={() => void run('svg')}
      >
        {busy === 'svg' ? t('exportImage.working') : t(`exportImage.${kind}Svg`)}
      </button>
      <button
        type="button"
        disabled={disabled || busy !== null}
        data-testid={`${testIdPrefix}-png`}
        onClick={() => void run('png')}
      >
        {busy === 'png' ? t('exportImage.working') : t(`exportImage.${kind}Png`)}
      </button>
      {error && (
        <span role="status" className="export-image-bar__error" data-testid={`${testIdPrefix}-error`}>
          {t('exportImage.failed')}
        </span>
      )}
    </div>
  );
}
