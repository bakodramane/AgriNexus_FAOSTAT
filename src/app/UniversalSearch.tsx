// Universal search combobox in the persistent shell (M5-06; P-SH-09, R-UX-01).
// Built strictly from the loaded release catalogues (zero external requests): covers countries/areas
// (EN/FR, ISO3, M49), indicators (EN/FR, series ID), commodities (EN/FR, item code), and live
// FAOSTAT catalogue domains. Accent-insensitive, keyboard-operable WAI-ARIA 1.2 combobox.
import { type KeyboardEvent, useId, useMemo, useRef, useState } from 'react';
import {
  buildSearchIndex,
  DEFAULT_CATALOGUE_STATE,
  searchCatalogue,
  type SearchEntry,
  type ViewState,
} from '@/core';
import { type LoadedRelease, tradeItems, useCatalogueExtras, useDataClient } from '@/data';
import { useLang } from '@/i18n';

interface UniversalSearchProps {
  release: LoadedRelease | null;
  update: (patch: Partial<ViewState>, history?: 'push' | 'replace') => void;
}

export function UniversalSearch({ release, update }: UniversalSearchProps) {
  const { t, lang } = useLang();
  const client = useDataClient();
  const inputId = useId();
  const listboxId = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [engaged, setEngaged] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const extras = useCatalogueExtras(engaged);

  const engage = () => {
    if (!engaged) setEngaged(true);
    if (release && !release.catalogueExtrasLoaded && extras.status === 'idle') {
      void client.ensureCatalogueExtras();
    }
  };

  // Defer building the 800+ entry search index until first focus/input so cold map loads pay zero search CPU (R-PERF).
  const index = useMemo(() => {
    if (!engaged || !release) return null;
    return buildSearchIndex({
      geographies: release.geographies,
      series: release.series,
      domains: release.domains,
      tradeItemCodes: new Set(tradeItems(release).keys()),
    });
  }, [engaged, release]);

  const results = useMemo(() => {
    if (!index || !query.trim()) return [];
    return searchCatalogue(index, query, lang, 12);
  }, [index, query, lang]);

  const hasQuery = query.trim().length > 0;
  const expanded = open && hasQuery;
  const activeOption = expanded && activeIndex >= 0 && activeIndex < results.length ? results[activeIndex] : undefined;
  const activeOptionId = activeOption ? `${listboxId}-opt-${activeIndex}` : undefined;

  const selectEntry = (entry: SearchEntry) => {
    const tgt = entry.target;
    if (tgt.module === 'profile') {
      update(
        {
          module: 'profile',
          geography: tgt.geography ?? null,
          catalogue: null,
          catalogueSeries: null,
          story: null,
          storyReduction: null,
          scatter: null,
        },
        'push',
      );
    } else if (tgt.module === 'catalogue' && tgt.catalogueSeries) {
      update(
        {
          module: 'catalogue',
          catalogueSeries: tgt.catalogueSeries,
          catalogue: null,
          story: null,
          storyReduction: null,
          scatter: null,
        },
        'push',
      );
    } else if (tgt.module === 'catalogue' && tgt.catalogueDomain) {
      update(
        {
          module: 'catalogue',
          catalogueSeries: null,
          catalogue: { ...DEFAULT_CATALOGUE_STATE, tab: 'domains', domain: tgt.catalogueDomain },
          story: null,
          storyReduction: null,
          scatter: null,
        },
        'push',
      );
    } else {
      update(
        {
          module: tgt.module,
          indicator: tgt.indicator ?? null,
          commodity: tgt.commodity ?? null,
          catalogue: null,
          catalogueSeries: null,
          story: null,
          storyReduction: null,
          scatter: null,
        },
        'push',
      );
    }
    setQuery('');
    setOpen(false);
    setActiveIndex(-1);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      if (!hasQuery || results.length === 0) return;
      e.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (prev + 1 >= results.length ? 0 : prev + 1));
    } else if (e.key === 'ArrowUp') {
      if (!hasQuery || results.length === 0) return;
      e.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === 'Enter') {
      if (!expanded || results.length === 0) return;
      e.preventDefault();
      const chosen = activeOption ?? results[0];
      if (chosen) selectEntry(chosen);
    } else if (e.key === 'Escape') {
      if (expanded) {
        e.preventDefault();
        setOpen(false);
        setActiveIndex(-1);
      } else if (query) {
        e.preventDefault();
        setQuery('');
      }
    }
  };

  const liveAnnouncement = !expanded
    ? ''
    : activeOption
      ? t('search.activeAnnouncement', {
          label: activeOption.label[lang],
          kind: t(`search.kinds.${activeOption.kind}`),
          code: activeOption.code,
        })
      : results.length > 0
        ? t('search.resultsAnnouncement', { count: results.length })
        : t('search.noResults');

  return (
    <div
      className="shell__search"
      ref={containerRef}
      data-testid="universal-search"
      data-build-ms={index ? String(index.buildMs) : undefined}
      onBlur={(e) => {
        if (!containerRef.current?.contains(e.relatedTarget as Node | null)) {
          setOpen(false);
          setActiveIndex(-1);
        }
      }}
    >
      <label className="visually-hidden" htmlFor={inputId}>
        {t('search.label')}
      </label>
      <div className="shell__search-row">
        <input
          id={inputId}
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={listboxId}
          aria-activedescendant={activeOptionId}
          placeholder={t('search.placeholder')}
          disabled={!release}
          value={query}
          data-testid="universal-search-input"
          onFocus={() => {
            engage();
            if (hasQuery) setOpen(true);
          }}
          onChange={(e) => {
            engage();
            setQuery(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={onKeyDown}
        />
        {query && (
          <button
            type="button"
            className="shell__search-clear"
            aria-label={t('search.clear')}
            onClick={() => {
              setQuery('');
              setOpen(false);
              setActiveIndex(-1);
            }}
          >
            ×
          </button>
        )}
      </div>

      <span className="visually-hidden" aria-live="polite" aria-atomic="true" data-testid="universal-search-status">
        {liveAnnouncement}
      </span>

      {engaged && extras.status === 'failed' && (
        <p className="shell__search-note" role="alert" data-testid="universal-search-domains-error">
          {t('search.domainsUnavailable')}
        </p>
      )}

      {expanded && (
        <ul id={listboxId} role="listbox" aria-label={t('search.label')} className="shell__search-list" data-testid="universal-search-results">
          {results.length === 0 ? (
            <li className="shell__search-empty" role="option" aria-selected="false" aria-disabled="true">
              {t('search.noResults')}
            </li>
          ) : (
            results.map((item, i) => {
              const selected = i === activeIndex;
              return (
                <li
                  key={item.id}
                  id={`${listboxId}-opt-${i}`}
                  role="option"
                  aria-selected={selected}
                  className={`shell__search-option${selected ? ' shell__search-option--active' : ''}`}
                  data-kind={item.kind}
                  data-entry-id={item.id}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectEntry(item);
                  }}
                >
                  <span className="shell__search-kind">{t(`search.kinds.${item.kind}`)}</span>
                  <span className="shell__search-label">{item.label[lang]}</span>
                  <span className="shell__search-code">{item.code}</span>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
