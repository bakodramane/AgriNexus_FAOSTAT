// UX-11: the screenshots in docs/screenshots and the documents that show them agree. Every image a
// document links to exists, every image is linked from a reader's document (a README or a user guide), and
// all of them come from the one release that docs/screenshots/README.md names. Written by
// `npm run screenshots`, which refuses synthetic data (scripts/screenshots.mjs).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '..', '..');
const SHOTS = join(ROOT, 'docs', 'screenshots');
const INDEX = join(SHOTS, 'README.md');

function markdown(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return ['node_modules', '.git', 'releases', 'dist', 'test-results'].includes(entry.name) ? [] : markdown(path);
    return entry.name.endsWith('.md') ? [path] : [];
  });
}

const images = readdirSync(SHOTS).filter((name) => name.endsWith('.png'));
const documents = markdown(ROOT);
const LINK = /\]\(([^)\s]*screenshots\/([^)\s#]+\.png))\)/g;

function linked(file: string): Array<{ href: string; name: string }> {
  return [...readFileSync(file, 'utf8').matchAll(LINK)].map((m) => ({ href: m[1] as string, name: m[2] as string }));
}

describe('documentation screenshots', () => {
  it('has screenshots', () => {
    expect(images.length).toBeGreaterThan(0);
  });

  it('every image a document links to exists', () => {
    const missing = documents.flatMap((file) =>
      linked(file)
        .filter(({ href }) => !existsSync(resolve(file, '..', href)))
        .map(({ href }) => `${relative(ROOT, file)} -> ${href}`),
    );
    expect(missing).toEqual([]);
  });

  it('every image is linked from a README or a user guide, in English and in French', () => {
    const readers = documents.filter((file) => {
      const name = relative(ROOT, file);
      return ['README.md', 'README.fr.md', 'docs/user/GUIDE.md', 'docs/user/GUIDE.fr.md'].includes(name);
    });
    const unlinked = images.filter((image) => !readers.some((file) => linked(file).some(({ name }) => name === image)));
    expect(unlinked, 'images that no README or guide shows').toEqual([]);
    for (const language of ['README.md', 'README.fr.md']) {
      const shown = new Set(linked(join(ROOT, language)).map(({ name }) => name));
      expect(
        images.filter((image) => !shown.has(image)),
        `${language} shows every image`,
      ).toEqual([]);
    }
  });

  it('the index lists every image, and every image is from the release it names', () => {
    const index = readFileSync(INDEX, 'utf8');
    const release = /Data release: `([^`]+)`/.exec(index)?.[1];
    expect(release, 'the release named in docs/screenshots/README.md').toBeTruthy();
    const foreign = images.filter((image) => !image.endsWith(`--${release}.png`));
    expect(foreign, `images not from ${release}`).toEqual([]);
    expect(images.filter((image) => !index.includes(`(${image})`))).toEqual([]);
    expect(index).toContain(`in ${images.length} PNG files`);
  });

  it('is a real release, never a fixture', () => {
    const index = readFileSync(INDEX, 'utf8');
    expect(index).not.toMatch(/fixture|synthetic/i);
  });

  it('the images stay small (page-only PNGs, 1 MiB each at most)', () => {
    const large = images.filter((image) => statSync(join(SHOTS, image)).size > 1024 * 1024);
    expect(large).toEqual([]);
  });
});
