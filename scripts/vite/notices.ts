// Writes dist/THIRD_PARTY_NOTICES.txt at build time (M6-03, D-135) and fails the build if a licence is not
// permissive, a licence text is missing, or the bundle holds a package the notices do not name.
import type { Plugin } from 'vite';
import { NOTICES_FILE, noticeProblems, productionPackages, renderNotices } from '../third-party-notices.mjs';

/** The package a module id belongs to, or null for application code and bundler helpers. */
export function packageOf(id: string): string | null {
  const path = id.replaceAll('\\', '/');
  const at = path.lastIndexOf('/node_modules/');
  if (at < 0) return null;
  const [first = '', second = ''] = path.slice(at + '/node_modules/'.length).split('/');
  return first.startsWith('@') ? `${first}/${second}` : first;
}

export default function thirdPartyNotices(): Plugin {
  return {
    name: 'agrinexus-third-party-notices',
    apply: 'build',
    generateBundle(_options, bundle) {
      const packages = productionPackages();
      const listed = new Set(packages.map((p) => p.name));
      const source = renderNotices(packages);
      const problems = noticeProblems(source, packages);
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        for (const id of chunk.moduleIds) {
          const name = packageOf(id);
          if (name && !listed.has(name)) problems.push(`${name}: bundled, but not a production dependency`);
        }
      }
      if (problems.length) this.error(`third-party notices:\n  - ${[...new Set(problems)].join('\n  - ')}`);
      this.emitFile({ type: 'asset', fileName: NOTICES_FILE, source });
    },
  };
}
