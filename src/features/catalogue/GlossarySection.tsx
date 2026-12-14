// Glossary & Methodological Almanac folded into Data Catalogue (M5-06; P-SH-19).
// Reimplemented from Zero Hunger Explorer AlmanacView concepts with live release metadata
// (`catalogue/derived-indicators.json`) and exact EN/FR methodological definitions; zero invented stats.
import type { TFunction } from 'i18next';
import { normaliseSearchText } from '@/core';
import type { LoadedRelease } from '@/data';
import { useLang } from '@/i18n';

interface GlossarySectionProps {
  release: LoadedRelease;
  query: string | null;
}

const FLAG_CODES = ['A', 'E', 'I', 'M', 'O', 'Q', 'F', 'X', 'B', 'L', 'T', 'P', 'N', 'RA'] as const;
const STATUS_CODES = [
  'observed',
  'estimated',
  'imputed',
  'modelled',
  'provisional',
  'censored',
  'suppressed',
  'missing',
  'not_applicable',
] as const;
const PERIOD_KINDS = ['annual', 'multi_year', 'monthly', 'census_round', 'meteorological'] as const;
const CLIMATE_CONCEPTS = ['baseline', 'farm_gate', 'agrifood_systems', 'gwp'] as const;

const tr = (t: TFunction, key: string): string => (t as unknown as (k: string) => string)(key);

export function GlossarySection({ release, query }: GlossarySectionProps) {
  const { t, lang } = useLang();
  const qNorm = query ? normaliseSearchText(query) : '';
  const matches = (code: string, text: string) =>
    !qNorm || normaliseSearchText(`${code} ${text}`).includes(qNorm);

  const flags = FLAG_CODES.map((code) => ({ code, text: tr(t, `catalogue.glossary.flags.${code}`) })).filter((x) =>
    matches(x.code, x.text),
  );
  const statuses = STATUS_CODES.map((code) => ({ code, text: tr(t, `catalogue.glossary.statuses.${code}`) })).filter((x) =>
    matches(x.code, x.text),
  );
  const periods = PERIOD_KINDS.map((code) => ({ code, text: tr(t, `catalogue.glossary.periods.${code}`) })).filter((x) =>
    matches(x.code, x.text),
  );
  const climate = CLIMATE_CONCEPTS.map((code) => ({ code, text: tr(t, `catalogue.glossary.climate.${code}`) })).filter((x) =>
    matches(x.code, x.text),
  );

  // Deduplicate derived methods by method_id + formula so the almanac stays concise.
  const methodsMap = new Map<string, (typeof release.derivedIndicators)[number] & { count: number }>();
  for (const d of release.derivedIndicators) {
    const key = `${d.method_id}:${d.method_version}:${d.formula}`;
    const existing = methodsMap.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      methodsMap.set(key, { ...d, count: 1 });
    }
  }
  const derivedMethods = [...methodsMap.values()].filter((m) =>
    matches(`${m.method_id} ${m.formula}`, `${m.label[lang]} ${m.denominator?.[lang] ?? ''}`),
  );

  return (
    <section className="catalogue" data-testid="catalogue-glossary" aria-labelledby="glossary-heading">
      <div>
        <h2 id="glossary-heading">{t('catalogue.glossary.heading')}</h2>
        <p className="catalogue__meta">{t('catalogue.glossary.intro')}</p>
      </div>

      {flags.length > 0 && (
        <div className="catalogue__glossary-section">
          <h3>{t('catalogue.glossary.flagsHeading')}</h3>
          <dl className="catalogue__dl">
            {flags.map((f) => (
              <div key={f.code} style={{ display: 'contents' }}>
                <dt>
                  <code className="catalogue__code">{f.code}</code>
                </dt>
                <dd>{f.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {statuses.length > 0 && (
        <div className="catalogue__glossary-section">
          <h3>{t('catalogue.glossary.statusesHeading')}</h3>
          <dl className="catalogue__dl">
            {statuses.map((s) => (
              <div key={s.code} style={{ display: 'contents' }}>
                <dt>
                  <code className="catalogue__code">{s.code}</code>
                </dt>
                <dd>{s.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {periods.length > 0 && (
        <div className="catalogue__glossary-section">
          <h3>{t('catalogue.glossary.periodsHeading')}</h3>
          <dl className="catalogue__dl">
            {periods.map((p) => (
              <div key={p.code} style={{ display: 'contents' }}>
                <dt>
                  <code className="catalogue__code">{p.code}</code>
                </dt>
                <dd>{p.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {climate.length > 0 && (
        <div className="catalogue__glossary-section">
          <h3>{t('catalogue.glossary.climateHeading')}</h3>
          <dl className="catalogue__dl">
            {climate.map((c) => (
              <div key={c.code} style={{ display: 'contents' }}>
                <dt>
                  <code className="catalogue__code">{c.code}</code>
                </dt>
                <dd>{c.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <div className="catalogue__glossary-section" data-testid="glossary-derived-methods">
        <h3>{t('catalogue.glossary.derivedHeading')}</h3>
        {derivedMethods.length === 0 ? (
          <p className="catalogue__meta">{t('catalogue.glossary.noDerived')}</p>
        ) : (
          <dl className="catalogue__dl">
            {derivedMethods.map((m) => (
              <div key={`${m.method_id}:${m.formula}`} style={{ display: 'contents' }}>
                <dt>
                  <code className="catalogue__code">{m.method_id}</code> (v{m.method_version})
                </dt>
                <dd>
                  <code className="catalogue__code">{m.formula}</code>
                  {m.denominator && <> · {m.denominator[lang]}</>}
                  {m.assumptions.length > 0 && (
                    <div className="catalogue__meta">{m.assumptions.map((a) => a[lang]).join(' ')}</div>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  );
}
