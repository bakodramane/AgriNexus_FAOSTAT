// The Download menu (UX-05): closed to begin with, every file a button with its own test id, a failing
// export reported beside the trigger, and the others held while one runs.
import type { ReactElement } from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DownloadMenu } from '@/ui/DownloadMenu';
import { renderWithI18n } from '../render';

const wrap = (ui: ReactElement) => renderWithI18n(ui);

describe('DownloadMenu', () => {
  it('shows its files only when opened, each by its own test id', () => {
    wrap(
      <DownloadMenu
        testId="dm"
        label="Download map data"
        items={[
          { id: 'a', testId: 'file-a', label: 'A (CSV)', onClick: () => undefined },
          { id: 'b', testId: 'file-b', label: 'B (SVG)', disabled: true, onClick: () => undefined },
        ]}
      />,
    );
    const toggle = screen.getByTestId('dm-toggle');
    expect(toggle).toHaveTextContent('Download map data');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('file-a')).toBeNull();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('file-a')).toBeEnabled();
    expect(screen.getByTestId('file-b')).toBeDisabled();
  });

  it('runs an item, holds the others meanwhile, and reports a failure beside the trigger', async () => {
    let fail: (e: Error) => void = () => undefined;
    const slow = vi.fn(() => new Promise<void>((_, reject) => (fail = reject)));
    const other = vi.fn();
    wrap(
      <DownloadMenu
        testId="dm"
        label="Download map data"
        items={[
          { id: 'slow', testId: 'file-slow', label: 'Slow (PNG)', onClick: slow },
          { id: 'other', testId: 'file-other', label: 'Other (CSV)', onClick: other },
        ]}
      />,
    );
    fireEvent.click(screen.getByTestId('dm-toggle'));
    fireEvent.click(screen.getByTestId('file-slow'));
    await waitFor(() => expect(screen.getByTestId('file-other')).toBeDisabled());
    expect(screen.getByTestId('file-slow')).toHaveTextContent('Exporting…');
    await act(async () => fail(new Error('no')));
    expect(await screen.findByTestId('dm-error')).toHaveTextContent('Image export failed');
    expect(screen.getByTestId('file-other')).toBeEnabled();
    expect(other).not.toHaveBeenCalled();
  });
});
