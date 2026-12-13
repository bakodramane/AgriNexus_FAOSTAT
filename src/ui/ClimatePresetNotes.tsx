import type { ClimatePresetId } from '@/core';
import { useLang } from '@/i18n';

export function ClimatePresetNotes({ preset }: { preset: ClimatePresetId }) {
  const { t } = useLang();
  return (
    <dl>
      <dt>{t('climate.presets.can')}</dt>
      <dd>{t(`climate.presets.${preset}.can`)}</dd>
      <dt>{t('climate.presets.cannot')}</dt>
      <dd>{t(`climate.presets.${preset}.cannot`)}</dd>
    </dl>
  );
}
