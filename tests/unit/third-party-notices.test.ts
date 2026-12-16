// @vitest-environment node
// Third-party notices (M6-03, D-135): every production dependency has a permissive licence and its text
// in dist/THIRD_PARTY_NOTICES.txt, and anything else stops the build.
import { describe, expect, it } from 'vitest';
import { packageOf } from '../../scripts/vite/notices.ts';
import {
  isAllowed,
  noticeProblems,
  productionPackages,
  renderNotices,
} from '../../scripts/third-party-notices.mjs';
import manifest from '../../package.json';

const packages = productionPackages();
const sample = { name: 'sample', version: '1.0.0', licence: 'MIT', text: 'Copyright (c) Sample' };

describe('third-party notices', () => {
  it('covers every direct dependency, and the bundler whose helpers are in the output', () => {
    const names = packages.map((p) => p.name);
    for (const name of [...Object.keys(manifest.dependencies), 'vite', 'rolldown']) expect(names).toContain(name);
  });

  it('finds a permissive licence and a licence text for every package', () => {
    expect(noticeProblems(renderNotices(packages), packages)).toEqual([]);
  });

  it.each(['MIT', 'ISC', 'BSD-3-Clause', 'Apache-2.0', '0BSD', '(MIT OR Apache-2.0)', '(GPL-3.0 OR MIT)'])(
    'allows %s',
    (licence) => expect(isAllowed(licence)).toBe(true),
  );

  it.each(['GPL-3.0', 'LGPL-2.1', 'MPL-2.0', 'CC-BY-NC-4.0', 'MIT AND GPL-3.0', 'UNLICENSED', 'SEE LICENSE IN x', '', null])(
    'refuses %s',
    (licence) => expect(isAllowed(licence)).toBe(false),
  );

  it('reports a copyleft or unknown licence, a missing text, and a missing entry', () => {
    const copyleft = { ...sample, licence: 'GPL-3.0' };
    expect(noticeProblems(renderNotices([copyleft]), [copyleft])).toEqual([
      'sample@1.0.0: licence GPL-3.0 is not on the permissive allowlist',
    ]);
    const unread = { ...sample, text: '' };
    expect(noticeProblems(renderNotices([unread]), [unread])).toEqual(['sample@1.0.0: no licence text found']);
    expect(noticeProblems('', [sample])).toEqual(['sample@1.0.0: missing from THIRD_PARTY_NOTICES.txt']);
  });

  it('names the package a bundled module comes from', () => {
    expect(packageOf('C:\\x\\node_modules\\echarts\\lib\\core.js')).toBe('echarts');
    expect(packageOf('/x/node_modules/a/node_modules/@scope/b/index.js')).toBe('@scope/b');
    expect(packageOf('/x/src/core/index.ts')).toBeNull();
  });
});
