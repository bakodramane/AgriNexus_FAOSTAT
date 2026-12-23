// Table tools (UX-08): a filter-by-name field, a polite count of the rows shown, and "Show all N rows" /
// "Show first 25". They only hide rows. They never sort, renumber, or recompute anything: a rank, a share, or
// a total in a row comes from the full table before the tools see it, so a filtered row keeps its rank. A
// download is built from the full table by its own code and never reads this state.
import { type ReactNode, useId, useMemo, useState } from 'react';
import { normaliseSearchText } from '@/core';
import { formatNumber, useLang } from '@/i18n';
import { Button } from './Button';
import { StateMessage } from './StateMessage';
import './ui.css';

/** Rows shown before "Show all". */
export const TABLE_ROW_LIMIT = 25;

export interface TableWindow<T> {
  query: string;
  setQuery: (q: string) => void;
  showAll: boolean;
  setShowAll: (v: boolean) => void;
  /** Rows whose name matches the filter, in the table's own order (the whole table, not only the first rows). */
  matched: readonly T[];
  /** The rows to draw: the matches, cut to the limit unless "Show all" is on. */
  visible: readonly T[];
  total: number;
  limit: number;
}

/**
 * The filter and the row limit over `rows`, which the caller has ordered. `nameOf` gives the text the filter
 * reads (an area or partner name). Matching ignores case, accents, apostrophe and hyphen variants, as the
 * site search does (`normaliseSearchText`). `limit` of Infinity shows every match.
 */
export function useTableWindow<T>(rows: readonly T[], nameOf: (row: T) => string, limit: number = TABLE_ROW_LIMIT): TableWindow<T> {
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const q = normaliseSearchText(query);
  const matched = useMemo(() => (q === '' ? rows : rows.filter((r) => normaliseSearchText(nameOf(r)).includes(q))), [rows, q, nameOf]);
  const visible = useMemo(() => (showAll ? matched : matched.slice(0, limit)), [matched, showAll, limit]);
  return { query, setQuery, showAll, setShowAll, matched, visible, total: rows.length, limit };
}

export interface TableToolsProps<T> {
  win: TableWindow<T>;
  /** Id of the table's scroll region, for aria-controls on the button. */
  controls?: string;
  /** The line saying a download is the whole table, shown when the table is cut or filtered. */
  exportNote?: boolean;
  children?: ReactNode;
}

export function TableTools<T>({ win, controls, exportNote = true }: TableToolsProps<T>) {
  const { t, lang } = useLang();
  const id = useId();
  const n = (v: number) => formatNumber(v, lang, { digits: 0 });
  const filtered = win.query.trim() !== '';
  const limited = win.matched.length > win.limit;
  const count = win.visible.length === 1 ? t('tableTools.showingOne', { total: n(win.total) }) : t('tableTools.showing', { shown: n(win.visible.length), total: n(win.total) });
  return (
    <div className="table-tools" data-testid="table-tools">
      <div className="table-tools__row">
        <label htmlFor={`${id}-filter`}>{t('tableTools.filterLabel')}</label>
        <input id={`${id}-filter`} type="search" value={win.query} onChange={(e) => win.setQuery(e.target.value)} autoComplete="off" data-testid="table-filter" />
        {limited && (
          <Button aria-expanded={win.showAll} aria-controls={controls} onClick={() => win.setShowAll(!win.showAll)} data-testid="table-show-all">
            {win.showAll ? t('tableTools.showFirst', { limit: n(win.limit) }) : t('tableTools.showAll', { rows: n(win.matched.length) })}
          </Button>
        )}
      </div>
      <p className="table-tools__count" role="status" aria-live="polite" data-testid="table-count">
        {count}
      </p>
      {exportNote && (filtered || limited) && (
        <p className="table-tools__note" data-testid="table-export-note">
          {t('tableTools.exportNote', { rows: n(win.total) })}
        </p>
      )}
    </div>
  );
}

/** What replaces a table when the filter matches no row. */
export function TableEmpty({ query }: { query: string }) {
  const { t } = useLang();
  return (
    <StateMessage kind="empty" data-testid="table-empty">
      {t('tableTools.empty', { query: query.trim() })}
    </StateMessage>
  );
}

/**
 * The inline proportional bar of a ranking table (`barShares` in core decides whether a table has bars and how
 * wide each is). Decoration only: hidden from assistive technology, neutral in colour (D-147: no accent, no map
 * colour), a border so it prints and, under forced colours, takes the text colour.
 */
export function TableBar({ share }: { share: number }) {
  return <span className="table-bar" aria-hidden="true" style={{ width: `${Math.round(share * 1000) / 10}%` }} />;
}
