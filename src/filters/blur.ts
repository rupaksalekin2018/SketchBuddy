/**
 * Blur and max filters for single-channel float images.
 * All filters copy the edge pixels outward (clamp).
 */

function clampIndex(i: number, max: number): number {
  return i < 0 ? 0 : i > max ? max : i;
}

function kernel(sigma: number): Float32Array {
  const radius = Math.max(1, Math.ceil(sigma * 3));
  const k = new Float32Array(radius * 2 + 1);
  let sum = 0;
  for (let i = -radius; i <= radius; i++) {
    const v = Math.exp(-(i * i) / (2 * sigma * sigma));
    k[i + radius] = v;
    sum += v;
  }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  return k;
}

function convolveH(src: Float32Array, dst: Float32Array, w: number, h: number, k: Float32Array): void {
  const r = (k.length - 1) >> 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let i = -r; i <= r; i++) acc += src[row + clampIndex(x + i, w - 1)] * k[i + r];
      dst[row + x] = acc;
    }
  }
}

function convolveV(src: Float32Array, dst: Float32Array, w: number, h: number, k: Float32Array): void {
  const r = (k.length - 1) >> 1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let i = -r; i <= r; i++) acc += src[clampIndex(y + i, h - 1) * w + x] * k[i + r];
      dst[y * w + x] = acc;
    }
  }
}

/** One box blur pass along rows (horizontal) with a running sum. */
function boxH(src: Float32Array, dst: Float32Array, w: number, h: number, r: number): void {
  const size = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = 0;
    for (let i = -r; i <= r; i++) acc += src[row + clampIndex(i, w - 1)];
    for (let x = 0; x < w; x++) {
      dst[row + x] = acc / size;
      acc += src[row + clampIndex(x + r + 1, w - 1)] - src[row + clampIndex(x - r, w - 1)];
    }
  }
}

/** One box blur pass along columns (vertical) with a running sum. */
function boxV(src: Float32Array, dst: Float32Array, w: number, h: number, r: number): void {
  const size = 2 * r + 1;
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let i = -r; i <= r; i++) acc += src[clampIndex(i, h - 1) * w + x];
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = acc / size;
      acc += src[clampIndex(y + r + 1, h - 1) * w + x] - src[clampIndex(y - r, h - 1) * w + x];
    }
  }
}

/** Box sizes that give a good Gaussian with 3 box blurs. */
function boxSizes(sigma: number, n = 3): number[] {
  const ideal = Math.sqrt((12 * sigma * sigma) / n + 1);
  let wl = Math.floor(ideal);
  if (wl % 2 === 0) wl--;
  const wu = wl + 2;
  const m = Math.round((12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4));
  const sizes: number[] = [];
  for (let i = 0; i < n; i++) sizes.push(i < m ? wl : wu);
  return sizes;
}

/** Gaussian blur. Small sigma uses an exact kernel. Large sigma uses 3 fast box blurs. */
export function gaussianBlur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  if (!(sigma > 0.3)) return src.slice();
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  if (sigma <= 4) {
    const k = kernel(sigma);
    convolveH(src, tmp, w, h, k);
    convolveV(tmp, out, w, h, k);
    return out;
  }
  let a = src.slice();
  for (const size of boxSizes(sigma)) {
    const r = (size - 1) >> 1;
    boxH(a, tmp, w, h, r);
    boxV(tmp, out, w, h, r);
    a = out.slice();
  }
  return a;
}

/** Max filter (makes bright areas grow) with a square of size 2r+1. */
export function maxFilter(src: Float32Array, w: number, h: number, r: number): Float32Array {
  if (r < 1) return src.slice();
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let m = 0;
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w - 1, x + r);
      for (let i = x0; i <= x1; i++) if (src[row + i] > m) m = src[row + i];
      tmp[row + x] = m;
    }
  }
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(h - 1, y + r);
    for (let x = 0; x < w; x++) {
      let m = 0;
      for (let i = y0; i <= y1; i++) if (tmp[i * w + x] > m) m = tmp[i * w + x];
      out[y * w + x] = m;
    }
  }
  return out;
}

/** Blur the 3 color channels of an RGBA image. Alpha is kept. */
export function blurRgba(rgba: Uint8ClampedArray, w: number, h: number, sigma: number): Uint8ClampedArray {
  if (!(sigma > 0.3)) return rgba.slice();
  const n = w * h;
  const out = new Uint8ClampedArray(rgba.length);
  const channel = new Float32Array(n);
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < n; i++) channel[i] = rgba[i * 4 + c];
    const b = gaussianBlur(channel, w, h, sigma);
    for (let i = 0; i < n; i++) out[i * 4 + c] = b[i];
  }
  for (let i = 0; i < n; i++) out[i * 4 + 3] = rgba[i * 4 + 3];
  return out;
}
