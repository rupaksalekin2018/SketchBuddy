import { rgbLightness, rgbToLab } from './color';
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
