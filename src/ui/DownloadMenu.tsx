// One Download menu (UX-05): the CSV, SVG, and PNG files of a map in a single disclosure (the UX-02
// Menu), each item a button with its own test id. The files are unchanged; only where the buttons live
// moves. An item may be asynchronous (the image export loads its code when asked): while one runs the
// others wait, the menu says so, and a failure is reported beside the menu trigger. The menu stays open
// after a file, so that the SVG and then the PNG can be taken without opening it again; Escape closes it.
import { useState } from 'react';
import { useLang } from '@/i18n';
import { Menu } from './Menu';
import './ui.css';

export interface DownloadItem {
  id: string;
  testId: string;
  label: string;
  disabled?: boolean;
  onClick: () => void | Promise<void>;
}

export interface DownloadMenuProps {
  /** What the menu offers, as its trigger says: "Download map data". */
  label: string;
  items: readonly DownloadItem[];
  testId: string;
}

export function DownloadMenu({ label, items, testId }: DownloadMenuProps) {
  const { t } = useLang();
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const run = async (item: DownloadItem) => {
    setBusy(item.id);
    setFailed(false);
    try {
      await item.onClick();
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="download-menu" data-testid={testId}>
      <Menu label={label} variant="secondary" triggerTestId={`${testId}-toggle`} panelTestId={`${testId}-panel`} closeOnOutside>
        <ul className="download-menu__items">
          {items.map((item) => (
            <li key={item.id}>
              <button type="button" disabled={item.disabled || busy !== null} data-testid={item.testId} onClick={() => void run(item)}>
                {busy === item.id ? t('exportImage.working') : item.label}
              </button>
            </li>
          ))}
        </ul>
      </Menu>
      {failed && (
        <p role="status" className="download-menu__error" data-testid={`${testId}-error`}>
          {t('exportImage.failed')}
        </p>
      )}
    </div>
  );
}
