import { gaussianBlur, maxFilter } from './blur';
import { removeSmallInk } from './regions';

/**
 * Line art with a Difference of Gaussians (DoG / XDoG style).
 * Output is "ink": 0 is paper, 1 is full ink.
 */
export interface LineOptions {
  /** 0–100. More detail gives more and finer lines. */
  detail: number;
  /** 0–100. Line thickness. */
  weight: number;
  /** 0–100. Removes small specks. */
  cleanup: number;
}

/** A scale factor so lines look about the same on small and large images. */
export function sizeScale(w: number, h: number): number {
  return Math.max(0.5, Math.max(w, h) / 1000);
}

export function dogInk(l: Float32Array, w: number, h: number, detail: number): Float32Array {
  const s = sizeScale(w, h);
  const d = Math.max(0, Math.min(100, detail)) / 100;
  const sigma = (2.4 - 1.6 * d) * s;
  const tau = 0.955 + 0.04 * d;
  const phi = 60;
  const g1 = gaussianBlur(l, w, h, sigma);
  const g2 = gaussianBlur(l, w, h, sigma * 1.6);
  const ink = new Float32Array(l.length);
  for (let i = 0; i < l.length; i++) {
    const dog = g1[i] - tau * g2[i];
    // A small dead zone ignores weak texture, so flat areas stay clean.
    const e = -dog - 0.004;
    ink[i] = e > 0 ? Math.tanh(e * phi) : 0;
  }
  return ink;
}

/** Cleans and thickens an ink map. */
export function finishInk(ink: Float32Array, w: number, h: number, weight: number, cleanup: number): Float32Array {
  const s = sizeScale(w, h);
  const minArea = Math.round(Math.pow(Math.max(0, cleanup) / 100, 2) * 400 * s * s);
  // Make lines crisp: weak marks become paper, strong marks become full ink.
  const crisp = new Float32Array(ink.length);
  for (let i = 0; i < ink.length; i++) {
    const t = Math.max(0, Math.min(1, (ink[i] - 0.2) / 0.4));
    crisp[i] = t * t * (3 - 2 * t);
  }
  let out = removeSmallInk(crisp, w, h, minArea, 0.02);
  const r = Math.round((Math.max(0, weight) / 100) * 4 * s);
  if (r >= 1) out = maxFilter(out, w, h, r);
  // A small blur gives smooth (anti-aliased) lines.
  out = gaussianBlur(out, w, h, 0.6);
  for (let i = 0; i < out.length; i++) out[i] = Math.min(1, out[i] * 1.15);
  return out;
}

export function lineArt(l: Float32Array, w: number, h: number, o: LineOptions): Float32Array {
  return finishInk(dogInk(l, w, h, o.detail), w, h, o.weight, o.cleanup);
}

/** Ink from an AI line drawing (white paper, dark lines; 0–1). */
export function inkFromDrawing(drawing: Float32Array): Float32Array {
  const ink = new Float32Array(drawing.length);
  for (let i = 0; i < drawing.length; i++) {
    const v = 1 - drawing[i];
    // Make weak gray marks lighter and strong marks darker.
    ink[i] = v < 0.08 ? 0 : Math.min(1, Math.pow((v - 0.08) / 0.92, 0.8) * 1.1);
  }
  return ink;
}
