// The acute food insecurity section of the Food Security module (P-FS-12): what IPC and the Cadre
// Harmonisé measure, the five phases, whether this release carries any analysis, and the official pages.
// No map and no country value: a phase is never inferred from PoU or FIES (see acute.ts).
import type { Series } from '@/core';
import { useLang } from '@/i18n';
import { ACUTE_LINKS, ACUTE_PHASES, acuteStatus } from './acute';

export function AcuteSection({ series }: { series: readonly Series[] }) {
  const { t } = useLang();
  const status = acuteStatus(series);
  return (
    <section aria-labelledby="acute-heading" className="indicator__acute" data-testid="acute">
      <h2 id="acute-heading">{t('foodSecurity.acute.heading')}</h2>
      <p>{t('foodSecurity.acute.what')}</p>
      <p role="status" data-testid="acute-status">
        {status.status === 'in_release' ? t('foodSecurity.acute.inRelease') : t('foodSecurity.acute.notInRelease')}
      </p>
      <h3>{t('foodSecurity.acute.phasesHeading')}</h3>
      <ol className="indicator__phases" data-testid="acute-phases">
        {ACUTE_PHASES.map((p) => (
          <li key={p}>
            <strong>{t(`foodSecurity.acute.phases.p${p}.name`)}</strong>: {t(`foodSecurity.acute.phases.p${p}.text`)}
          </li>
        ))}
      </ol>
      <p>{t('foodSecurity.acute.caveat')}</p>
      <ul data-testid="acute-links">
        {ACUTE_LINKS.map((l) => (
          <li key={l.id}>
            <a href={l.href} rel="noopener noreferrer">
              {t(`foodSecurity.acute.links.${l.id}`)}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
