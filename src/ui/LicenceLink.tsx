// A link from a withheld message to where the reader can check the reason (UX-09): the catalogue's Domains tab,
// filtered to one domain, shows that domain's availability, the reason, and its licence. No page of its own.
import { DEFAULT_CATALOGUE_STATE, DEFAULT_VIEW, serialiseHash } from '@/core';
import { useLang } from '@/i18n';

export function licenceHref(domain: string): string {
  return serialiseHash({ ...DEFAULT_VIEW, module: 'catalogue', catalogue: { ...DEFAULT_CATALOGUE_STATE, tab: 'domains', domain } });
}

/** The reason a detailed trade matrix (TM) is withheld, in plain words, with the link that backs it. */
export function TradeMatrixReason() {
  const { t } = useLang();
  return (
    <>
      <p data-testid="withheld-reason">{t('withheld.tmReason')}</p>
      <p>
        <a href={licenceHref('TM')} data-testid="withheld-licence-link">
          {t('withheld.licenceLink')}
        </a>
      </p>
    </>
  );
}
