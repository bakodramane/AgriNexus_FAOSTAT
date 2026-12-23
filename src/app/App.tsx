// Application shell (R-UX-01, ADR 0003): persistent module navigation, hash routes, language switch,
// a notice for ignored link settings (R-UX-04), and the bilingual disclaimer (R-BRAND-02).
// Modules render plainly as "not built yet" until their milestone lands (R-GOAL-03); built modules
// are loaded lazily and receive the view state and its updater as props (decision D-18).
import { type MouseEvent, Suspense, useEffect, useRef, useState } from 'react';
import { lowBandwidthOn, type ModuleId, MODULES, releasePinStatus, type ResetKey, serialiseHash, switchModule, THEME_PREFERENCES, type UrlIssue, validateAgainstCatalogue } from '@/core';
import { setThemePreference, useThemePreference } from '@/geo/scheme';
import { saveDataRequested } from '@/ui/bandwidth';
import { lazyModule } from '@/ui/lazyModule';
import { Button } from '@/ui/Button';
import { ModuleIcon } from '@/ui/icons';
import { Menu } from '@/ui/Menu';
import { LoadingRegion } from '@/ui/Skeleton';
import { Notice } from '@/ui/Notice';
import { ShareButton } from '@/ui/ShareButton';
import { type IndicatorModule, moduleSeries } from '@/ui/indicator/model';
import { useReleaseState } from '@/data';
import { DEVELOPER_NAME, LANGS, useLang } from '@/i18n';
import { useView } from './context';
import { ModuleBoundary } from './ModuleBoundary';
import { ReleasePanel, ReleaseStatus } from './ReleasePanel';
import { UniversalSearch } from './UniversalSearch';
import { useNavFit } from './useNavFit';
import { Wordmark } from './Wordmark';

const Agriculture = lazyModule(() => import('@/features/agriculture'));
const FoodSecurity = lazyModule(() => import('@/features/food-security'));
const Trade = lazyModule(() => import('@/features/trade'));
const Climate = lazyModule(() => import('@/features/climate'));
const Compare = lazyModule(() => import('@/features/compare'));
const Overview = lazyModule(() => import('@/features/overview'));
const Profile = lazyModule(() => import('@/features/profile'));
const Catalogue = lazyModule(() => import('@/features/catalogue'));
const Build = lazyModule(() => import('@/features/build'));

/** Modules with a view; the others say they are not built yet. */
const BUILT: ReadonlySet<string> = new Set(['overview', 'agriculture', 'food-security', 'trade', 'climate', 'compare', 'profile', 'catalogue', 'build']);

/** Modules that pick indicators by theme; the others keep any indicator (R-UX-03). */
const INDICATOR_MODULES: Partial<Record<ModuleId, IndicatorModule>> = {
  agriculture: 'agriculture',
  'food-security': 'food_security',
  trade: 'trade',
  climate: 'climate',
};

interface SwitchNotice {
  to: ModuleId;
  reset: ResetKey[];
  indicator: string;
}

const FAOSTAT_URL = {
  en: 'https://www.fao.org/faostat/en/',
  fr: 'https://www.fao.org/faostat/fr/',
} as const;

export function App() {
  const { t, lang, setLang, fixedT } = useLang();
  const view = useView((s) => s.view);
  const update = useView((s) => s.update);
  const issues = useView((s) => s.issues);
  const dismissIssues = useView((s) => s.dismissIssues);
  const loadView = useView((s) => s.load);
  const releaseState = useReleaseState();
  const release = releaseState.release;
  const heading = useRef<HTMLHeadingElement>(null);
  const page = `${view.module}/${view.catalogueSeries ?? ''}`;
  const previousPage = useRef(page);
  const [switchNotice, setSwitchNotice] = useState<SwitchNotice | null>(null);
  const saveData = saveDataRequested();
  const lite = lowBandwidthOn(view, saveData);
  const themePreference = useThemePreference();
  // The nine items share one row when they fit; otherwise they sit in a "Menu" disclosure (UX-03, D-149, D-151).
  const navBand = useRef<HTMLElement>(null);
  const navProbe = useRef<HTMLUListElement>(null);
  const wideNav = useNavFit(navBand, navProbe, [lang, view.module]) === 'flat';
  const [navOpen, setNavOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Whether a module shows a series; undefined while the release is unknown or the module has no themes.
  const shows = (seriesId: string, module: ModuleId): boolean | undefined => {
    const m = INDICATOR_MODULES[module];
    if (!release || !m) return undefined;
    return moduleSeries(release.series, m).some((s) => s.series_id === seriesId);
  };

  // The URL language wins over the browser preference.
  useEffect(() => {
    if (view.lang && view.lang !== lang) setLang(view.lang);
  }, [view.lang, lang, setLang]);

  useEffect(() => {
    document.title = `${t(`modules.${view.module}`)} · ${t('app.name')} — ${t('app.subtitle')}`;
  }, [t, lang, view.module]);

  // Once a release is loaded, drop link settings it does not contain and say so (R-UX-04).
  useEffect(() => {
    if (!release) return;
    const { state, issues: unknown } = validateAgainstCatalogue(view, {
      geographies: new Set(release.geoById.keys()),
      periods: new Set(release.periodById.keys()),
      series: new Set(release.seriesById.keys()),
    });
    if (unknown.length > 0) loadView(state, [...issues, ...unknown]);
  }, [release, view, issues, loadView]);

  const onNavigate = (e: MouseEvent<HTMLAnchorElement>, m: ModuleId) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const next = switchModule(view, m, shows);
    const label = view.indicator ? (release?.seriesById.get(view.indicator)?.label[lang] ?? view.indicator) : '';
    setSwitchNotice(next.reset.length > 0 ? { to: m, reset: next.reset, indicator: label } : null);
    setNavOpen(false);
    update(next.state, 'push');
  };

  // The flat row shows the icon on the current page only (the row has no room for nine more icons in
  // French; D-151 measures it with that icon); the Menu has room, so each item has its own.
  const navList = (allIcons: boolean) => (
    <ul>
      {MODULES.map((m) => (
        <li key={m}>
          <a
            href={serialiseHash(switchModule(view, m, shows).state)}
            aria-current={m === view.module ? 'page' : undefined}
            data-module={allIcons || m === view.module ? m : undefined}
            onClick={(e) => onNavigate(e, m)}
          >
            {(allIcons || m === view.module) && <ModuleIcon module={m} />}
            {t(`modules.${m}`)}
          </a>
        </li>
      ))}
    </ul>
  );

  // Move focus to the new page heading after navigation (not on first load).
  useEffect(() => {
    if (previousPage.current !== page) heading.current?.focus();
    previousPage.current = page;
  }, [page]);

  return (
    <div className="shell">
      <a
        className="shell__skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          heading.current?.focus();
        }}
      >
        {t('shell.skipToMain')}
      </a>
      <header className="shell__header">
        <div className="shell__bar">
          <div className="shell__identity">
            <p className="shell__brand">
              <a className="shell__brand-link" href={serialiseHash(switchModule(view, 'overview', shows).state)} onClick={(e) => onNavigate(e, 'overview')}>
                <Wordmark name={t('app.name')} />
              </a>
            </p>
            <p className="shell__subtitle">{t('app.subtitle')}</p>
          </div>
          <UniversalSearch release={release} update={update} />
          {release && <ShareButton view={view} releaseId={release.pointer.release_id} />}
          <Menu
            className="shell__settings"
            variant="secondary"
            label={`${t('shell.settings')} · ${lang.toUpperCase()}`}
            open={settingsOpen}
            onOpenChange={setSettingsOpen}
            panelId="shell-settings-panel"
            triggerTestId="settings-toggle"
            panelTestId="settings-panel"
            closeOnOutside
          >
            <div role="group" aria-labelledby="shell-lang-caption" className="shell__lang">
              <p className="shell__settings-caption" id="shell-lang-caption">
                {t('language.label')}
              </p>
              <div className="shell__settings-row">
                {LANGS.map((l) => (
                  <button
                    key={l}
                    type="button"
                    lang={l}
                    aria-pressed={l === lang}
                    onClick={() => {
                      setLang(l);
                      update({ lang: l }, 'replace');
                    }}
                    data-testid={`lang-${l}`}
                  >
                    {t(`language.names.${l}`)}
                  </button>
                ))}
              </div>
            </div>
            <div role="group" aria-labelledby="shell-theme-caption" className="shell__theme" data-testid="theme-switch">
              <p className="shell__settings-caption" id="shell-theme-caption">
                {t('theme.label')}
              </p>
              <div className="shell__settings-row">
                {THEME_PREFERENCES.map((mode) => (
                  <button key={mode} type="button" aria-pressed={themePreference === mode} onClick={() => setThemePreference(mode)} data-testid={`theme-${mode}`}>
                    {t(`theme.options.${mode}`)}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              className="shell__lite"
              aria-pressed={lite}
              aria-describedby={lite ? 'shell-lite-note' : undefined}
              onClick={() => update({ lite: !lite }, 'replace')}
              data-testid="lite-toggle"
            >
              {t('shell.lite')}
            </button>
          </Menu>
        </div>
      </header>
      <nav aria-label={t('shell.navLabel')} className="shell__nav" ref={navBand}>
        {wideNav ? (
          navList(false)
        ) : (
          <Menu
            className="shell__nav-menu"
            variant="secondary"
            label={t('shell.menu')}
            open={navOpen}
            onOpenChange={setNavOpen}
            panelId="shell-nav-panel"
            triggerTestId="nav-toggle"
            panelTestId="nav-panel"
          >
            {navList(true)}
          </Menu>
        )}
        {/* A hidden copy of the row, to measure how wide it needs to be; its labels are drawn from data-label, so the page holds no second copy of the text. */}
        <div className="shell__nav-probe" aria-hidden="true">
          <ul ref={navProbe}>
            {MODULES.map((m) => (
              <li key={m}>
                <span data-label={t(`modules.${m}`)} className={m === view.module ? 'shell__nav-probe-current' : undefined} />
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <div className="shell__column">
        {lite && (
          <p className="shell__lite-note" id="shell-lite-note" data-testid="lite-note">
            {t(view.lite === null && saveData ? 'shell.liteSaveData' : 'shell.liteOn')}
          </p>
        )}
        {issues.length > 0 && <IgnoredSettings issues={issues} onDismiss={dismissIssues} />}
        {switchNotice && switchNotice.to === view.module && (
          <div className="shell__notice" role="status" data-testid="switch-notice">
            <p>
              {t('shell.switchReset', {
                module: t(`modules.${switchNotice.to}`),
                indicator: switchNotice.indicator,
              })}
            </p>
            <button type="button" onClick={() => setSwitchNotice(null)}>
              {t('link.dismiss')}
            </button>
          </div>
        )}
        {release && <PinNotice pinned={view.release} loaded={release.pointer.release_id} />}

        <main className="shell__main" id="main" data-module={view.module}>
          <h1 ref={heading} tabIndex={-1} className="shell__title">
            <ModuleIcon module={view.module} />
            {t(`modules.${view.module}`)}
          </h1>
          <ReleaseStatus state={releaseState} />
          {view.module !== 'overview' && release?.manifest.synthetic && (
            <p className="release__synthetic" data-testid="synthetic-module-warning">
              <strong>{t('data.synthetic')}</strong>
            </p>
          )}
          <ModuleBoundary key={view.module}>
            {view.module === 'overview' && (
              <>
                {release ? (
                  <Suspense fallback={<div className="shell__reserve" aria-hidden="true" />}>
                    <Overview view={view} update={update} />
                  </Suspense>
                ) : (
                  releaseState.status === 'loading' && <div className="shell__reserve" aria-hidden="true" />
                )}
                <ReleasePanel state={releaseState} />
              </>
            )}
            {view.module === 'agriculture' && (
              <Suspense fallback={<LoadingRegion shape="page" label={t('data.loading')} />}>
                <Agriculture view={view} update={update} />
              </Suspense>
            )}
            {view.module === 'food-security' && (
              <Suspense fallback={<LoadingRegion shape="page" label={t('data.loading')} />}>
                <FoodSecurity view={view} update={update} />
              </Suspense>
            )}
            {view.module === 'trade' && (
              <Suspense fallback={<LoadingRegion shape="page" label={t('data.loading')} />}>
                <Trade view={view} update={update} />
              </Suspense>
            )}
            {view.module === 'climate' && (
              <Suspense fallback={<LoadingRegion shape="page" label={t('data.loading')} />}>
                <Climate view={view} update={update} />
              </Suspense>
            )}
            {view.module === 'compare' && (
              <Suspense fallback={<LoadingRegion shape="page" label={t('data.loading')} />}>
                <Compare view={view} update={update} />
              </Suspense>
            )}
            {view.module === 'profile' && (
              <Suspense fallback={<LoadingRegion shape="page" label={t('data.loading')} />}>
                <Profile view={view} update={update} />
              </Suspense>
            )}
            {view.module === 'catalogue' && (
              <Suspense fallback={<LoadingRegion shape="page" label={t('data.loading')} />}>
                <Catalogue view={view} update={update} />
              </Suspense>
            )}
            {view.module === 'build' && (
              <Suspense fallback={<LoadingRegion shape="page" label={t('data.loading')} />}>
                <Build view={view} update={update} />
              </Suspense>
            )}
          </ModuleBoundary>
          {!BUILT.has(view.module) && <p>{t('shell.notBuilt')}</p>}
          <p>
            {t('shell.officialPrefix')}{' '}
            <a href={FAOSTAT_URL[lang]} rel="noopener noreferrer">
              {t('shell.officialLinkLabel')}
            </a>
            {t('shell.officialSuffix')}
          </p>
        </main>

        <footer className="shell__footer">
          {/* Always bilingual (R-BRAND-02), whatever the interface language. */}
          {LANGS.map((l) => (
            <p key={l} lang={l} data-testid={`disclaimer-${l}`}>
              {fixedT(l)('disclaimer.text', { developer: DEVELOPER_NAME })}
            </p>
          ))}
        </footer>
      </div>
    </div>
  );
}

function IgnoredSettings({ issues, onDismiss }: { issues: UrlIssue[]; onDismiss: () => void }) {
  const { t } = useLang();
  let message: string;
  if (issues.some((i) => i.reason === 'too_long')) message = t('link.tooLong');
  else if (issues.some((i) => i.reason === 'unsupported_version')) message = t('link.unsupportedVersion');
  else
    message = t('link.ignored', {
      keys: [...new Set(issues.map((i) => i.key))].join(', '),
    });
  return (
    <Notice kind="warning" role="alert" data-testid="link-notice" actions={<Button onClick={onDismiss}>{t('link.dismiss')}</Button>}>
      <p>{message}</p>
    </Notice>
  );
}

/**
 * A link pinned to another release (R-REL-03, P-SH-11). Only the current release is published for
 * now, so any other pin is reported as unavailable and the current release is shown.
 */
function PinNotice({ pinned, loaded }: { pinned: string | null; loaded: string }) {
  const { t } = useLang();
  const [dismissed, setDismissed] = useState<string | null>(null);
  const status = releasePinStatus(pinned, loaded, new Set([loaded]));
  if (status === 'unpinned' || status === 'current' || pinned === null || dismissed === pinned) return null;
  return (
    <Notice kind="warning" role="alert" data-testid="pin-notice" actions={<Button onClick={() => setDismissed(pinned)}>{t('link.dismiss')}</Button>}>
      <p>{t('link.pinUnavailable', { pinned, loaded })}</p>
    </Notice>
  );
}
