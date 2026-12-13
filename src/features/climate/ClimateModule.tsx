import { useMemo } from 'react';
import { africaIncludes, CLIMATE_PRESETS, CLIMATE_PRESET_PARAMETERS, climatePresetView, type Period, serialiseHash, type Series, TEMPERATURE_ANOMALY, type ViewState } from '@/core';
import { type LoadedRelease, useReleaseState } from '@/data';
import { useLang } from '@/i18n';
import { chooseSeries, ClimateMethod, ClimatePresetNotes, IndicatorView, moduleSeries } from '@/ui';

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
      <ClimatePresets release={release} view={view} />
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

function ClimatePresets({ release, view }: { release: LoadedRelease; view: ViewState }) {
  const { t } = useLang();
  return (
    <details className="indicator__note">
      <summary>{t('climate.presets.heading')}</summary>
      {CLIMATE_PRESETS.map((id) => {
        const preset = CLIMATE_PRESET_PARAMETERS[id];
        const geography = preset?.africa && !africaIncludes(release.geoById.get(view.geography ?? '')) ? null : view.geography;
        const target = preset && release.seriesById.has(preset.left) && release.seriesById.has(preset.right)
          ? climatePresetView(view, id, geography)
          : null;
        const title = t(`climate.presets.${id}.title`);
        return (
          <details key={id} data-testid={`climate-preset-${id}`}>
            <summary>{title}</summary>
            <ClimatePresetNotes preset={id} />
            {target
              ? <a href={serialiseHash(target)}>{t('climate.presets.open', { title })}</a>
              : <p>{t(preset ? 'climate.presets.unavailable' : 'climate.presets.quarantined')}</p>}
          </details>
        );
      })}
    </details>
  );
}

function ClimateDetails({ series }: { series: Series }) {
  const { t } = useLang();
  const waterStress = series.domain === 'SDGB' && series.item.code === '24027-_T';
  const waterEfficiency = series.domain === 'SDGB' && series.item.code.startsWith('24028-');
  const irrigation = series.domain === 'RL' && series.item.code === '6690';

  return (
    <>
      {series.status === 'experimental' && <p className="indicator__note" data-testid="climate-experimental">{t('climate.experimental')}</p>}
      <ClimateMethod series={series} />
      {series.emissions_scope && <p className="indicator__note">{t('climate.overlappingScopes')}</p>}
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
  const yieldId = links.find(({ label }) => label === 'climate.openYield')?.indicator;
  const comparison = yieldId && release.seriesById.has(TEMPERATURE_ANOMALY)
    ? climatePresetView({ ...view, period: period.period_id }, 'yield-temperature', view.geography, yieldId)
    : null;
  if (!links.length) return null;
  return (
    <ul className="indicator__note" data-testid="climate-crop-links">
      {links.map(({ indicator, label }) => (
        <li key={indicator}><a href={serialiseHash({ ...target, indicator })}>{t(label)}</a></li>
      ))}
      {comparison && <li><a href={serialiseHash(comparison)}>{t('climate.presets.trends')}</a></li>}
    </ul>
  );
}
