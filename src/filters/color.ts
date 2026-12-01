/**
 * Color math.
 * "Lightness" is CIELAB L* divided by 100. 0 is black. 1 is white.
 * L* matches how people see light, so equal steps look equal.
 */

const LINEAR = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  LINEAR[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** sRGB byte (0–255) to linear light (0–1). */
export function srgbToLinear(byte: number): number {
  return LINEAR[byte];
}

/** Relative luminance Y (0–1) to lightness (0–1). */
export function yToLightness(y: number): number {
  const f = y > 0.008856 ? Math.cbrt(y) : 7.787 * y + 16 / 116;
  return Math.max(0, Math.min(1, (116 * f - 16) / 100));
}

/** Lightness (0–1) to relative luminance Y (0–1). */
export function lightnessToY(l: number): number {
  const f = (l * 100 + 16) / 116;
  const f3 = f * f * f;
  return f3 > 0.008856 ? f3 : (f - 16 / 116) / 7.787;
}

/** Linear light (0–1) to an sRGB byte (0–255). */
export function linearToSrgb(y: number): number {
  const v = y <= 0.0031308 ? 12.92 * y : 1.055 * Math.pow(y, 1 / 2.4) - 0.055;
  return Math.round(Math.max(0, Math.min(1, v)) * 255);
}

const GRAY_OF_LIGHTNESS = new Uint8Array(1001);
for (let i = 0; i <= 1000; i++) GRAY_OF_LIGHTNESS[i] = linearToSrgb(lightnessToY(i / 1000));

/** Lightness (0–1) to the sRGB gray byte that has that lightness. */
export function lightnessToGray(l: number): number {
  const i = Math.round(l * 1000);
  return GRAY_OF_LIGHTNESS[i < 0 ? 0 : i > 1000 ? 1000 : i];
}

/** Lightness (0–1) of one sRGB color. */
export function rgbLightness(r: number, g: number, b: number): number {
  return yToLightness(0.2126 * LINEAR[r] + 0.7152 * LINEAR[g] + 0.0722 * LINEAR[b]);
}

/** Lightness map of an RGBA image. */
export function lightnessMap(rgba: Uint8ClampedArray, w: number, h: number): Float32Array {
  const n = w * h;
  const out = new Float32Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    out[i] = yToLightness(0.2126 * LINEAR[rgba[j]] + 0.7152 * LINEAR[rgba[j + 1]] + 0.0722 * LINEAR[rgba[j + 2]]);
  }
  return out;
}

/** sRGB bytes to CIELAB (L 0–100, a, b). D65 white. */
export function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const lr = LINEAR[r];
  const lg = LINEAR[g];
  const lb = LINEAR[b];
  const x = (0.4124 * lr + 0.3576 * lg + 0.1805 * lb) / 0.95047;
  const y = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  const z = (0.0193 * lr + 0.1192 * lg + 0.9505 * lb) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** Value as a percent: 0% is black, 100% is white. */
export function valuePercent(l: number): number {
  return Math.round(Math.max(0, Math.min(1, l)) * 100);
}

/** Hex color (#rrggbb) of RGB bytes. */
export function toHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}
