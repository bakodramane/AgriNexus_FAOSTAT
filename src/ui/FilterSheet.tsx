// Filters in a bottom sheet below 48 rem (UX-10). From 48 rem the children render in place and nothing
// else changes. Below it, a "Filters (n)" button opens a native modal <dialog> (showModal): focus moves to
// the first control, Tab stays inside, the rest of the page is inert, Escape closes it, and focus returns to
// the button. Where showModal is missing (jsdom) the dialog opens with the `open` attribute instead. The
// controls change the view as they are used, exactly as on desktop, so "Done" only closes the sheet.
import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { useLang } from '@/i18n';
import { Button } from './Button';
import { useNarrow } from './useNarrow';
import './ui.css';

const LOCK = 'sheet-open';
const FIRST = 'select, input:not([type="hidden"]), textarea, button:not([data-sheet-close])';

/** Tab and Shift+Tab wrap inside the sheet: the browser would otherwise move on to its own controls. */
function trapTab(e: KeyboardEvent<HTMLDialogElement>) {
  if (e.key !== 'Tab') return;
  const items = Array.from(
    e.currentTarget.querySelectorAll<HTMLElement>(
      'select, input:not([type="hidden"]), textarea, button, [href], [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => !el.hasAttribute('disabled') && el.getClientRects().length > 0);
  const first = items[0];
  const last = items[items.length - 1];
  if (!first || !last) return;
  const here = document.activeElement;
  if (e.shiftKey && (here === first || here === e.currentTarget)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && here === last) {
    e.preventDefault();
    first.focus();
  }
}

export interface FilterSheetProps {
  /** Filter values that differ from the page's defaults; shown on the button. */
  count: number;
  /**
   * Whether the sheet is open, kept by a parent that stays mounted when the filters change (choosing a
   * series rebuilds the view below it, and the sheet must stay open for the next choice). Leave both
   * undefined for a sheet that keeps its own state.
   */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}

/** The control that last had focus in the sheet, so a rebuilt sheet puts focus back on it. */
let lastFocus: string | null = null;

export function FilterSheet(props: FilterSheetProps) {
  const narrow = useNarrow();
  const { open, onOpenChange } = props;
  // From 48 rem the filters are on the page; a sheet left "open" in the parent must not reopen on the way back.
  useEffect(() => {
    if (!narrow && open) onOpenChange?.(false);
  }, [narrow, open, onOpenChange]);
  return narrow ? <Sheet {...props} /> : <>{props.children}</>;
}

function Sheet({ count, children, open: openProp, onOpenChange }: FilterSheetProps) {
  const { t } = useLang();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [inner, setInner] = useState(false);
  const open = openProp ?? inner;
  const setOpen = useCallback(
    (next: boolean) => {
      setInner(next);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );

  const present = useCallback((focus: boolean) => {
    const d = dialog.current;
    if (!d || d.open) return;
    const again = lastFocus ? d.querySelector<HTMLElement>(`[data-testid="${lastFocus}"]`) : null;
    const target = again ?? d.querySelector<HTMLElement>(`.filter-sheet__body ${FIRST}`);
    // A modal dialog focuses its first focusable element (the Close button) unless one carries `autofocus`.
    if (focus) target?.setAttribute('autofocus', '');
    if (typeof d.showModal === 'function') d.showModal();
    else d.setAttribute('open', '');
    document.documentElement.classList.add(LOCK);
    if (focus) {
      target?.removeAttribute('autofocus');
      (target ?? d).focus();
    }
  }, []);
  const show = () => {
    lastFocus = null;
    present(true);
    setOpen(true);
  };
  // A sheet rebuilt while it is meant to be open opens again.
  useEffect(() => {
    if (openProp) present(true);
  }, [openProp, present]);
  const close = useCallback(() => {
    const d = dialog.current;
    if (d?.open) {
      if (typeof d.close === 'function') d.close();
      else d.removeAttribute('open');
    }
    document.documentElement.classList.remove(LOCK);
    setOpen(false);
    trigger.current?.focus();
  }, [setOpen]);

  // Escape fires the dialog's own close event: release the scroll lock and return focus there too.
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    const onClose = () => {
      document.documentElement.classList.remove(LOCK);
      setOpen(false);
      trigger.current?.focus();
    };
    const onFocusIn = (e: FocusEvent) => {
      const id = (e.target as HTMLElement).dataset?.testid;
      if (id) lastFocus = id;
    };
    d.addEventListener('close', onClose);
    d.addEventListener('focusin', onFocusIn);
    return () => {
      // Unmounting closes nothing the parent still wants open: it re-opens a rebuilt sheet itself.
      d.removeEventListener('close', onClose);
      d.removeEventListener('focusin', onFocusIn);
      document.documentElement.classList.remove(LOCK);
    };
  }, [setOpen]);

  return (
    <>
      <Button
        ref={trigger}
        variant="secondary"
        className="filter-sheet__button"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid="filters-button"
        onClick={show}
      >
        {count > 0 ? t('filterSheet.buttonCount', { active: count }) : t('filterSheet.button')}
      </Button>
      <dialog
        ref={dialog}
        className="filter-sheet"
        aria-labelledby={`${id}-h`}
        data-testid="filters-sheet"
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        onKeyDown={trapTab}
      >
        <div className="filter-sheet__head">
          <h2 id={`${id}-h`}>{t('filterSheet.heading')}</h2>
          <Button variant="quiet" data-sheet-close data-testid="filters-close" onClick={close}>
            {t('filterSheet.close')}
          </Button>
        </div>
        <div className="filter-sheet__body">{children}</div>
        <div className="filter-sheet__foot">
          <p>{t('filterSheet.note')}</p>
          <Button variant="primary" data-sheet-close data-testid="filters-done" onClick={close}>
            {t('filterSheet.done')}
          </Button>
        </div>
      </dialog>
    </>
  );
}
