// Production allowlist check (R-REL-05, R-DATA-04). Run after `npm run build` and after a data release
// has been copied into dist/data/. Exit 0: publishable. Exit 1: violations listed. Exit 2: no dist.
//
//   node scripts/check-dist.mjs [distDir] [--allowlist path] [--register path]
//
// Refuses: files no allowlist pattern matches; any path segment naming a fixture or synthetic artefact;
// fixture paths or the synthetic-data marker inside text files; JSON documents marked synthetic; release
// manifests that are synthetic, cite a licence not cleared in docs/LICENCE_REGISTER.md (or cleared for
// tests only), or whose files do not match their recorded SHA-256 and size; a current.json that points
// anywhere else. Hiding data in the UI does not make it publishable.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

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
  const files = walk(dist).map((p) => relative(dist, p).split(sep).join('/'));
  const json = new Map();

  for (const rel of files) {
    if (!patterns.some((re) => re.test(rel))) problems.push(`not in the allowlist: ${rel}`);
    const segments = rel.toLowerCase().split('/');
    for (const word of allowlist.forbidden_segments) {
      if (segments.some((s) => s.includes(word))) problems.push(`fixture or synthetic path: ${rel}`);
    }
    if (!TEXT.test(rel)) continue;
    const text = readFileSync(join(dist, rel), 'utf8');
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

  const manifests = files.filter((f) => /^data\/[^/]+\/manifest\.json$/.test(f));
  for (const path of manifests) {
    const m = json.get(path);
    if (!m) continue;
    const dir = path.slice(0, -'manifest.json'.length);
    const id = dir.slice('data/'.length, -1);
    if (m.release_id !== id) problems.push(`${path}: release_id ${m.release_id} does not match its directory`);
    if (m.synthetic !== false) problems.push(`${path}: release is not marked synthetic: false`);
    if (String(m.release_id).startsWith('fixture')) problems.push(`${path}: fixture release id`);
    for (const lic of m.licences ?? []) {
      const row = register.get(lic.licence_id);
      if (!row || row.status !== 'cleared' || row.testsOnly) {
        problems.push(`${path}: licence ${lic.licence_id} is not cleared for publication in the register`);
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
