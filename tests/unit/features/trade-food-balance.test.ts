import { describe, expect, it } from 'vitest';
import type { ReleaseManifest } from '@/core';
import { fbsGroupOf, isRatio, linkFor, pickYear, rolesOf } from '@/features/trade/foodBalance';

type Trade = NonNullable<ReleaseManifest['trade']>;
const entry = (item: string, food_balance?: Trade[number]['food_balance']): Trade[number] => ({
  commodity_id: `faostat_item:${item}`,
  item_code: item,
  index: `index/trade/${item}.json`,
  reporters: 1,
  partitions: 1,
  rows: 1,
  ...(food_balance ? { food_balance } : {}),
});
const rice = {
  group_code: '2807',
  items: ['27', '31'],
  series: { import_dependency: 'derived.import_dependency.fbs.2807', production: 'faostat.fbs.2807.5511', exports: 'faostat.fbs.2807.5911' },
  note: null,
};
const butter = { group_code: null, items: [], series: {}, note: { en: 'Synthetic note.', fr: 'Note synthétique.' } };
const trade: Trade = [entry('27', rice), entry('31', rice), entry('886', butter), entry('15')];

describe('food-balance links (M3-09)', () => {
  it('reads the group from an FBS series or one of its ratios, and from nothing else', () => {
    expect(fbsGroupOf('faostat.fbs.2511.5611')).toBe('2511');
    expect(fbsGroupOf('derived.self_sufficiency.fbs.2807')).toBe('2807');
    // FAOSTAT's cereal import dependency ratio (FS 21035, OV-14) is never taken for an FBS ratio.
    expect(fbsGroupOf('faostat.fs.21035.6121')).toBeNull();
    expect(fbsGroupOf('derived.trade_balance.tcl.15.value')).toBeNull();
  });

  it('finds the traded item’s link, or the group’s when a food-balance series is selected', () => {
    expect(linkFor(trade, '31', 'faostat.tcl.31.5610')).toEqual({ item: '31', link: rice });
    expect(linkFor(trade, null, 'derived.import_dependency.fbs.2807')).toEqual({ item: '27', link: rice });
    expect(linkFor(trade, '886', 'faostat.tcl.886.5610')?.link.group_code).toBeNull();
    expect(linkFor(trade, '15', 'faostat.tcl.15.5610')).toBeNull(); // the release has no link for it
    expect(linkFor(trade, null, 'faostat.fs.21035.6121')).toBeNull();
    expect(linkFor(undefined, '27', 'faostat.tcl.27.5610')).toBeNull();
  });

  it('keeps published FBS ratios available without TM metadata and never invents absent series', () => {
    const available = new Set([
      'faostat.fbs.2511.5511',
      'faostat.fbs.2511.5611',
      'derived.import_dependency.fbs.2511',
    ]);
    const found = linkFor(undefined, '15', 'faostat.tcl.15.5610', (id) => available.has(id));
    expect(found?.link.group_code).toBe('2511');
    expect(found && rolesOf(found.link).map((r) => r.role)).toEqual(['production', 'imports', 'import_dependency']);
    expect(linkFor(undefined, '1882', 'faostat.tcl.1882.5622', (id) => available.has(id))).toBeNull();
    expect(linkFor(undefined, '886', 'faostat.tcl.886.5622', (id) => available.has(id))?.link.group_code).toBeNull();
    // The reviewed reason travels with the link, so a release without TM says the same thing (M6-01).
    expect(linkFor(undefined, '886', 'faostat.tcl.886.5622', (id) => available.has(id))?.link.note?.en).toContain('Butter has no food-balance group');
  });

  it('lists only the roles the release has, quantities before ratios', () => {
    expect(rolesOf(rice).map((r) => r.role)).toEqual(['production', 'exports', 'import_dependency']);
    expect(rolesOf(rice).filter((r) => isRatio(r.role)).map((r) => r.seriesId)).toEqual(['derived.import_dependency.fbs.2807']);
  });

  it('shows the asked year when it has a value, else the latest one', () => {
    expect(pickYear([2022, 2024, 2023], 2023)).toBe(2023);
    expect(pickYear([2022, 2024, 2023], 2025)).toBe(2024);
    expect(pickYear([2022, 2024], null)).toBe(2024);
    expect(pickYear([], 2024)).toBeNull();
  });
});
