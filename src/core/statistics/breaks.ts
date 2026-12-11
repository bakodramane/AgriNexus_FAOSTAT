// Legend classes (R-STAT-05). Ported from AgriClimate Explorer frontend/src/utils/stats.ts (quantile,
// niceRound, sequentialBreaks, divergingBreaks, classify) and AgriWorld src/utils/stats.ts
// (quantileBreaks rule: no break at or below the minimum). Diverging breaks follow AgriClimate: a
// neutral class straddles zero, so changes too small to classify are not coloured as gains or losses.

/** Linear-interpolation quantile (type 7) of an ascending array. */
export function quantile(sorted: readonly number[], q: number): number {
  if (!sorted.length) throw new RangeError('quantile of an empty array');
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const a = sorted[lo] as number;
  const b = sorted[hi] as number;
  return lo === hi ? a : a + (b - a) * (pos - lo);
}

/**
 * Round to `sig` significant figures (default 2). The scale is always a non-negative power of ten,
 * multiplied or divided, never a negative power: `10 ** -4` is not exactly 0.0001 in JavaScript, which
 * gave breaks such as 990000.0000000001, and the release builder (`pipeline/src/agrinexus/breaks.py`)
 * must reach the same number bit for bit (M3-01).
 */
export function niceRound(x: number, sig = 2): number {
  if (x === 0 || !Number.isFinite(x)) return x;
  const mag = Math.floor(Math.log10(Math.abs(x)));
  const e = sig - 1 - mag;
  if (e >= 0) {
    const f = powerOfTen(e);
    return Math.round(x * f) / f;
  }
  const d = powerOfTen(-e);
  return Math.round(x / d) * d;
}

/**
 * 10^k as the nearest double, on every engine. `10 ** k` is not: V8 gives 0.00009999999999999999 for
 * `10 ** -4`, and Node 24 gives 1.0000000000000001e23 for `10 ** 23` where Node 22 gives 1e23. A decimal
 * literal is parsed correctly rounded, as Python's `float(10**k)` is (D-82).
 */
function powerOfTen(k: number): number {
  return Number(`1e${k}`);
}

/**
 * Up to `classes − 1` strictly increasing thresholds from quantiles. No threshold sits at or below the
 * minimum, which would create an empty first class.
 */
export function sequentialBreaks(values: readonly number[], classes = 7): number[] {
  const vals = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (vals.length < 2) return [];
  const min = vals[0] as number;
  const out: number[] = [];
  for (let i = 1; i < classes; i++) {
    const b = niceRound(quantile(vals, i / classes));
    if (b > min && (!out.length || b > (out[out.length - 1] as number))) out.push(b);
  }
  return out;
}

/** Symmetric breaks with a neutral class straddling zero: ±m/5, ±3m/5, ±m for three classes per arm. */
export function divergingBreaks(values: readonly number[], armClasses = 3): number[] {
  const vals = values.filter(Number.isFinite).map(Math.abs).sort((a, b) => a - b);
  if (!vals.length) return [0];
  const m = niceRound(quantile(vals, 0.98), 1) || 1;
  const step = (2 * m) / (2 * armClasses - 1);
  const pos = Array.from({ length: armClasses }, (_, i) => +(step / 2 + step * i).toFixed(10));
  return [...pos.map((p) => -p).reverse(), ...pos];
}

/** Class index 0..breaks.length for ascending breaks (a value equal to a break goes up). */
export function classify(value: number, breaks: readonly number[]): number {
  let i = 0;
  while (i < breaks.length && value >= (breaks[i] as number)) i++;
  return i;
}
