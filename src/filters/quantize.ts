/**
 * Tone grouping (Shape Simplification).
 * The app puts each pixel into one of N tone groups ("bands").
 * Band 0 is the darkest. Band N-1 is the lightest.
 */

/** "custom" uses splits that the user sets. Without them, it acts like "smart". */
export type GroupMethod = 'smart' | 'even' | 'balanced' | 'custom';

export const HIST_BINS = 256;

/** Histogram of lightness values (0–1) with a given number of bins. */
export function histogram(l: Float32Array, bins = HIST_BINS): Uint32Array {
  const h = new Uint32Array(bins);
  const top = bins - 1;
  for (let i = 0; i < l.length; i++) {
    let b = Math.floor(l[i] * bins);
    if (b < 0) b = 0;
    else if (b > top) b = top;
    h[b]++;
  }
  return h;
}

/** Splits between tone groups. Returns n-1 values from 0 to 1, in order. */
export function thresholds(hist: Uint32Array, n: number, method: GroupMethod): number[] {
  const bins = hist.length;
  const count = n < 2 ? 2 : Math.floor(n);
  if (method === 'even') {
    return Array.from({ length: count - 1 }, (_, i) => (i + 1) / count);
  }
  let total = 0;
  for (let i = 0; i < bins; i++) total += hist[i];
  if (total === 0) return Array.from({ length: count - 1 }, (_, i) => (i + 1) / count);

  // Quantiles: each group gets about the same area.
  const quantile = (q: number): number => {
    const target = q * total;
    let acc = 0;
    for (let i = 0; i < bins; i++) {
      acc += hist[i];
      if (acc >= target) return (i + 0.5) / bins;
    }
    return 1;
  };
  if (method === 'balanced') {
    const t = Array.from({ length: count - 1 }, (_, i) => quantile((i + 1) / count));
    return makeIncreasing(t);
  }

  // Smart: 1D k-means on the histogram. Groups follow natural light and dark masses.
  let centers = Array.from({ length: count }, (_, i) => quantile((i + 0.5) / count));
  for (let iter = 0; iter < 40; iter++) {
    const sums = new Float64Array(count);
    const weights = new Float64Array(count);
    const cuts = midpoints(centers);
    let g = 0;
    for (let i = 0; i < bins; i++) {
      const v = (i + 0.5) / bins;
      while (g < count - 1 && v > cuts[g]) g++;
      sums[g] += v * hist[i];
      weights[g] += hist[i];
    }
    let moved = 0;
    const next = centers.map((c, k) => {
      const nc = weights[k] > 0 ? sums[k] / weights[k] : c;
      moved = Math.max(moved, Math.abs(nc - c));
      return nc;
    });
    next.sort((a, b) => a - b);
    centers = next;
    if (moved < 1e-5) break;
  }
  return makeIncreasing(midpoints(centers));
}

function midpoints(centers: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < centers.length - 1; i++) out.push((centers[i] + centers[i + 1]) / 2);
  return out;
}

/** Keeps the splits in order and a small distance apart. */
function makeIncreasing(t: number[]): number[] {
  const out = t.slice();
  for (let i = 1; i < out.length; i++) if (out[i] <= out[i - 1]) out[i] = Math.min(1, out[i - 1] + 1e-4);
  return out;
}

/** Puts each pixel in a tone group. */
export function quantize(l: Float32Array, cuts: number[]): Uint8Array {
  const out = new Uint8Array(l.length);
  const m = cuts.length;
  for (let i = 0; i < l.length; i++) {
    const v = l[i];
    let g = 0;
    while (g < m && v >= cuts[g]) g++;
    out[i] = g;
  }
  return out;
}

export interface BandStats {
  /** Mean lightness of each group (NaN if empty). */
  means: number[];
  /** Part of the image (0–1) in each group. */
  shares: number[];
}

export function bandStats(bands: Uint8Array, l: Float32Array, n: number): BandStats {
  const sums = new Float64Array(n);
  const counts = new Float64Array(n);
  for (let i = 0; i < bands.length; i++) {
    sums[bands[i]] += l[i];
    counts[bands[i]]++;
  }
  const total = bands.length || 1;
  return {
    means: Array.from(sums, (s, k) => (counts[k] > 0 ? s / counts[k] : NaN)),
    shares: Array.from(counts, (c) => c / total),
  };
}

export type ToneStyle = 'scale' | 'true';

/**
 * Lightness to show for each group.
 * "scale": even steps from black to white (like a printed value scale).
 * "true": the mean lightness of the pixels in the group.
 */
export function displayValues(n: number, style: ToneStyle, means: number[]): number[] {
  return Array.from({ length: n }, (_, k) => {
    const scale = n === 1 ? 0.5 : k / (n - 1);
    if (style === 'true' && Number.isFinite(means[k])) return means[k];
    return scale;
  });
}

export type ValueKey = 'high' | 'middle' | 'low';

/**
 * The value key of an image, from a histogram of lightness (0–1).
 * High key: most values are light. Low key: most values are dark. Middle key: all others.
 */
export function valueKey(hist: Uint32Array): { key: ValueKey; light: number; dark: number } {
  let total = 0;
  let light = 0;
  let dark = 0;
  const n = hist.length;
  for (let i = 0; i < n; i++) {
    const v = (i + 0.5) / n;
    total += hist[i];
    if (v >= 0.6) light += hist[i];
    else if (v <= 0.4) dark += hist[i];
  }
  const l = total ? light / total : 0;
  const d = total ? dark / total : 0;
  return { key: l >= 0.6 ? 'high' : d >= 0.6 ? 'low' : 'middle', light: l, dark: d };
}
