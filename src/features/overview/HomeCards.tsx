// Four guided-discovery cards on the home (UX-06): one per theme, each an ordinary link to that theme's
// page with its icon, name, and a line of plain text. No number appears here: the cards say where to go,
// and the values themselves come from the release.
import { type ModuleId, serialiseHash, type ViewState } from '@/core';
import { useLang } from '@/i18n';
import { ModuleIcon } from '@/ui';

const THEMES = ['agriculture', 'food-security', 'trade', 'climate'] as const satisfies readonly ModuleId[];

export default function HomeCards({ view }: { view: ViewState }) {
  const { t } = useLang();
  return (
    <section aria-labelledby="home-cards-heading" className="home__cards" data-testid="home-cards">
      <h2 id="home-cards-heading">{t('overview.home.cardsHeading')}</h2>
      <ul className="home__cards-list">
        {THEMES.map((m) => (
          <li key={m} className="value-card home__card" data-module={m} data-testid={`home-card-${m}`}>
            <h3 className="value-card__module home__card-title">
              <ModuleIcon module={m} />
              {t(`modules.${m}`)}
            </h3>
            <p>{t(`overview.home.cards.${m}.text`)}</p>
            <a
              href={serialiseHash({ ...view, module: m, geography: null, indicator: null, period: null, changeFrom: null, compare: [], preset: null, splitMap: null, scatter: null })}
              data-testid={`home-card-link-${m}`}
            >
              {t(`overview.home.cards.${m}.link`)}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
