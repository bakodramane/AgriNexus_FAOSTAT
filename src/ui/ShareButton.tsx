// Shared release-pinned Share control (M5-09; R-UX-04, P-SH-11).
// Copies the canonical hash URL with `r=<active release id>`, announces "Link copied" via an
// aria-live region in EN/FR, and reveals a selectable read-only field when the clipboard is unavailable.
import { useId, useRef, useState } from 'react';
import { buildShareUrl, type ViewState } from '@/core';
import { useLang } from '@/i18n';

export interface ShareButtonProps {
  view: ViewState;
  releaseId: string;
  /** Optional custom test ID prefix; defaults to 'share-link'. */
  testIdPrefix?: string;
}

export function ShareButton({ view, releaseId, testIdPrefix = 'share-link' }: ShareButtonProps) {
  const { t } = useLang();
  const [status, setStatus] = useState<'idle' | 'copied' | 'fallback'>('idle');
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fieldId = useId();

  const shareUrl = () => {
    const base = typeof window !== 'undefined' ? window.location.href : '';
    return buildShareUrl(base, view, releaseId);
  };

  const onShare = () => {
    const url = shareUrl();
    const showFallback = () => {
      setFallbackUrl(url);
      setStatus('fallback');
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 0);
    };
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      navigator.clipboard.writeText(url).then(
        () => {
          setFallbackUrl(null);
          setStatus('copied');
        },
        showFallback,
      );
    } else {
      showFallback();
    }
  };

  return (
    <div className="share-control" data-testid={`${testIdPrefix}-control`}>
      <button
        type="button"
        className="share-control__button"
        data-testid={testIdPrefix}
        onClick={onShare}
      >
        {status === 'copied' ? t('share.copied') : t('share.button')}
      </button>
      <span className="visually-hidden" role="status" aria-live="polite" aria-atomic="true" data-testid={`${testIdPrefix}-status`}>
        {status === 'copied'
          ? t('share.copiedAnnouncement', { release: releaseId })
          : status === 'fallback'
            ? t('share.fallbackAnnouncement')
            : ''}
      </span>
      {status === 'fallback' && fallbackUrl && (
        <div className="share-control__fallback" data-testid={`${testIdPrefix}-fallback`}>
          <label htmlFor={fieldId} className="share-control__fallback-label">
            {t('share.fallbackLabel')}
          </label>
          <input
            ref={inputRef}
            id={fieldId}
            type="text"
            readOnly
            value={fallbackUrl}
            className="share-control__input"
            data-testid={`${testIdPrefix}-input`}
            onFocus={(e) => e.currentTarget.select()}
          />
        </div>
      )}
    </div>
  );
}
