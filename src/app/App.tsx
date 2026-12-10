// Application shell placeholder for M1-01. Routing, URL state, and i18n arrive in M1-04/M1-05;
// until then the page states plainly that no data is loaded (R-GOAL-03: no pretend features).

const FAOSTAT_URL = 'https://www.fao.org/faostat/en/';

export function App() {
  return (
    <div className="shell">
      <header className="shell__header">
        <h1>AgriNexus</h1>
        <p className="shell__subtitle">
          Exploring the Power of FAOSTAT Data
          <span lang="fr"> · Explorer le potentiel des données FAOSTAT</span>
        </p>
      </header>

      <main className="shell__main" id="main">
        <p role="status">
          Under construction: no data release is loaded yet.
          <span lang="fr"> En construction : aucune publication de données n’est encore chargée.</span>
        </p>
        <p>
          For official statistics, visit{' '}
          <a href={FAOSTAT_URL} rel="noopener noreferrer">
            FAOSTAT
          </a>
          .
        </p>
      </main>

      <footer className="shell__footer">
        <p data-testid="disclaimer-en">
          AgriNexus is an independent open-source project by Dramane Bako. It is not an official product of the Food
          and Agriculture Organization of the United Nations (FAO) or the United Nations, and is not endorsed by them.
        </p>
        <p lang="fr" data-testid="disclaimer-fr">
          AgriNexus est un projet indépendant et open source de Dramane Bako. Ce n’est pas un produit officiel de
          l’Organisation des Nations Unies pour l’alimentation et l’agriculture (FAO) ni des Nations Unies, et il
          n’est pas approuvé par elles.
        </p>
      </footer>
    </div>
  );
}
