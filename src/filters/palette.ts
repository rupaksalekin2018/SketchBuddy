import { rgbLightness, rgbToLab, toHex } from './color';

export interface Swatch {
  hex: string;
  r: number;
  g: number;
  b: number;
  /** Lightness 0–1. */
  lightness: number;
  /** Part of the image, 0–1. */
  share: number;
}

/** Small seeded random numbers, so results are the same each time. */
function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Main colors of an image (k-means in CIELAB). Sorted from dark to light. */
export function mainColors(rgba: Uint8ClampedArray, w: number, h: number, k = 6, samples = 12000): Swatch[] {
  const n = w * h;
  const step = Math.max(1, Math.floor(n / samples));
  const lab: number[][] = [];
  const rgb: number[][] = [];
  for (let p = 0; p < n; p += step) {
    const j = p * 4;
    if (rgba[j + 3] < 128) continue;
    lab.push(rgbToLab(rgba[j], rgba[j + 1], rgba[j + 2]));
    rgb.push([rgba[j], rgba[j + 1], rgba[j + 2]]);
  }
  if (lab.length === 0) return [];
  const rand = random(7);
  const dist = (a: number[], b: number[]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

  // k-means++ start points.
  const centers: number[][] = [lab[Math.floor(rand() * lab.length)].slice()];
  const d2 = new Float64Array(lab.length);
  while (centers.length < k) {
    let total = 0;
    for (let i = 0; i < lab.length; i++) {
      let m = Infinity;
      for (const c of centers) m = Math.min(m, dist(lab[i], c));
      d2[i] = m;
      total += m;
    }
    if (total === 0) break;
    let r = rand() * total;
    let pick = 0;
    for (; pick < lab.length - 1; pick++) {
      r -= d2[pick];
      if (r <= 0) break;
    }
    centers.push(lab[pick].slice());
  }

  const assign = new Int32Array(lab.length);
  for (let iter = 0; iter < 25; iter++) {
    for (let i = 0; i < lab.length; i++) {
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const d = dist(lab[i], centers[c]);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      assign[i] = best;
    }
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < lab.length; i++) {
      const s = sums[assign[i]];
      s[0] += lab[i][0];
      s[1] += lab[i][1];
      s[2] += lab[i][2];
      s[3]++;
    }
    centers.forEach((c, i) => {
      const s = sums[i];
      if (s[3] > 0) {
        c[0] = s[0] / s[3];
        c[1] = s[1] / s[3];
        c[2] = s[2] / s[3];
      }
    });
  }

  const totals = centers.map(() => [0, 0, 0, 0]);
  for (let i = 0; i < rgb.length; i++) {
    const t = totals[assign[i]];
    t[0] += rgb[i][0];
    t[1] += rgb[i][1];
    t[2] += rgb[i][2];
    t[3]++;
  }
  return totals
    .filter((t) => t[3] > 0)
    .map((t) => {
      const r = Math.round(t[0] / t[3]);
      const g = Math.round(t[1] / t[3]);
      const b = Math.round(t[2] / t[3]);
      return { hex: toHex(r, g, b), r, g, b, lightness: rgbLightness(r, g, b), share: t[3] / rgb.length };
    })
    .sort((a, b) => a.lightness - b.lightness);
}
