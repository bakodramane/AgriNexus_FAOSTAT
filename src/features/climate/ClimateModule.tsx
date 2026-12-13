import { useMemo } from 'react';
import { type Period, serialiseHash, type Series, type ViewState } from '@/core';
import { type LoadedRelease, useReleaseState } from '@/data';
import { useLang } from '@/i18n';
import { chooseSeries, IndicatorView, moduleSeries } from '@/ui';

interface ClimateProps {
  view: ViewState;
  update: (patch: Partial<ViewState>, mode?: 'push' | 'replace') => void;
}

export default function ClimateModule({ view, update }: ClimateProps) {
  const { release } = useReleaseState();
  const { t } = useLang();
  const options = useMemo(() => release ? moduleSeries(release.series, 'climate') : [], [release]);
  const series = chooseSeries(view.indicator, options, 'climate');
  if (!release) return null;
  if (!series) return <p data-testid="climate-empty">{t('climate.noSeries')}</p>;

  return (
    <div className="indicator" data-testid="climate">
      <IndicatorView
        module="climate"
        release={release}
        series={series}
        options={options}
        view={view}
        update={update}
        seriesDetails={<ClimateDetails series={series} />}
        periodActions={(period) => <CropLinks release={release} series={series} view={view} period={period} />}
      />
    </div>
  );
}

function ClimateDetails({ series }: { series: Series }) {
  const { t } = useLang();
  const { baseline, emissions_scope: scope, gwp_basis: gwp } = series;
  const waterStress = series.domain === 'SDGB' && series.item.code === '24027-_T';
  const waterEfficiency = series.domain === 'SDGB' && series.item.code.startsWith('24028-');
  const irrigation = series.domain === 'RL' && series.item.code === '6690';

  return (
    <>
      {series.status === 'experimental' && <p className="indicator__note" data-testid="climate-experimental">{t('climate.experimental')}</p>}
      {baseline && (
        <p data-testid="climate-baseline">
          {typeof baseline === 'string'
            ? t('climate.baselineText', { baseline })
            : t('climate.baseline', { period: baseline.period.replace('-', '–'), provider: baseline.provider })}
        </p>
      )}
      {scope && <p data-testid="climate-emissions-scope">{t('climate.emissionsScope', { scope: t(`climate.scopes.${scope}`) })}</p>}
      {gwp && <p data-testid="climate-gwp">{t('climate.gwpBasis', { basis: gwp })}</p>}
      {scope && <p className="indicator__note">{t('climate.overlappingScopes')}</p>}
      {(waterStress || waterEfficiency) && (
        <p className="indicator__note">{t(waterStress ? 'climate.waterStress' : 'climate.aquastat')}</p>
      )}
      {irrigation && <p className="indicator__note">{t('climate.irrigationSource')}</p>}
    </>
  );
}

function CropLinks({ release, series, view, period }: { release: LoadedRelease; series: Series; view: ViewState; period: Period }) {
  const { t } = useLang();
  if (!view.geography || !series.themes?.some((theme) => theme.id === 'climate.crops')) return null;
  const target = { ...view, module: 'agriculture' as const, period: period.period_id, changeFrom: null };
  const links = ([
    ['5510', 'climate.openProduction'],
    ['5412', 'climate.openYield'],
  ] as const).flatMap(([element, label]) => {
    const indicator = `faostat.qcl.${series.item.code}.${element}`;
    return release.seriesById.get(indicator)?.themes?.some((theme) => theme.id.startsWith('agriculture.'))
      ? [{ indicator, label }]
      : [];
  });
  if (!links.length) return null;
  return (
    <ul className="indicator__note" data-testid="climate-crop-links">
      {links.map(({ indicator, label }) => (
        <li key={indicator}><a href={serialiseHash({ ...target, indicator })}>{t(label)}</a></li>
      ))}
    </ul>
  );
}
