import { rgbToLab } from './color';
import { warmthOfLab } from './colorinfo';

/** Warmth (−1 cool … 1 warm) for each RGB color, in a table with 32 steps per channel. */
let table: Float32Array | null = null;
function warmthTable(): Float32Array {
  if (table) return table;
  table = new Float32Array(32 * 32 * 32);
  for (let r = 0; r < 32; r++)
    for (let g = 0; g < 32; g++)
      for (let b = 0; b < 32; b++) table[(r << 10) | (g << 5) | b] = warmthOfLab(rgbToLab(r * 8 + 4, g * 8 + 4, b * 8 + 4));
  return table;
}

/** The warmth of each pixel. */
export function warmthMap(rgba: Uint8ClampedArray, n: number): Float32Array {
  const t = warmthTable();
  const out = new Float32Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) out[i] = t[((rgba[j] >> 3) << 10) | ((rgba[j + 1] >> 3) << 5) | (rgba[j + 2] >> 3)];
  return out;
}

export const WARM: [number, number, number] = [255, 140, 40];
export const COOL: [number, number, number] = [40, 125, 255];
export const NEUTRAL: [number, number, number] = [150, 150, 150];

/** The middle value and the typical spread of the warmth of a photo. */
function middleAndSpread(warmth: Float32Array): { middle: number; spread: number } {
  const step = Math.max(1, Math.floor(warmth.length / 20000));
  const sample: number[] = [];
  for (let i = 0; i < warmth.length; i += step) sample.push(warmth[i]);
  sample.sort((a, b) => a - b);
  // Trimmed mean: the mean without the 10% most extreme values at each end.
  const lo = Math.floor(sample.length * 0.1);
  const kept = sample.slice(lo, Math.max(lo + 1, sample.length - lo));
  const middle = kept.reduce((a, b) => a + b, 0) / (kept.length || 1);
  const spread = kept.reduce((a, b) => a + Math.abs(b - middle), 0) / (kept.length || 1);
  return { middle, spread };
}

/**
 * Colors for a warm and cool map.
 * The map is relative: it compares each area with the middle warmth of the photo.
 * So a warm photo also shows its cooler areas.
 * balance (−50 … 50) moves the point between warm and cool. More balance shows more areas as warm.
 */
export function temperatureColors(warmth: Float32Array, balance: number, out: Uint8ClampedArray): { warm: number; cool: number; middle: number } {
  const { middle, spread } = middleAndSpread(warmth);
  const shift = (Math.max(-50, Math.min(50, balance)) / 50) * 0.3;
  const unit = Math.max(0.04, spread * 2.5);
  let warm = 0;
  let cool = 0;
  for (let i = 0, j = 0; i < warmth.length; i++, j += 4) {
    const w = warmth[i] - middle + shift;
    const a = Math.min(1, Math.abs(w) / unit);
    const c = Math.abs(w) < unit * 0.12 ? NEUTRAL : w > 0 ? WARM : COOL;
    if (c === WARM) warm++;
    else if (c === COOL) cool++;
    const k = c === NEUTRAL ? 1 : 0.35 + 0.65 * a;
    out[j] = Math.round(NEUTRAL[0] + (c[0] - NEUTRAL[0]) * k);
    out[j + 1] = Math.round(NEUTRAL[1] + (c[1] - NEUTRAL[1]) * k);
    out[j + 2] = Math.round(NEUTRAL[2] + (c[2] - NEUTRAL[2]) * k);
    out[j + 3] = 255;
  }
  const n = warmth.length || 1;
  return { warm: warm / n, cool: cool / n, middle };
}
