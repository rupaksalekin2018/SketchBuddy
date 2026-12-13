import { lightnessMap, lightnessToY, srgbToLinear } from './color';
import { histogram } from './quantize';

/**
 * Photo adjustments: exposure, contrast and auto levels.
 * The app changes the lightness. Then it changes the colors by the same amount, so hues stay the same.
 */
export interface Adjust {
  /** −50 to 50. Makes the photo lighter or darker. */
  exposure: number;
  /** −50 to 50. Makes light and dark further apart or closer. */
  contrast: number;
  /** Stretches the values so the darkest part is black and the lightest part is white. */
  auto: boolean;
  /** −50 to 50. Cooler (blue) or warmer (orange) color balance. */
  warmth?: number;
  /** −50 to 50. Grayer or stronger colors. */
  saturation?: number;
  /** −50 to 50. Lighter or darker dark areas. The middle values stay the same. */
  shadows?: number;
  /** −50 to 50. Lighter or darker light areas. The middle values stay the same. */
  highlights?: number;
}

export function isNeutral(a: Adjust): boolean {
  return a.exposure === 0 && a.contrast === 0 && !a.auto && !a.warmth && !a.saturation && !a.shadows && !a.highlights;
}

/** The lightness curve for the adjustments. */
export function makeCurve(l: Float32Array, a: Adjust): (v: number) => number {
  let lo = 0;
  let hi = 1;
  if (a.auto) {
    const hist = histogram(l, 256);
    let total = 0;
    for (const c of hist) total += c;
    const find = (q: number) => {
      let acc = 0;
      for (let i = 0; i < hist.length; i++) {
        acc += hist[i];
        if (acc >= q * total) return i / 255;
      }
      return 1;
    };
    lo = find(0.005);
    hi = find(0.995);
    if (hi - lo < 0.05) {
      lo = 0;
      hi = 1;
    }
  }
  const c = Math.pow(2, Math.max(-50, Math.min(50, a.contrast)) / 50);
  const e = (Math.max(-50, Math.min(50, a.exposure)) / 50) * 0.25;
  const span = hi - lo;
  const sh = (Math.max(-50, Math.min(50, a.shadows ?? 0)) / 50) * 0.3;
  const hl = (Math.max(-50, Math.min(50, a.highlights ?? 0)) / 50) * 0.3;
  return (v: number) => {
    let t = ((v - lo) / span - 0.5) * c + 0.5 + e;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    // Shadows change the dark half most. Highlights change the light half most.
    if (sh) t += sh * t * (1 - t) * (1 - t) * 4;
    if (hl) t += hl * t * t * (1 - t) * 4;
    return t < 0 ? 0 : t > 1 ? 1 : t;
  };
}

const TO_SRGB = new Uint8Array(4097);
for (let i = 0; i <= 4096; i++) {
  const y = i / 4096;
  const v = y <= 0.0031308 ? 12.92 * y : 1.055 * Math.pow(y, 1 / 2.4) - 0.055;
  TO_SRGB[i] = Math.round(Math.max(0, Math.min(1, v)) * 255);
}
const linToByte = (y: number) => TO_SRGB[y <= 0 ? 0 : y >= 1 ? 4096 : Math.round(y * 4096)];

/** Applies the adjustments. Returns new arrays (or the same arrays if nothing changes). */
export function adjustImage(rgba: Uint8ClampedArray, l: Float32Array, a: Adjust): { rgba: Uint8ClampedArray; l: Float32Array } {
  if (isNeutral(a)) return { rgba, l };
  const curve = makeCurve(l, a);
  const n = l.length;
  const warm = (Math.max(-50, Math.min(50, a.warmth ?? 0)) / 50) * 0.18;
  const sat = 1 + Math.max(-50, Math.min(50, a.saturation ?? 0)) / 50;
  const outL = new Float32Array(n);
  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const nl = curve(l[i]);
    outL[i] = nl;
    const y0 = lightnessToY(l[i]);
    const y1 = lightnessToY(nl);
    if (y0 < 1e-4) {
      const g = linToByte(y1);
      out[j] = out[j + 1] = out[j + 2] = g;
    } else {
      const k = y1 / y0;
      let r = srgbToLinear(rgba[j]) * k;
      let g = srgbToLinear(rgba[j + 1]) * k;
      let b = srgbToLinear(rgba[j + 2]) * k;
      if (warm || sat !== 1) {
        // Warmth: more red and less blue (or the opposite). Saturation: move away from (or toward) gray.
        r *= 1 + warm;
        b *= 1 - warm;
        const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = y + (r - y) * sat;
        g = y + (g - y) * sat;
        b = y + (b - y) * sat;
        // Keep the lightness of the curve.
        const y2 = Math.max(1e-5, 0.2126 * r + 0.7152 * g + 0.0722 * b);
        const fix = y1 / y2;
        r = Math.max(0, r * fix);
        g = Math.max(0, g * fix);
        b = Math.max(0, b * fix);
      }
      // If a channel goes above white, mix toward white so the lightness stays correct.
      const m = Math.max(r, g, b);
      if (m > 1) {
        const t = Math.min(1, (m - 1) / Math.max(1e-4, m - y1));
        r = Math.min(1, r + (y1 - r) * t);
        g = Math.min(1, g + (y1 - g) * t);
        b = Math.min(1, b + (y1 - b) * t);
      }
      out[j] = linToByte(r);
      out[j + 1] = linToByte(g);
      out[j + 2] = linToByte(b);
    }
    out[j + 3] = rgba[j + 3];
  }
  // Warmth and saturation can move the lightness a little after clipping. Measure it again.
  if (warm || sat !== 1) return { rgba: out, l: lightnessMap(out, l.length, 1) };
  return { rgba: out, l: outL };
}
