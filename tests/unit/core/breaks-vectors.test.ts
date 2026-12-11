// Legend breaks against the release builder (M3-01): tests/vectors/breaks.json holds the outputs of
// pipeline/src/agrinexus/breaks.py for synthetic inputs, and the app must reach the same numbers bit
// for bit, because a release's fixed-scale breaks replace the app's own computation.
// Reads a file, so it runs with the Node types (tsconfig.node.json).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { divergingBreaks, niceRound, sequentialBreaks } from '@/core/statistics/breaks';

interface Vectors {
  nice_round: { x: number; sig: number; out: number }[];
  sets: { name: string; values: number[]; sequential: Record<string, number[]>; diverging: Record<string, number[]> }[];
}

const vectors = JSON.parse(readFileSync(resolve('tests/vectors/breaks.json'), 'utf8')) as Vectors;

describe('breaks agree with the release builder', () => {
  it('niceRound, for every input', () => {
    const differ = vectors.nice_round.filter((v) => !Object.is(niceRound(v.x, v.sig), v.out));
    expect(differ.map((v) => `${v.x} sig ${v.sig}: ${niceRound(v.x, v.sig)} vs ${v.out}`)).toEqual([]);
    expect(vectors.nice_round.length).toBeGreaterThan(600);
  });

  it('sequential and diverging breaks, for every set', () => {
    const differ: string[] = [];
    for (const set of vectors.sets) {
      for (const [classes, out] of Object.entries(set.sequential)) {
        const got = sequentialBreaks(set.values, Number(classes));
        if (JSON.stringify(got) !== JSON.stringify(out)) differ.push(`${set.name} sequential ${classes}`);
      }
      for (const [arm, out] of Object.entries(set.diverging)) {
        const got = divergingBreaks(set.values, Number(arm));
        if (JSON.stringify(got) !== JSON.stringify(out)) differ.push(`${set.name} diverging ${arm}`);
      }
    }
    expect(differ).toEqual([]);
    expect(vectors.sets.length).toBeGreaterThan(70);
  });
});
