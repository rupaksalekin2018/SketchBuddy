/**
 * Color information for painters: codes, names, temperature, differences and extraction.
 * All functions are pure, so the unit tests can check them.
 */
import { rgbLightness, rgbToLab, toHex } from './color';
import { mainColors, type Swatch } from './palette';

export type Rgb = [number, number, number];
export type ColorCode = 'hex' | 'rgb' | 'hsl' | 'lab';
export type ValueScale = 'percent' | '10-dark' | '10-light' | '9-dark' | 'munsell';

// ---------- Conversions ----------

/** CIELAB to sRGB bytes. Colors outside sRGB lose chroma until they fit. */
export function labToRgb(L: number, a: number, b: number): Rgb {
  const convert = (aa: number, bb: number): { rgb: number[]; inGamut: boolean } => {
    const fy = (L + 16) / 116;
    const fx = fy + aa / 500;
    const fz = fy - bb / 200;
    const inv = (t: number) => (t * t * t > 0.008856 ? t * t * t : (t - 16 / 116) / 7.787);
    const X = inv(fx) * 0.95047;
    const Y = inv(fy);
    const Z = inv(fz) * 1.08883;
    const lin = [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z];
    const inGamut = lin.every((v) => v >= -0.001 && v <= 1.001);
    const rgb = lin.map((v) => {
      const c = Math.max(0, Math.min(1, v));
      return Math.round((c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 255);
    });
    return { rgb, inGamut };
  };
  let out = convert(a, b);
  if (!out.inGamut) {
    // Reduce chroma (keep lightness and hue) until the color is inside sRGB.
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2;
      if (convert(a * mid, b * mid).inGamut) lo = mid;
      else hi = mid;
    }
    out = convert(a * lo, b * lo);
  }
  return out.rgb as Rgb;
}

/** sRGB bytes to HSL (h 0–360, s and l 0–100). */
export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rr = r / 255;
  const gg = g / 255;
  const bb = b / 255;
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  const d = max - min;
  if (d > 1e-9) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === rr) h = 60 * (((gg - bb) / d) % 6);
    else if (max === gg) h = 60 * ((bb - rr) / d + 2);
    else h = 60 * ((rr - gg) / d + 4);
  }
  if (h < 0) h += 360;
  return [h, s * 100, l * 100];
}

/** CIELAB to LCh (lightness, chroma, hue in degrees). */
export function labToLch(L: number, a: number, b: number): [number, number, number] {
  let h = (Math.atan2(b, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return [L, Math.hypot(a, b), h];
}

/** CIEDE2000 color difference. About 1 is "just visible"; more than 5 is a clear difference. */
export function deltaE2000(lab1: number[], lab2: number[]): number {
  const [L1, a1, b1] = lab1;
  const [L2, a2, b2] = lab2;
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cm = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);
  const hp = (x: number, y: number) => {
    if (x === 0 && y === 0) return 0;
    const h = Math.atan2(y, x) / rad;
    return h < 0 ? h + 360 : h;
  };
  const h1p = hp(a1p, b1);
  const h2p = hp(a2p, b2);
  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    dhp = h2p - h1p;
    if (dhp > 180) dhp -= 360;
    else if (dhp < -180) dhp += 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp * rad) / 2);
  const Lpm = (L1 + L2) / 2;
  const Cpm = (C1p + C2p) / 2;
  let hpm = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) hpm = (h1p + h2p) / 2;
    else hpm = h1p + h2p < 360 ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2;
  }
  const T = 1 - 0.17 * Math.cos((hpm - 30) * rad) + 0.24 * Math.cos(2 * hpm * rad) + 0.32 * Math.cos((3 * hpm + 6) * rad) - 0.2 * Math.cos((4 * hpm - 63) * rad);
  const dTheta = 30 * Math.exp(-(((hpm - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(Cpm ** 7 / (Cpm ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lpm - 50) ** 2) / Math.sqrt(20 + (Lpm - 50) ** 2);
  const Sc = 1 + 0.045 * Cpm;
  const Sh = 1 + 0.015 * Cpm * T;
  const Rt = -Math.sin(2 * dTheta * rad) * Rc;
  return Math.sqrt((dLp / Sl) ** 2 + (dCp / Sc) ** 2 + (dHp / Sh) ** 2 + Rt * (dCp / Sc) * (dHp / Sh));
}

/** A plain description of a color difference. */
export function describeDeltaE(dE: number): string {
  if (dE < 1) return 'The same to the eye';
  if (dE < 2) return 'Very close';
  if (dE < 5) return 'Close';
  if (dE < 10) return 'A visible difference';
  return 'A large difference';
}

// ---------- Temperature ----------

/**
 * Warmth of a color, from −1 (cool) to 1 (warm).
 * Warm colors are near orange (hue about 50° in CIELAB). Cool colors are near blue-cyan.
 * Grays are neutral.
 */
export function warmthOfLab(lab: number[]): number {
  const [, C, h] = labToLch(lab[0], lab[1], lab[2]);
  const w = (C * Math.cos(((h - 50) * Math.PI) / 180)) / 70;
  return Math.max(-1, Math.min(1, w));
}

export function warmthWord(w: number): string {
  const a = Math.abs(w);
  if (a < 0.1) return 'Neutral';
  const word = w > 0 ? 'warm' : 'cool';
  return a < 0.3 ? `Slightly ${word}` : a < 0.6 ? word[0].toUpperCase() + word.slice(1) : `Very ${word}`;
}

// ---------- Names ----------

/** A plain, standard name for a color. For example "Dark muted orange" or "Warm light gray". */
export function colorName(rgb: Rgb): string {
  const lab = rgbToLab(rgb[0], rgb[1], rgb[2]);
  const [L, C] = labToLch(lab[0], lab[1], lab[2]);
  const [h] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
  const lightWord = L < 20 ? 'Very dark' : L < 38 ? 'Dark' : L < 62 ? '' : L < 80 ? 'Light' : 'Very light';
  if (C < 7) {
    const gray = L < 12 ? 'Black' : L > 94 ? 'White' : L < 38 ? 'Dark gray' : L < 62 ? 'Gray' : 'Light gray';
    if (C < 3 || gray === 'Black' || gray === 'White') return gray;
    return `${warmthOfLab(lab) > 0 ? 'Warm' : 'Cool'} ${gray.toLowerCase()}`;
  }
  let hue: string;
  if (h < 15 || h >= 345) hue = 'red';
  else if (h < 40) hue = 'orange';
  else if (h < 65) hue = 'yellow';
  else if (h < 90) hue = 'yellow-green';
  else if (h < 150) hue = 'green';
  else if (h < 195) hue = 'teal';
  else if (h < 255) hue = 'blue';
  else if (h < 285) hue = 'violet';
  else if (h < 315) hue = 'purple';
  else hue = 'pink';
  // Dark or muted oranges, reds and yellows are browns.
  if ((hue === 'orange' || hue === 'red' || hue === 'yellow') && L < 55 && C < 45) {
    const brown = L < 30 ? 'Dark brown' : 'Brown';
    return C < 18 ? `Grayish ${brown.toLowerCase()}` : brown;
  }
  const satWord = C < 18 ? 'grayish' : C < 35 ? 'muted' : C > 70 ? 'vivid' : '';
  const words = [lightWord, satWord, hue].filter(Boolean).join(' ');
  return words[0].toUpperCase() + words.slice(1);
}

// ---------- Codes and values ----------

export function formatCode(rgb: Rgb, code: ColorCode): string {
  const [r, g, b] = rgb;
  switch (code) {
    case 'rgb':
      return `RGB ${r}, ${g}, ${b}`;
    case 'hsl': {
      const [h, s, l] = rgbToHsl(r, g, b);
      return `HSL ${Math.round(h)}°, ${Math.round(s)}%, ${Math.round(l)}%`;
    }
    case 'lab': {
      const [L, a, bb] = rgbToLab(r, g, b);
      return `LAB ${L.toFixed(0)}, ${a.toFixed(0)}, ${bb.toFixed(0)}`;
    }
    default:
      return toHex(r, g, b).toUpperCase();
  }
}

/** A value (lightness 0–1) on the value scale that the user selected. */
export function formatValue(l: number, scale: ValueScale): string {
  const v = Math.max(0, Math.min(1, l));
  switch (scale) {
    case '10-dark':
      return `${1 + Math.round(v * 9)}/10`;
    case '10-light':
      return `${1 + Math.round((1 - v) * 9)}/10`;
    case '9-dark':
      return `${1 + Math.round(v * 8)}/9`;
    case 'munsell':
      return `N${(v * 10).toFixed(1)}`;
    default:
      return `${Math.round(v * 100)}%`;
  }
}

export const VALUE_SCALE_NAMES: Record<ValueScale, string> = {
  percent: 'Percent (0% black, 100% white)',
  '10-dark': '1 to 10 (1 is black)',
  '10-light': '1 to 10 (1 is white)',
  '9-dark': '1 to 9 (1 is black)',
  munsell: 'Munsell (N0 black, N10 white)',
};

// ---------- Details and comparison ----------

export interface ColorDetails {
  rgb: Rgb;
  lab: [number, number, number];
  lightness: number;
  hue: number;
  /** Chroma (CIELAB). 0 is gray. Strong colors are 60 or more. */
  chroma: number;
  /** HSL saturation, 0–100. */
  saturation: number;
  warmth: number;
  name: string;
  complement: Rgb;
}

export function colorDetails(rgb: Rgb): ColorDetails {
  const lab = rgbToLab(rgb[0], rgb[1], rgb[2]);
  const [, C, h] = labToLch(lab[0], lab[1], lab[2]);
  const comp = labToRgb(lab[0], -lab[1], -lab[2]);
  return {
    rgb,
    lab,
    lightness: rgbLightness(rgb[0], rgb[1], rgb[2]),
    hue: h,
    chroma: C,
    saturation: rgbToHsl(rgb[0], rgb[1], rgb[2])[1],
    warmth: warmthOfLab(lab),
    name: colorName(rgb),
    complement: comp,
  };
}

/** How color B differs from color A, in plain words. */
export function compareColors(a: Rgb, b: Rgb): string[] {
  const A = colorDetails(a);
  const B = colorDetails(b);
  const out: string[] = [];
  const dv = Math.round((B.lightness - A.lightness) * 100);
  out.push(dv === 0 ? 'The same value.' : `${Math.abs(dv)}% ${dv > 0 ? 'lighter' : 'darker'}.`);
  const dw = B.warmth - A.warmth;
  out.push(Math.abs(dw) < 0.08 ? 'The same temperature.' : dw > 0 ? 'Warmer.' : 'Cooler.');
  const dc = B.chroma - A.chroma;
  out.push(Math.abs(dc) < 4 ? 'The same saturation.' : dc > 0 ? 'More saturated (stronger).' : 'Less saturated (grayer).');
  if (A.chroma > 7 && B.chroma > 7) {
    let dh = B.hue - A.hue;
    if (dh > 180) dh -= 360;
    if (dh < -180) dh += 360;
    out.push(Math.abs(dh) < 5 ? 'The same hue.' : `The hue is ${Math.round(Math.abs(dh))}° different.`);
  }
  const dE = deltaE2000(A.lab, B.lab);
  out.push(`Color difference (ΔE): ${dE.toFixed(1)}. ${describeDeltaE(dE)}.`);
  return out;
}

// ---------- Extraction ----------

export type ExtractMode = 'dominant' | 'range' | 'accents';

/** Finds key colors in an image. Each swatch has an example point (x, y) where the color is. */
export function extractColors(rgba: Uint8ClampedArray, w: number, h: number, n: number, mode: ExtractMode): (Swatch & { x: number; y: number })[] {
  const count = Math.max(1, Math.min(16, Math.round(n)));
  let swatches: Swatch[];
  if (mode === 'range') {
    swatches = rangeColors(rgba, w, h, count);
  } else if (mode === 'accents') {
    const many = mainColors(rgba, w, h, Math.max(10, count * 3));
    const labs = many.map((s) => rgbToLab(s.r, s.g, s.b));
    const scored = many.map((s, i) => {
      let nearest = Infinity;
      labs.forEach((l, j) => {
        if (j !== i) nearest = Math.min(nearest, deltaE2000(labs[i], l));
      });
      const chroma = Math.hypot(labs[i][1], labs[i][2]);
      return { s, score: (chroma + 10) * nearest * (1.2 - Math.min(1, s.share * 3)) };
    });
    swatches = scored.sort((a, b) => b.score - a.score).slice(0, count).map((x) => x.s);
  } else {
    swatches = mainColors(rgba, w, h, count).sort((a, b) => b.share - a.share);
  }
  return swatches.map((s) => ({ ...s, ...findColor(rgba, w, h, [s.r, s.g, s.b]) }));
}

/** Colors from the darkest to the lightest, in equal steps of area. */
function rangeColors(rgba: Uint8ClampedArray, w: number, h: number, n: number): Swatch[] {
  const total = w * h;
  const step = Math.max(1, Math.floor(total / 40000));
  const px: { l: number; i: number }[] = [];
  for (let p = 0; p < total; p += step) {
    const j = p * 4;
    px.push({ l: rgbLightness(rgba[j], rgba[j + 1], rgba[j + 2]), i: j });
  }
  px.sort((a, b) => a.l - b.l);
  const out: Swatch[] = [];
  for (let k = 0; k < n; k++) {
    // Use a small part around the center of each step, so the color is clean.
    const center = Math.floor(((k + 0.5) / n) * px.length);
    const half = Math.max(1, Math.floor(px.length / n / 6));
    let r = 0;
    let g = 0;
    let b = 0;
    let c = 0;
    for (let q = Math.max(0, center - half); q < Math.min(px.length, center + half); q++) {
      const j = px[q].i;
      r += rgba[j];
      g += rgba[j + 1];
      b += rgba[j + 2];
      c++;
    }
    const rr = Math.round(r / c);
    const gg = Math.round(g / c);
    const bb = Math.round(b / c);
    out.push({ hex: toHex(rr, gg, bb), r: rr, g: gg, b: bb, lightness: rgbLightness(rr, gg, bb), share: 1 / n });
  }
  return out;
}

/** The point of the image that is closest to a color (searched on a coarse grid). */
export function findColor(rgba: Uint8ClampedArray, w: number, h: number, rgb: Rgb): { x: number; y: number } {
  const step = Math.max(1, Math.floor(Math.sqrt((w * h) / 20000)));
  const target = rgbToLab(rgb[0], rgb[1], rgb[2]);
  let best = Infinity;
  let bx = 0;
  let by = 0;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const j = (y * w + x) * 4;
      const lab = rgbToLab(rgba[j], rgba[j + 1], rgba[j + 2]);
      const d = (lab[0] - target[0]) ** 2 + (lab[1] - target[1]) ** 2 + (lab[2] - target[2]) ** 2;
      if (d < best) {
        best = d;
        bx = x;
        by = y;
      }
    }
  }
  return { x: bx + 0.5, y: by + 0.5 };
}
