// Acute food insecurity (P-FS-12, R-STAT-01): the IPC/CH status and section read the series list only,
// never an observation, so no PoU, FIES, or other value can become a phase. Reads the source files, so it
// runs with the Node types (tsconfig.node.json).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('acute food insecurity sources', () => {
  it('reads no observation: the status and the section see the series list only', () => {
    // A phase could only be inferred from values; neither file can reach them.
    for (const file of ['src/features/food-security/acute.ts', 'src/features/food-security/AcuteSection.tsx']) {
      const text = readFileSync(file, 'utf8');
      expect(text).not.toMatch(/useSeries|observations|numeric_value|Observation\b/);
    }
  });
});
