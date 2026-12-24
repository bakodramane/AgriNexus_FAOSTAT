// Production allowlist check (R-REL-05, R-DATA-04). Run after `npm run build` and after a data release
// has been copied into dist/data/. Exit 0: publishable. Exit 1: violations listed. Exit 2: no dist.
//
//   node scripts/check-dist.mjs [distDir] [--allowlist path] [--register path]
//
// Refuses: files no allowlist pattern matches; any path segment naming a fixture, synthetic, or quarantined
// artefact; bilateral trade flows, regional shares, partner CSVs, and TM / L-02 metadata held back for
// local releases only while owner action 12 is open; fixture paths or the synthetic-data marker inside
// text files; JSON documents marked synthetic; release manifests that are synthetic, cite a licence not
// cleared in docs/LICENCE_REGISTER.md (or cleared for tests only, quarantined for a later milestone, or
// held local-only), cite quarantined climate/IPC sources, carry an experimental series without its
// experimental status, non-ranking flag, and bilingual experimental labels, or whose files do not match
// their recorded SHA-256 and size; a current.json that points anywhere else; a missing third-party notices
// file, or one that does not cover every production package with a permissive licence and its text (D-135);
// an index.html whose icon link names anything but the one dist/favicon.svg (D-155).
// A source scope (D-142) limits a build to FAOSTAT and Natural Earth: any other source id, a `unicef_jme.` series,
// or text or a path naming the UNICEF feed is refused, except the catalogue entry that lists it as not included.
// Hiding data in the UI does not make it publishable.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { NOTICES_FILE, noticeProblems, productionPackages } from './third-party-notices.mjs';

const TEXT = /\.(html|js|css|json|map|svg|txt)$/;

function parseArgs(argv) {
  const opts = { dist: 'dist', allowlist: 'config/publish-allowlist.json', register: null };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--allowlist') opts.allowlist = argv[++i];
    else if (a === '--register') opts.register = argv[++i];
    else opts.dist = a;
  }
  return opts;
}

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) out.push(...walk(path));
    else out.push(path);
  }
  return out;
}

function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      re += '.*';
      i += 1;
      if (glob[i + 1] === '/') i += 1;
    } else if (c === '*') re += '[^/]*';
    else re += c.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

/** Licence id -> { status, testsOnly } from the register's dataset table (same rule as licences.py). */
export function readRegister(text) {
  const out = new Map();
  for (const line of text.split('\n')) {
    const m = /^\|\s*(L-\d{2})\s*\|/.exec(line);
    if (!m) continue;
    const cells = line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    const status = /`(cleared|pending|restricted)`/.exec(cells[5] ?? '');
    out.set(m[1], { status: status ? status[1] : null, testsOnly: (cells[5] ?? '').includes('tests only') });
  }
  return out;
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

export function checkDist(dist, allowlist, register) {
  const problems = [];
  const patterns = allowlist.files.map(globToRegExp);
  const localOnlyPatterns = (allowlist.local_only_paths ?? []).map(globToRegExp);
  const scope = allowlist.source_scope ?? {};
  const scopeExempt = (scope.excluded_text_exempt_paths ?? []).map(globToRegExp);
  const files = walk(dist).map((p) => relative(dist, p).split(sep).join('/'));
  const json = new Map();

  // The page's tab icon (D-155) is one file at the site root, and the link names a file that is there.
  if (files.includes('index.html')) {
    const html = readFileSync(join(dist, 'index.html'), 'utf8');
    const icons = [...html.matchAll(/<link\b[^>]*\brel=["'](?:shortcut )?icon["'][^>]*>/gi)].map((m) => m[0]);
    if (icons.length > 1) problems.push(`index.html has ${icons.length} icon links, not one`);
    for (const tag of icons) {
      const href = /\bhref=["']([^"']+)["']/i.exec(tag)?.[1] ?? '';
      const name = href.split('/').pop() ?? '';
      if (name !== 'favicon.svg' || !files.includes('favicon.svg')) problems.push(`index.html names an icon that is not dist/favicon.svg: ${href}`);
    }
  }

  for (const rel of files) {
    if (!patterns.some((re) => re.test(rel))) problems.push(`not in the allowlist: ${rel}`);
    if (localOnlyPatterns.some((re) => re.test(rel))) {
      problems.push(`local-only bilateral trade artefact (owner action 12): ${rel}`);
    }
    const segments = rel.toLowerCase().split('/');
    for (const word of allowlist.forbidden_segments) {
      if (segments.some((s) => s.includes(word))) problems.push(`fixture or synthetic path: ${rel}`);
    }
    for (const word of scope.excluded_segments ?? []) {
      if (segments.some((s) => s === word || s.startsWith(`${word}.`) || s.startsWith(`${word}-`) || s.startsWith(`${word}_`))) {
        problems.push(`file of an excluded source (${word}): ${rel}`);
      }
    }
    if (!TEXT.test(rel)) continue;
    const text = readFileSync(join(dist, rel), 'utf8');
    if (!scopeExempt.some((re) => re.test(rel))) {
      for (const marker of scope.excluded_text ?? []) {
        if (text.includes(marker)) problems.push(`excluded source "${marker}" in ${rel}`);
      }
    }
    for (const marker of allowlist.forbidden_text) {
      if (text.includes(marker)) problems.push(`fixture marker "${marker}" in ${rel}`);
    }
    if (rel.endsWith('.json')) {
      try {
        const doc = JSON.parse(text);
        json.set(rel, doc);
        if (doc && typeof doc === 'object' && !Array.isArray(doc) && doc.synthetic === true) {
          problems.push(`synthetic document: ${rel}`);
        }
      } catch {
        problems.push(`unreadable JSON: ${rel}`);
      }
    }
  }

  if (!files.includes(NOTICES_FILE)) problems.push(`${NOTICES_FILE} is missing`);
  else problems.push(...noticeProblems(readFileSync(join(dist, NOTICES_FILE), 'utf8'), productionPackages()));

  const quarantinedLicences = new Set(allowlist.quarantined_licences ?? []);
  const quarantinedSources = new Set((allowlist.quarantined_sources ?? []).map((s) => String(s).toLowerCase()));
  const localOnlyLicences = new Set(allowlist.local_only_licences ?? []);
  const localOnlyDomains = new Set((allowlist.local_only_domains ?? []).map((s) => String(s).toUpperCase()));
  const bilateralTradeHeldLocal = localOnlyLicences.has('L-02') || localOnlyDomains.has('TM');
  const experimentalDomains = new Set((allowlist.experimental_domains ?? []).map((s) => String(s).toUpperCase()));
  const experimentalLicences = new Set(allowlist.experimental_licences ?? []);
  const checkLicence = (where, licenceId) => {
    if (!licenceId || typeof licenceId !== 'string') {
      problems.push(`${where}: licence is missing`);
      return;
    }
    if (quarantinedLicences.has(licenceId)) {
      problems.push(`${where}: licence ${licenceId} is quarantined and may not enter a release`);
      return;
    }
    if (localOnlyLicences.has(licenceId)) {
      problems.push(`${where}: licence ${licenceId} is local-only while owner action 12 is open and may not enter a public release`);
      return;
    }
    const row = register.get(licenceId);
    if (!row || row.status !== 'cleared' || row.testsOnly) {
      problems.push(`${where}: licence ${licenceId} is not cleared for publication in the register`);
    }
  };
  const permittedSources = scope.permitted_source_ids ? new Set(scope.permitted_source_ids.map((x) => String(x).toLowerCase())) : null;
  const excludedPrefixes = (scope.excluded_series_prefixes ?? []).map((x) => String(x).toLowerCase());
  const checkSeriesId = (where, sid) => {
    const norm = String(sid ?? '').toLowerCase();
    if (excludedPrefixes.some((p) => norm.startsWith(p))) problems.push(`${where}: series ${sid} belongs to an excluded source`);
  };
  const checkSource = (where, sourceId, scoped = true) => {
    if (!sourceId) return;
    const norm = String(sourceId).toLowerCase();
    if (scoped && permittedSources && !permittedSources.has(norm.split(/[:.]/)[0])) {
      problems.push(`${where}: source ${sourceId} is outside this edition's source scope (${[...permittedSources].join(', ')})`);
    }
    for (const q of quarantinedSources) {
      if (norm === q || norm.startsWith(`${q}:`) || norm.startsWith(`${q}.`) || norm.includes(`_${q}`) || norm.includes(`${q}_`)) {
        problems.push(`${where}: source ${sourceId} is quarantined and may not enter a release`);
      }
    }
  };
  const checkDomain = (where, domain, ref) => {
    const dom = domain ? String(domain).toUpperCase() : '';
    if (dom && localOnlyDomains.has(dom)) {
      problems.push(`${where}: domain ${dom} is local-only while owner action 12 is open and may not enter a public release`);
      return;
    }
    if (!ref) return;
    const norm = String(ref).toUpperCase();
    for (const d of localOnlyDomains) {
      if (new RegExp(`(^|:|\\.)${d}(:|\\.|$)`).test(norm)) {
        problems.push(`${where}: domain ${d} (${ref}) is local-only while owner action 12 is open and may not enter a public release`);
      }
    }
  };
  const checkBilateralManifest = (where, doc) => {
    if (!bilateralTradeHeldLocal || !doc || typeof doc !== 'object') return;
    if (typeof doc.counts?.trade_observations === 'number' && doc.counts.trade_observations > 0) {
      problems.push(`${where}: bilateral trade observations (${doc.counts.trade_observations}) are local-only while owner action 12 is open`);
    }
    if (Array.isArray(doc.trade)) {
      for (const item of doc.trade) {
        if (item?.index || item?.regions || (typeof item?.rows === 'number' && item.rows > 0)) {
          problems.push(`${where}: bilateral trade metadata (trade[].index/regions/rows) is local-only while owner action 12 is open`);
          break;
        }
      }
    }
    for (const f of doc.files ?? []) {
      if (f?.schema === 'trade-shard' || f?.schema === 'trade-index' || f?.schema === 'trade-regions') {
        problems.push(`${where}: bilateral trade file entry (${f.path}) is local-only while owner action 12 is open`);
      }
    }
  };

  const manifests = files.filter((f) => /^data\/[^/]+\/manifest\.json$/.test(f));
  for (const path of manifests) {
    const m = json.get(path);
    if (!m) continue;
    const dir = path.slice(0, -'manifest.json'.length);
    const id = dir.slice('data/'.length, -1);
    if (m.release_id !== id) problems.push(`${path}: release_id ${m.release_id} does not match its directory`);
    if (m.synthetic !== false) problems.push(`${path}: release is not marked synthetic: false`);
    if (String(m.release_id).startsWith('fixture')) problems.push(`${path}: fixture release id`);
    for (const lic of m.licences ?? []) checkLicence(path, lic.licence_id);
    for (const src of m.sources ?? []) {
      checkSource(path, src.source_id);
      checkDomain(path, src.domain, src.source_release_id);
      if (src.licence_id) checkLicence(`${path} (${src.source_release_id ?? src.source_id})`, src.licence_id);
    }
    checkBilateralManifest(path, m);
    const entryPath = `${dir}entry.json`;
    const entryDoc = json.get(entryPath);
    if (entryDoc && typeof entryDoc === 'object') {
      for (const lic of entryDoc.licences ?? []) checkLicence(entryPath, lic.licence_id);
      for (const src of entryDoc.sources ?? []) {
        checkSource(entryPath, src.source_id);
        checkDomain(entryPath, src.domain, src.source_release_id);
        if (src.licence_id) checkLicence(`${entryPath} (${src.source_release_id ?? src.source_id})`, src.licence_id);
      }
      checkBilateralManifest(entryPath, entryDoc);
    }
    const sourcesDoc = json.get(`${dir}catalogue/source-releases.json`);
    if (Array.isArray(sourcesDoc)) {
      for (const src of sourcesDoc) {
        checkSource(`${dir}catalogue/source-releases.json`, src.source_id);
        checkDomain(`${dir}catalogue/source-releases.json`, src.domain, src.source_release_id);
        if (src.licence_id) checkLicence(`${dir}catalogue/source-releases.json (${src.source_release_id ?? src.source_id})`, src.licence_id);
      }
    }
    const seriesDoc = json.get(`${dir}catalogue/series.json`);
    const seriesList = Array.isArray(seriesDoc) ? seriesDoc : Array.isArray(seriesDoc?.series) ? seriesDoc.series : [];
    for (const s of seriesList) {
      const sid = String(s.series_id ?? 'unknown');
      const where = `${dir}catalogue/series.json (${sid})`;
      checkLicence(where, s.licence_id);
      // A derived series has no publisher of its own (source_id null); it is checked through its id and inputs.
      if (s.source_id !== null && s.source_id !== undefined) checkSource(where, s.source_id);
      else if (permittedSources && s.provenance_class !== 'derived') problems.push(`${where}: series has no source id`);
      checkSeriesId(where, sid);
      checkSource(where, sid, false);
      checkDomain(where, s.domain, sid);
      if (s.status !== 'stable' && s.status !== 'experimental') {
        problems.push(`${where}: series status must be "stable" or "experimental"`);
      }
      const domain = String(s.domain ?? '').toUpperCase();
      const themes = Array.isArray(s.themes) ? s.themes.map((t) => String(t?.id ?? t)) : [];
      const climateOnly = themes.length > 0 && themes.every((t) => t.startsWith('climate.'));
      const mustBeExperimental =
        experimentalDomains.has(domain) ||
        experimentalLicences.has(s.licence_id) ||
        themes.includes('climate.land_cover') ||
        sid.startsWith('faostat.lc.');
      if (mustBeExperimental && s.status !== 'experimental') {
        problems.push(`${where}: experimental series is missing status "experimental"`);
      }
      if (mustBeExperimental || (climateOnly && s.status === 'experimental')) {
        const en = String(s.label?.en ?? '');
        const fr = String(s.label?.fr ?? '');
        if (!/experimental/i.test(en) || !/exp[ée]rimental/i.test(fr)) {
          problems.push(`${where}: experimental series is missing its bilingual experimental label`);
        }
        if (s.rank_eligible !== false) {
          problems.push(`${where}: experimental series must have rank_eligible: false`);
        }
      }
    }
    const domainsDoc = json.get(`${dir}catalogue/domains.json`);
    if (bilateralTradeHeldLocal && domainsDoc && Array.isArray(domainsDoc.domains)) {
      for (const dom of domainsDoc.domains) {
        const code = String(dom?.code ?? '').toUpperCase();
        if (localOnlyDomains.has(code) && dom?.availability === 'in_agrinexus') {
          problems.push(
            `${dir}catalogue/domains.json (${code}): domain ${code} cannot be listed as in_agrinexus while owner action 12 is open`,
          );
        }
      }
    }
    const listed = new Map((m.files ?? []).map((f) => [f.path, f]));
    for (const rel of files.filter((f) => f.startsWith(dir) && f !== path)) {
      const entry = listed.get(rel.slice(dir.length));
      if (!entry) {
        problems.push(`${rel}: not listed in ${path}`);
        continue;
      }
      const buf = readFileSync(join(dist, rel));
      if (buf.length !== entry.bytes || sha256(buf) !== entry.sha256) {
        problems.push(`${rel}: hash or size differs from ${path}`);
      }
      listed.delete(rel.slice(dir.length));
    }
    for (const missing of listed.keys()) problems.push(`${dir}${missing}: listed in ${path} but missing`);
  }

  const releaseDirs = new Set(
    files.filter((f) => f.startsWith('data/') && f !== 'data/current.json').map((f) => f.split('/')[1]),
  );
  for (const d of releaseDirs) {
    if (!manifests.includes(`data/${d}/manifest.json`)) problems.push(`data/${d}/: release without a manifest`);
  }
  const pointer = json.get('data/current.json');
  if (pointer) {
    const target = `data/${pointer.manifest}`;
    if (!manifests.includes(target)) problems.push(`data/current.json points at a missing manifest: ${target}`);
    else if (sha256(readFileSync(join(dist, target))) !== pointer.manifest_sha256) {
      problems.push(`data/current.json: manifest hash differs from ${target}`);
    }
    // The release entry (contracts 1.9.0, ADR 0006): the manifest lists it, and the pointer pins it.
    if (pointer.entry !== undefined || pointer.entry_sha256 !== undefined) {
      const entry = `data/${pointer.entry}`;
      if (!files.includes(entry)) problems.push(`data/current.json points at a missing entry: ${entry}`);
      else if (sha256(readFileSync(join(dist, entry))) !== pointer.entry_sha256) {
        problems.push(`data/current.json: entry hash differs from ${entry}`);
      }
    }
  } else if (manifests.length) {
    problems.push('data/current.json is missing');
  }
  return [...new Set(problems)];
}

// Run as a script (not imported by the tests). pathToFileURL gives file:///C:/... on Windows too, where a
// hand-built file://C:... never matched and the check silently did nothing.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const opts = parseArgs(process.argv.slice(2));
  if (!existsSync(join(opts.dist, 'index.html'))) {
    console.error(`check:dist: ${opts.dist}/index.html not found. Run \`npm run build\` first.`);
    process.exit(2);
  }
  const allowlist = JSON.parse(readFileSync(opts.allowlist, 'utf8'));
  const register = readRegister(readFileSync(opts.register ?? allowlist.licence_register, 'utf8'));
  const problems = checkDist(opts.dist, allowlist, register);
  if (problems.length) {
    console.error(`check:dist: ${problems.length} problem(s); dist/ is not publishable:`);
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  console.log(`check:dist: ${walk(opts.dist).length} files, all on the production allowlist.`);
}
