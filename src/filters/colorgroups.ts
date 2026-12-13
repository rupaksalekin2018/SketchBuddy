import { rgbLightness, rgbToLab, toHex } from './color';
import { mainColors, type Swatch } from './palette';
import { removeSmallRegions } from './regions';

/**
 * Simple colors: puts each pixel in one of k color groups.
 * Painters use this to see the main color shapes.
 */
export function colorGroups(rgba: Uint8ClampedArray, w: number, h: number, k: number, minArea: number): { map: Uint8Array; swatches: Swatch[] } {
  const swatches = mainColors(rgba, w, h, Math.max(2, Math.min(12, Math.round(k))));
  const labs = swatches.map((s) => rgbToLab(s.r, s.g, s.b));
  // Look-up table with 32 steps per channel. It is much faster than one search per pixel.
  const lut = new Uint8Array(32 * 32 * 32);
  for (let r = 0; r < 32; r++)
    for (let g = 0; g < 32; g++)
      for (let b = 0; b < 32; b++) {
        const lab = rgbToLab(r * 8 + 4, g * 8 + 4, b * 8 + 4);
        let best = 0;
        let bestD = Infinity;
        for (let i = 0; i < labs.length; i++) {
          const d = (lab[0] - labs[i][0]) ** 2 + (lab[1] - labs[i][1]) ** 2 + (lab[2] - labs[i][2]) ** 2;
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
        lut[(r << 10) | (g << 5) | b] = best;
      }
  let map: Uint8Array = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < map.length; i++, j += 4) map[i] = lut[((rgba[j] >> 3) << 10) | ((rgba[j + 1] >> 3) << 5) | (rgba[j + 2] >> 3)];
  if (minArea >= 2) map = removeSmallRegions(map, w, h, minArea, swatches.length);

  // Count the real area of each group after clean-up.
  const counts = new Float64Array(swatches.length);
  for (let i = 0; i < map.length; i++) counts[map[i]]++;
  const out = swatches.map((s, i) => ({ ...s, share: counts[i] / map.length, lightness: rgbLightness(s.r, s.g, s.b) }));
  return { map, swatches: out };
}

/**
 * Poster colors: each color channel gets only a few levels (2 to 5).
 * The result looks like a poster with flat color shapes.
 */
export function posterGroups(rgba: Uint8ClampedArray, w: number, h: number, levels: number, minArea: number): { map: Uint8Array; swatches: Swatch[] } {
  const L = Math.max(2, Math.min(5, Math.round(levels)));
  const q = (v: number) => Math.min(L - 1, Math.floor((v / 256) * L));
  let map: Uint8Array = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < map.length; i++, j += 4) map[i] = (q(rgba[j]) * L + q(rgba[j + 1])) * L + q(rgba[j + 2]);
  const groups = L * L * L;
  if (minArea >= 2) map = removeSmallRegions(map, w, h, minArea, groups);
  // The color of each group is the average color of its pixels.
  const sums = new Float64Array(groups * 4);
  for (let i = 0, j = 0; i < map.length; i++, j += 4) {
    const g = map[i] * 4;
    sums[g] += rgba[j];
    sums[g + 1] += rgba[j + 1];
    sums[g + 2] += rgba[j + 2];
    sums[g + 3]++;
  }
  const swatches: Swatch[] = [];
  for (let g = 0; g < groups; g++) {
    const c = sums[g * 4 + 3];
    const r = c ? Math.round(sums[g * 4] / c) : 0;
    const gg = c ? Math.round(sums[g * 4 + 1] / c) : 0;
    const b = c ? Math.round(sums[g * 4 + 2] / c) : 0;
    swatches.push({ hex: toHex(r, gg, b), r, g: gg, b, lightness: rgbLightness(r, gg, b), share: c / map.length });
  }
  return { map, swatches };
}
