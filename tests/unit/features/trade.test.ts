// Trade & Markets model (M3-06; P-TR-01, P-TR-08): the flow and measure of each trade series, and the
// sibling a choice selects. Synthetic series records only.
import { describe, expect, it } from 'vitest';
import type { Series } from '@/core';
import { DEFAULT_SERIES, derivedMethod } from '@/ui';
import { combines, inDollars, sibling, switchTo, tradeKey } from '@/features/trade/model';

const tcl = (item: string, element: string, unit: string): Series =>
  ({
    series_id: `faostat.tcl.${item}.${element}`,
    provenance_class: 'faostat',
    domain: 'TCL',
    item: { code: item, label: { en: item, fr: item } },
    element: { code: element, label: { en: element, fr: element } },
    unit: { code: unit },
  }) as unknown as Series;
const derived = (id: string, method: string, item: string, unit: string): Series =>
  ({
    series_id: id,
    provenance_class: 'derived',
    derived_method_id: method,
    domain: 'TCL',
    item: { code: item, label: { en: item, fr: item } },
    element: null,
    unit: { code: unit },
  }) as unknown as Series;

const WHEAT = [
  tcl('15', '5610', 't'),
  tcl('15', '5622', '1000 USD'),
  tcl('15', '5910', 't'),
  tcl('15', '5922', '1000 USD'),
  derived('derived.trade_balance.tcl.15.value', 'trade_balance', '15', '1000 USD'),
  derived('derived.trade_balance.tcl.15.quantity', 'trade_balance', '15', 't'),
  derived('derived.unit_value.tcl.15.import', 'unit_value', '15', 'USD/t'),
  derived('derived.unit_value.tcl.15.export', 'unit_value', '15', 'USD/t'),
];
const RICE_IMPORTS = tcl('27', '5610', 't');
const OPTIONS = [...WHEAT, RICE_IMPORTS];
const id = (s: Series | null) => s?.series_id ?? null;

describe('trade series keys', () => {
  it('reads TCL elements from the reporter’s perspective', () => {
    expect(tradeKey(WHEAT[0] as Series)).toEqual({ item: '15', flow: 'import', measure: 'quantity' });
    expect(tradeKey(WHEAT[1] as Series)).toEqual({ item: '15', flow: 'import', measure: 'value' });
    expect(tradeKey(WHEAT[2] as Series)).toEqual({ item: '15', flow: 'export', measure: 'quantity' });
    expect(tradeKey(WHEAT[3] as Series)).toEqual({ item: '15', flow: 'export', measure: 'value' });
  });

  it('reads the derived balance and unit value', () => {
    expect(tradeKey(WHEAT[4] as Series)).toEqual({ item: '15', flow: 'balance', measure: 'value' });
    expect(tradeKey(WHEAT[5] as Series)).toEqual({ item: '15', flow: 'balance', measure: 'quantity' });
    expect(tradeKey(WHEAT[6] as Series)).toEqual({ item: '15', flow: 'import', measure: 'unit_value' });
    expect(tradeKey(WHEAT[7] as Series)).toEqual({ item: '15', flow: 'export', measure: 'unit_value' });
  });

  it('has no key for other series in the module, so the choices are not shown for them', () => {
    expect(tradeKey({ ...tcl('15', '5610', 't'), domain: 'FS' } as Series)).toBeNull();
    expect(tradeKey(tcl('15', '5510', 't'))).toBeNull();
    expect(tradeKey(derived('derived.share_of_world.qcl.15.5510', 'share_of_world', '15', '%'))).toBeNull();
  });
});

describe('choosing a flow or a measure', () => {
  const importQty = tradeKey(WHEAT[0] as Series) as NonNullable<ReturnType<typeof tradeKey>>;

  it('selects the same commodity’s series', () => {
    expect(id(switchTo(OPTIONS, importQty, { flow: 'export' }))).toBe('faostat.tcl.15.5910');
    expect(id(switchTo(OPTIONS, importQty, { measure: 'value' }))).toBe('faostat.tcl.15.5622');
    expect(id(switchTo(OPTIONS, importQty, { measure: 'unit_value' }))).toBe('derived.unit_value.tcl.15.import');
    expect(id(switchTo(OPTIONS, importQty, { flow: 'balance' }))).toBe('derived.trade_balance.tcl.15.quantity');
  });

  it('a balance has no unit value: moving to the balance from a unit value shows the value balance', () => {
    const uv = tradeKey(WHEAT[6] as Series) as NonNullable<ReturnType<typeof tradeKey>>;
    expect(combines('balance', 'unit_value')).toBe(false);
    expect(sibling(OPTIONS, '15', 'balance', 'unit_value')).toBeNull();
    expect(id(switchTo(OPTIONS, uv, { flow: 'balance' }))).toBe('derived.trade_balance.tcl.15.value');
  });

  it('offers nothing a release does not have', () => {
    const rice = tradeKey(RICE_IMPORTS) as NonNullable<ReturnType<typeof tradeKey>>;
    expect(switchTo(OPTIONS, rice, { flow: 'export' })).toBeNull();
    expect(switchTo(OPTIONS, rice, { measure: 'unit_value' })).toBeNull();
  });
});

describe('module defaults and labels', () => {
  it('states dollar values as nominal, and names the derived methods', () => {
    expect(inDollars(WHEAT[1] as Series)).toBe(true);
    expect(inDollars(WHEAT[6] as Series)).toBe(true);
    expect(inDollars(WHEAT[0] as Series)).toBe(false);
    expect(derivedMethod(WHEAT[4] as Series)).toBe('trade_balance');
    expect(derivedMethod(WHEAT[6] as Series)).toBe('unit_value');
    expect(DEFAULT_SERIES.trade).toBe('faostat.tcl.15.5610');
  });
});
