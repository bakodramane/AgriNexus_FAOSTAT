import type { Series } from '@/core';
import { useLang } from '@/i18n';

export function ClimateMethod({ series }: { series: Series }) {
  const { t } = useLang();
  const { baseline, emissions_scope: scope, gwp_basis: gwp } = series;

  return (
    <>
      {baseline && (
        <p data-testid="climate-baseline">
          {typeof baseline === 'string'
            ? t('climate.baselineText', { baseline })
            : t('climate.baseline', { period: baseline.period.replace('-', '–'), provider: baseline.provider })}
        </p>
      )}
      {scope && <p data-testid="climate-emissions-scope">{t('climate.emissionsScope', { scope: t(`climate.scopes.${scope}`) })}</p>}
      {gwp && <p data-testid="climate-gwp">{t('climate.gwpBasis', { basis: gwp })}</p>}
    </>
  );
}
