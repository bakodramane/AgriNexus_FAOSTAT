// Third-party code notices for the built app (M6-03, D-135). The list comes from package-lock.json: every
// package that is not a development dependency, which is a superset of what the bundler ships. The Vite
// plugin (scripts/vite/notices.ts) writes the file and refuses a bundled package that is not listed;
// scripts/check-dist.mjs refuses a dist/ whose file is missing a package or a licence text.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const NOTICES_FILE = 'THIRD_PARTY_NOTICES.txt';

/** Permissive licences only. Anything else, copyleft or unknown, stops the build for a human to read. */
export const ALLOWED_LICENCES = Object.freeze(['0BSD', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', 'MIT']);

/** The bundler writes small runtime helpers of its own into the output, so its licence travels too. */
export const BUNDLER_PACKAGES = Object.freeze(['rolldown', 'vite']);

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const LICENCE_FILE = /^(licen[cs]es?|copying|notice)(\.(md|txt))?$/i;

/** A SPDX expression is allowed if one side of an OR is, and every part of an AND is. */
export function isAllowed(expression) {
  if (typeof expression !== 'string' || !expression.trim()) return false;
  const bare = expression.trim().replace(/^\((.*)\)$/, '$1');
  if (/[()]/.test(bare)) return false;
  return bare.split(/\s+OR\s+/).some((alternative) => alternative.split(/\s+AND\s+/).every((id) => ALLOWED_LICENCES.includes(id)));
}

function licenceFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    if (!LICENCE_FILE.test(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...readdirSync(path).sort().map((child) => join(path, child)));
    else out.push(path);
  }
  return out;
}

/** The package's own licence and notice files, or else the licence section of its README. */
function licenceText(dir) {
  const parts = licenceFiles(dir).map((path) => readFileSync(path, 'utf8').trim());
  if (parts.length === 0 && existsSync(join(dir, 'README.md'))) {
    const section = /^#+\s*licen[cs]e\b[\s\S]*?(?=^#+\s|(?![\s\S]))/im.exec(readFileSync(join(dir, 'README.md'), 'utf8'));
    if (section && /copyright/i.test(section[0])) parts.push(section[0].trim());
  }
  // Vite's licence file goes on to list what Vite itself bundles, none of which reaches our output.
  return parts.join('\n\n').replace(/\r\n/g, '\n').split('\n# Licenses of bundled dependencies')[0].trim();
}

/** Every production package in the lockfile, with its declared licence and licence text, sorted. */
export function productionPackages(root = ROOT) {
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
  return Object.entries(lock.packages)
    .filter(([path, entry]) => path && ((!entry.dev && !entry.devOptional) || BUNDLER_PACKAGES.includes(path.replace(/^node_modules\//, ''))))
    .map(([path, entry]) => ({
      name: path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length),
      version: entry.version,
      licence: entry.license ?? null,
      text: licenceText(join(root, path)),
    }))
    .sort((a, b) => `${a.name}@${a.version}`.localeCompare(`${b.name}@${b.version}`, 'en'));
}

const header = (p) => `===== ${p.name}@${p.version} (${p.licence}) =====`;

export function renderNotices(packages) {
  const intro = [
    'AgriNexus: third-party code notices',
    '',
    'AgriNexus itself is Apache-2.0; code ported from other projects is listed in the NOTICE file of the',
    'source repository. The packages below are its production dependencies, and the bundler whose',
    'runtime helpers the output contains, with their licences.',
    'Data licences are separate: see each release and the Data Catalogue.',
  ].join('\n');
  return [intro, ...packages.map((p) => `${header(p)}\n\n${p.text}`)].join('\n\n') + '\n';
}

/** What is wrong with a notices file, given the packages it must cover. Empty when nothing is. */
export function noticeProblems(text, packages) {
  const problems = [];
  const body = text.replace(/\r\n/g, '\n');
  for (const p of packages) {
    const id = `${p.name}@${p.version}`;
    if (!isAllowed(p.licence)) problems.push(`${id}: licence ${p.licence ?? 'unknown'} is not on the permissive allowlist`);
    if (!p.text) problems.push(`${id}: no licence text found`);
    else if (!body.includes(`${header(p)}\n\n${p.text}`)) problems.push(`${id}: missing from ${NOTICES_FILE}`);
  }
  return problems;
}
