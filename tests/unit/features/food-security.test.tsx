// Acute food insecurity (P-FS-12, R-STAT-01): IPC and Cadre Harmonisé phases appear only as their
// analysts publish them, as status and official links, and are never inferred from PoU or FIES (the
// rule of Zero Hunger Explorer 57f67c3 `test_ipc_adapter_never_fabricates_without_token`).
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Series } from '@/core';
import { acuteStatus } from '@/features/food-security/acute';
import { AcuteSection } from '@/features/food-security/AcuteSection';
import { renderWithI18n } from '../render';

const s = (series_id: string, source_id: string | null) => ({ series_id, source_id, label: { en: series_id, fr: series_id } }) as unknown as Series;
const POU = s('faostat.fs.210041.6121', 'faostat');
const FIES = s('faostat.fs.210091.6121', 'faostat');
const JME = s('unicef_jme.nutrition.NT_ANT_WHZ_NE2.PCNT', 'unicef_jme');

describe('acute food insecurity (IPC/CH)', () => {
  it('reports no analysis when the release has no IPC or CH source, whatever else it carries', () => {
    expect(acuteStatus([POU, FIES, JME])).toEqual({ status: 'not_in_release' });
    expect(acuteStatus([])).toEqual({ status: 'not_in_release' });
    expect(acuteStatus([s('derived.x', null)])).toEqual({ status: 'not_in_release' });
  });

  it('reports an analysis only when a registered IPC source is in the release', () => {
    expect(acuteStatus([POU, s('ipc.phase.current', 'ipc')])).toEqual({ status: 'in_release', series: ['ipc.phase.current'] });
  });

  it('shows the status, the five phases, and official links, and names no country', () => {
    renderWithI18n(<AcuteSection series={[POU, FIES]} />);
    const section = screen.getByTestId('acute');
    expect(screen.getByRole('heading', { level: 2, name: 'Acute food insecurity (IPC and Cadre Harmonisé)' })).toBeInTheDocument();
    expect(screen.getByTestId('acute-status')).toHaveTextContent('No phase is shown, and none is ever inferred');
    expect(within(screen.getByTestId('acute-phases')).getAllByRole('listitem')).toHaveLength(5);
    const links = within(screen.getByTestId('acute-links')).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['https://www.ipcinfo.org/', 'https://www.ipcinfo.org/ipc-manual-interactive/']);
    for (const a of links) expect(a.getAttribute('rel')).toBe('noopener noreferrer');
    expect(section).not.toHaveTextContent(/Burkina|Faso|%/);
  });

  it('speaks French', () => {
    renderWithI18n(<AcuteSection series={[POU]} />, 'fr');
    expect(screen.getByRole('heading', { level: 2, name: 'Insécurité alimentaire aiguë (IPC et Cadre Harmonisé)' })).toBeInTheDocument();
    expect(screen.getByTestId('acute-status')).toHaveTextContent('aucune n’est jamais déduite');
  });
});
