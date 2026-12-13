import { adjustImage } from './filters/adjust';
import { blurRgba, gaussianBlur, maxFilter } from './filters/blur';
import { colorGroups, posterGroups } from './filters/colorgroups';
import { lightnessToY, linearToSrgb, rgbToLab, srgbToLinear } from './filters/color';
import { temperatureColors, warmthMap } from './filters/temperature';
import { lightnessMap, lightnessToGray } from './filters/color';
import { dogInk, finishInk, inkFromDrawing, sizeScale } from './filters/lines';
import { mainColors, type Swatch } from './filters/palette';
import { bandEdges, removeSmallRegions } from './filters/regions';
import { bandStats, displayValues, histogram, quantize, thresholds } from './filters/quantize';
import type { OutlineColor, Paper, RenderSettings } from './settings';

export interface ValuesInfo {
  n: number;
  cuts: number[];
  /** Lightness (0–1) shown for each group. */
  display: number[];
  /** Part of the image in each group (0–1). */
  shares: number[];
  /** Mean real lightness of each group (0–1). */
  means: number[];
}

export interface RenderResult {
  w: number;
  h: number;
  rgba: Uint8ClampedArray;
  /** Histogram (100 bins) of the lightness that the view uses. */
  hist: Uint32Array;
  values: ValuesInfo;
  /** True if the AI mode is selected but there is no AI drawing yet. */
  needsAi: boolean;
  /** Color view with simple colors: the color groups, with their area. */
  colors: Swatch[] | null;
  /** Color view, warm and cool map: the part of the image that is warm and cool. */
  temperature: { warm: number; cool: number; middle: number } | null;
  /** Part of the image that matches the highlight color (0–1), or null if the highlight is off. */
  matchShare: number | null;
}

export interface Probe {
  lightness: number;
  band: number;
  r: number;
  g: number;
  b: number;
}

const PAPER: Record<Paper, [number, number, number]> = {
  white: [255, 255, 255],
  toned: [222, 213, 196],
};

const HIGHLIGHT: [number, number, number] = [47, 129, 247];
const GOLD: [number, number, number] = [255, 196, 0];
/** False colors for the tones, from dark to light. Each tone gets a clearly different color. */
const FALSE_COLORS: [number, number, number][] = [
  [40, 20, 90],
  [60, 60, 190],
  [30, 130, 220],
  [20, 175, 175],
  [40, 180, 90],
  [150, 205, 50],
  [245, 210, 40],
  [245, 140, 30],
  [225, 60, 50],
  [250, 245, 235],
];

/** True if the custom splits fit n tones: n − 1 values, in order, between 0 and 1. */
export function customCutsValid(cuts: number[] | undefined, n: number): cuts is number[] {
  if (!cuts || cuts.length !== n - 1) return false;
  for (let i = 0; i < cuts.length; i++) {
    if (!(cuts[i] > 0 && cuts[i] < 1)) return false;
    if (i > 0 && cuts[i] <= cuts[i - 1]) return false;
  }
  return true;
}

const LIN_TO_BYTE = new Uint8Array(4097);
for (let i = 0; i <= 4096; i++) LIN_TO_BYTE[i] = linearToSrgb(i / 4096);
const OUTLINE: Record<OutlineColor, [number, number, number]> = {
  red: [229, 40, 48],
  black: [0, 0, 0],
  white: [255, 255, 255],
  blue: [30, 110, 255],
};

/** Simple cache with a size limit. Image steps are slow, so we keep recent results. */
class Memo {
  private map = new Map<string, unknown>();
  constructor(private limit = 14) {}
  get<T>(key: string, make: () => T): T {
    if (this.map.has(key)) {
      const v = this.map.get(key) as T;
      this.map.delete(key);
      this.map.set(key, v);
      return v;
    }
    const v = make();
    this.map.set(key, v);
    while (this.map.size > this.limit) this.map.delete(this.map.keys().next().value as string);
    return v;
  }
  clear(): void {
    this.map.clear();
  }
}

export class Pipeline {
  readonly w: number;
  readonly h: number;
  /** The photo after the adjustments (exposure, contrast, auto levels). */
  rgba: Uint8ClampedArray;
  /** Lightness of the adjusted photo. */
  lightness: Float32Array;
  private readonly baseRgba: Uint8ClampedArray;
  private readonly baseLightness: Float32Array;
  private adjustKey = '0:0:false:0:0:0:0';
  private ai: Float32Array | null = null;
  private memo = new Memo();
  private lastBands: Uint8Array | null = null;

  constructor(rgba: Uint8ClampedArray, w: number, h: number) {
    this.w = w;
    this.h = h;
    this.rgba = this.baseRgba = rgba;
    this.lightness = this.baseLightness = lightnessMap(rgba, w, h);
  }

  /** Applies exposure, contrast and auto levels. The cache is cleared when they change. */
  private adjust(s: RenderSettings): void {
    const key = `${s.exposure}:${s.contrast}:${s.autoLevels}:${s.warmth}:${s.saturation}:${s.shadows}:${s.highlights}`;
    if (key === this.adjustKey) return;
    const out = adjustImage(this.baseRgba, this.baseLightness, {
      exposure: s.exposure,
      contrast: s.contrast,
      auto: s.autoLevels,
      warmth: s.warmth,
      saturation: s.saturation,
      shadows: s.shadows,
      highlights: s.highlights,
    });
    this.rgba = out.rgba;
    this.lightness = out.l;
    this.adjustKey = key;
    this.memo.clear();
  }

  /** Sets the AI line drawing (white paper = 1, ink = 0), already at image size. */
  setAiDrawing(drawing: Float32Array | null): void {
    this.ai = drawing;
    this.memo.clear();
  }

  hasAi(): boolean {
    return this.ai !== null;
  }

  private squintSigma(squint: number): number {
    const q = Math.max(0, Math.min(100, squint)) / 100;
    return Math.pow(q, 1.5) * Math.max(this.w, this.h) * 0.02;
  }

  private blurred(sigma: number): Float32Array {
    const key = `L:${sigma.toFixed(2)}`;
    return this.memo.get(key, () => gaussianBlur(this.lightness, this.w, this.h, sigma));
  }

  private bands(s: RenderSettings): { bands: Uint8Array; base: Float32Array; info: ValuesInfo; hist: Uint32Array } {
    const sq = this.squintSigma(s.squint);
    const pre = (Math.max(0, Math.min(100, s.simplify)) / 100) * Math.max(this.w, this.h) * 0.004;
    const base = this.blurred(sq);
    const work = pre > 0.3 ? this.blurred(Math.sqrt(sq * sq + pre * pre)) : base;
    const n = s.notan ? 2 : Math.max(2, Math.min(10, Math.round(s.levels)));
    const custom = s.method === 'custom' && customCutsValid(s.customCuts, n) ? s.customCuts : null;
    const method = s.method === 'custom' ? (custom ? 'custom' : 'smart') : s.method;
    const key = `B:${sq.toFixed(2)}:${pre.toFixed(2)}:${n}:${s.notan ? 'N' + s.split : method + (custom ? custom.join(',') : '')}:${s.simplify}`;
    const bands = this.memo.get(key, () => {
      const cuts = s.notan ? [Math.max(0.01, Math.min(0.99, s.split / 100))] : custom ? custom.slice() : thresholds(histogram(work), n, method);
      let b = quantize(work, cuts);
      const minArea = Math.round(Math.pow(s.simplify / 100, 2) * this.w * this.h * 0.003);
      if (minArea >= 2) b = removeSmallRegions(b, this.w, this.h, minArea, n);
      return { b, cuts };
    });
    const stats = this.memo.get(`S:${key}`, () => bandStats(bands.b, base, n));
    const hist = this.memo.get(`H:${sq.toFixed(2)}`, () => histogram(base, 100));
    return {
      bands: bands.b,
      base,
      hist,
      info: { n, cuts: bands.cuts, display: displayValues(n, s.toneStyle, stats.means), shares: stats.shares, means: stats.means },
    };
  }

  render(s: RenderSettings): RenderResult {
    const { w, h } = this;
    this.adjust(s);
    const values = this.bands(s);
    this.lastBands = values.bands;
    const result: RenderResult = {
      w,
      h,
      rgba: new Uint8ClampedArray(w * h * 4),
      hist: values.hist,
      values: values.info,
      needsAi: false,
      colors: null,
      temperature: null,
      matchShare: null,
    };
    const out = result.rgba;

    if (s.view === 'photo') {
      const sq = this.squintSigma(s.squint);
      if (s.color) {
        const src = this.memo.get(`RGB:${sq.toFixed(2)}`, () => blurRgba(this.rgba, w, h, sq));
        out.set(src);
        for (let i = 3; i < out.length; i += 4) out[i] = 255;
      } else {
        const l = values.base;
        for (let i = 0, j = 0; i < l.length; i++, j += 4) {
          const g = lightnessToGray(l[i]);
          out[j] = out[j + 1] = out[j + 2] = g;
          out[j + 3] = 255;
        }
      }
      if (s.matchColor) result.matchShare = this.drawMatch(out, s, null);
      // Outlines on the real photo: the tone shapes of the Values view.
      if (s.outlines) this.drawOutlines(out, values.bands, s.outlineColor);
      return result;
    }

    if (s.view === 'color') {
      const sq = this.squintSigma(s.squint);
      const src = this.memo.get(`RGB:${sq.toFixed(2)}`, () => blurRgba(this.rgba, w, h, sq));
      if (s.colorMode === 'simplify') {
        const k = Math.max(2, Math.min(16, Math.round(s.colorCount)));
        const amount = Math.max(0, Math.min(100, s.colorSimplify)) / 100;
        const groups = this.memo.get(`CG:${s.simplifyMethod}:${k}:${sq.toFixed(2)}:${s.colorSimplify}`, () => {
          // Smooth first, so the shapes are clean. Then remove small spots.
          const pre = amount * Math.max(w, h) * 0.004;
          const smooth = pre > 0.3 ? blurRgba(src, w, h, pre) : src;
          const minArea = Math.round(amount * amount * w * h * 0.003);
          return s.simplifyMethod === 'poster' ? posterGroups(smooth, w, h, 2 + Math.round(((k - 2) / 14) * 3), minArea) : colorGroups(smooth, w, h, k, minArea);
        });
        const map = groups.map;
        if (s.colorEdges === 'only') {
          out.fill(255);
        } else {
          for (let i = 0, j = 0; i < map.length; i++, j += 4) {
            const c = groups.swatches[map[i]];
            out[j] = c.r;
            out[j + 1] = c.g;
            out[j + 2] = c.b;
            out[j + 3] = 255;
          }
        }
        result.colors = groups.swatches.filter((c) => c.share > 0).sort((a, b) => b.share - a.share);
        if (s.matchColor && s.colorEdges !== 'only') result.matchShare = this.drawMatch(out, s, 'flat');
        if (s.colorEdges !== 'off') this.drawOutlines(out, map, s.colorEdges === 'only' ? 'black' : s.outlineColor);
        return result;
      }
      if (s.colorMode === 'temperature') {
        const smooth = (Math.max(0, Math.min(100, s.colorSimplify)) / 100) * Math.max(w, h) * 0.006;
        const warmth = this.memo.get(`W:${sq.toFixed(2)}:${smooth.toFixed(1)}`, () => gaussianBlur(warmthMap(src, w * h), w, h, smooth));
        result.temperature = temperatureColors(warmth, s.tempBalance, out);
        return result;
      }
      out.set(src);
      for (let i = 3; i < out.length; i += 4) out[i] = 255;
      if (s.matchColor) result.matchShare = this.drawMatch(out, s, src);
      return result;
    }

    if (s.view === 'values') {
      const n = values.info.n;
      let display = values.info.display;
      if (s.notan && s.notanInvert) display = display.slice().reverse();
      const grays = display.map((v) => lightnessToGray(v));
      const tones = display.map((v) => lightnessToY(v));
      const falseColors = display.map((_, k) => FALSE_COLORS[Math.round((n === 1 ? 0 : k / (n - 1)) * (FALSE_COLORS.length - 1))]);
      const b = values.bands;
      const src = this.rgba;
      const hl = s.highlight >= 0 && s.highlight < n ? s.highlight : -1;
      for (let i = 0, j = 0; i < b.length; i++, j += 4) {
        const g = grays[b[i]];
        let r = g;
        let gg = g;
        let bb = g;
        if (s.colorize === 'false') {
          [r, gg, bb] = falseColors[b[i]];
        } else if (s.colorize === 'hue') {
          // Keep the hue of the photo, at the value of the tone.
          const lr = srgbToLinear(src[j]);
          const lg = srgbToLinear(src[j + 1]);
          const lb = srgbToLinear(src[j + 2]);
          const y = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
          const target = tones[b[i]];
          if (y > 1e-4) {
            const k = target / y;
            const m = Math.max(lr, lg, lb) * k;
            // If a channel goes above white, mix toward gray so the value stays correct.
            const t = m > 1 ? Math.min(1, (m - 1) / Math.max(1e-4, m - target)) : 0;
            const ch = (c: number) => LIN_TO_BYTE[Math.round(Math.max(0, Math.min(1, c * k + (target - c * k) * t)) * 4096)];
            r = ch(lr);
            gg = ch(lg);
            bb = ch(lb);
          }
        }
        if (hl >= 0) {
          if (b[i] === hl) {
            r = Math.round(r * 0.3 + HIGHLIGHT[0] * 0.7);
            gg = Math.round(gg * 0.3 + HIGHLIGHT[1] * 0.7);
            bb = Math.round(bb * 0.3 + HIGHLIGHT[2] * 0.7);
          } else if (s.dimOthers) {
            r = Math.round(r * 0.35 + 128 * 0.65);
            gg = Math.round(gg * 0.35 + 128 * 0.65);
            bb = Math.round(bb * 0.35 + 128 * 0.65);
          }
        }
        out[j] = r;
        out[j + 1] = gg;
        out[j + 2] = bb;
        out[j + 3] = 255;
      }
      if (s.outlines) this.drawOutlines(out, b, s.outlineColor);
      return result;
    }

    // Sketch view
    let value = this.sketchValue(s);
    if (!value) {
      result.needsAi = true;
      const l = this.lightness;
      for (let i = 0, j = 0; i < l.length; i++, j += 4) {
        const g = Math.round(200 + lightnessToGray(l[i]) * 0.2);
        out[j] = out[j + 1] = out[j + 2] = g;
        out[j + 3] = 255;
      }
      return result;
    }
    if (s.lineDarkness < 100 && s.sketchMode !== 'shading' && s.sketchMode !== 'shapes') {
      // Lighter lines: move the dark parts toward the paper.
      // Copy first: the cache keeps the original lines.
      const d = Math.max(0.1, s.lineDarkness / 100);
      const lighter = new Float32Array(value.length);
      for (let i = 0; i < value.length; i++) lighter[i] = 1 - (1 - value[i]) * d;
      value = lighter;
    }
    const paper = PAPER[s.paper];
    const chalk = s.paper === 'toned' && (s.sketchMode === 'shading' || s.sketchMode === 'linesValues');
    const base = values.base;
    for (let i = 0, j = 0; i < value.length; i++, j += 4) {
      const g = lightnessToGray(value[i]) / 255;
      let r = paper[0] * g;
      let gg = paper[1] * g;
      let bb = paper[2] * g;
      if (chalk && value[i] > 0.96) {
        const a = Math.max(0, Math.min(1, (base[i] - 0.84) / 0.1)) * 0.9;
        r += (255 - r) * a;
        gg += (255 - gg) * a;
        bb += (255 - bb) * a;
      }
      out[j] = r;
      out[j + 1] = gg;
      out[j + 2] = bb;
      out[j + 3] = 255;
    }
    if (s.sketchInvert) for (let j = 0; j < out.length; j += 4) {
      out[j] = 255 - out[j];
      out[j + 1] = 255 - out[j + 1];
      out[j + 2] = 255 - out[j + 2];
    }
    return result;
  }

  /**
   * Highlights all pixels close to the match color.
   * "flat": the image has few colors (simple colors), so the app checks each color one time.
   * A source image: the app checks the color of each pixel of the source.
   * Returns the part of the image that matches.
   */
  private drawMatch(out: Uint8ClampedArray, s: RenderSettings, source: Uint8ClampedArray | 'flat' | null): number {
    const { w, h } = this;
    const n = w * h;
    const c = s.matchColor!;
    const t = rgbToLab(c[0], c[1], c[2]);
    const tol2 = Math.max(1, s.matchTolerance) ** 2;
    const mask = new Uint8Array(n);
    const cache = new Map<number, number>();
    const data = source === 'flat' ? out : source ?? this.rgba;
    let count = 0;
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const key = (data[j] << 16) | (data[j + 1] << 8) | data[j + 2];
      let m = cache.get(key);
      if (m === undefined) {
        const lab = rgbToLab(data[j], data[j + 1], data[j + 2]);
        m = (lab[0] - t[0]) ** 2 + (lab[1] - t[1]) ** 2 + (lab[2] - t[2]) ** 2 <= tol2 ? 1 : 0;
        if (cache.size < 300000) cache.set(key, m);
      }
      mask[i] = m;
      count += m;
    }
    if (s.matchStyle === 'outline') {
      let edges: Float32Array = new Float32Array(n);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const p = y * w + x;
          if ((x < w - 1 && mask[p] !== mask[p + 1]) || (y < h - 1 && mask[p] !== mask[p + w])) edges[p] = 1;
        }
      edges = maxFilter(edges, w, h, Math.max(1, Math.round(sizeScale(w, h) * 1.2)));
      for (let i = 0, j = 0; i < n; i++, j += 4) {
        if (edges[i] > 0) {
          out[j] = GOLD[0];
          out[j + 1] = GOLD[1];
          out[j + 2] = GOLD[2];
        }
      }
    } else {
      for (let i = 0, j = 0; i < n; i++, j += 4) {
        if (mask[i]) {
          out[j] = Math.round(out[j] * 0.45 + GOLD[0] * 0.55);
          out[j + 1] = Math.round(out[j + 1] * 0.45 + GOLD[1] * 0.55);
          out[j + 2] = Math.round(out[j + 2] * 0.45 + GOLD[2] * 0.55);
        } else {
          // Other areas become gray and darker, so the match stands out.
          const g = Math.round((0.299 * out[j] + 0.587 * out[j + 1] + 0.114 * out[j + 2]) * 0.55 + 35);
          out[j] = out[j + 1] = out[j + 2] = g;
        }
      }
    }
    return count / n;
  }

  private drawOutlines(out: Uint8ClampedArray, bands: Uint8Array, color: OutlineColor): void {
    const c = OUTLINE[color] ?? OUTLINE.red;
    const { w, h } = this;
    let edges = bandEdges(bands, w, h);
    // Lines must be easy to see, also on a busy photo.
    const r = Math.max(1, Math.round(sizeScale(w, h) * 1.2));
    edges = maxFilter(edges, w, h, r);
    for (let i = 0, j = 0; i < edges.length; i++, j += 4) {
      if (edges[i] > 0) {
        out[j] = c[0];
        out[j + 1] = c[1];
        out[j + 2] = c[2];
      }
    }
  }

  /** Lightness (0–1) of the sketch, or null if AI mode has no drawing yet. */
  private sketchValue(s: RenderSettings): Float32Array | null {
    const { w, h } = this;
    const sc = sizeScale(w, h);
    const lineKey = `${s.detail}:${s.weight}:${s.cleanup}`;
    switch (s.sketchMode) {
      case 'ai': {
        if (!this.ai) return null;
        const ai = this.ai;
        const ink = this.memo.get(`AI:${s.weight}:${s.cleanup}`, () => finishInk(inkFromDrawing(ai), w, h, s.weight, s.cleanup));
        return inkToValue(ink);
      }
      case 'lines': {
        const ink = this.memo.get(`LN:${lineKey}`, () => finishInk(dogInk(this.lightness, w, h, s.detail), w, h, s.weight, s.cleanup));
        return inkToValue(ink);
      }
      case 'linesValues': {
        const ink = this.memo.get(`LN:${lineKey}`, () => finishInk(dogInk(this.lightness, w, h, s.detail), w, h, s.weight, s.cleanup));
        return this.memo.get(`LV:${lineKey}:${s.softness}`, () => {
          const tone = this.toneMap(3, [0.58, 0.8, 1], 2.5 * sc, 0.002, (s.softness / 100) * 3 * sc);
          const v = new Float32Array(tone.length);
          for (let i = 0; i < v.length; i++) v[i] = tone[i] * (1 - ink[i] * 0.95);
          return v;
        });
      }
      case 'shapes': {
        return this.memo.get(`SH:${s.weight}:${s.softness}`, () => {
          const sigma = Math.max(this.w, this.h) * 0.009;
          const work = this.blurred(sigma);
          const cuts = thresholds(histogram(work), 3, 'smart');
          const bands = removeSmallRegions(quantize(work, cuts), w, h, Math.round(w * h * 0.005), 3, 3);
          const tones = [0.45, 0.74, 1];
          let edges = bandEdges(bands, w, h);
          const r = Math.max(1, Math.round((1 + (s.weight / 100) * 3) * sc));
          edges = gaussianBlur(maxFilter(edges, w, h, r), w, h, 0.6);
          let tone: Float32Array = new Float32Array(bands.length);
          for (let i = 0; i < tone.length; i++) tone[i] = tones[bands[i]];
          const soft = (s.softness / 100) * 3 * sc;
          if (soft > 0.3) tone = gaussianBlur(tone, w, h, soft);
          for (let i = 0; i < tone.length; i++) tone[i] = tone[i] * (1 - Math.min(1, edges[i]) * 0.8);
          return tone;
        });
      }
      case 'shading':
      default:
        return this.memo.get(`PS:${s.softness}:${s.detail}`, () => this.pencilShading(s.softness, s.detail));
    }
  }

  /** Flat tones from tone groups, with optional soft edges. */
  private toneMap(n: number, tones: number[], sigma: number, minShare: number, soft: number): Float32Array {
    const { w, h } = this;
    const work = this.blurred(sigma);
    const cuts = thresholds(histogram(work), n, 'smart');
    const bands = removeSmallRegions(quantize(work, cuts), w, h, Math.round(w * h * minShare), n);
    let tone: Float32Array = new Float32Array(bands.length);
    for (let i = 0; i < tone.length; i++) tone[i] = tones[bands[i]];
    if (soft > 0.3) tone = gaussianBlur(tone, w, h, soft);
    return tone;
  }

  /** A pencil-like value sketch: soft tones, light edge lines, and paper grain. */
  private pencilShading(softness: number, detail: number): Float32Array {
    const { w, h } = this;
    const sc = sizeScale(w, h);
    const soft = softness / 100;
    const tones = [0.3, 0.48, 0.64, 0.8, 1];
    const tone = this.toneMap(5, tones, 1.2 * sc, 0.0008, (0.6 + soft * 6) * sc);
    // Color dodge: lightness divided by blurred lightness gives pencil edge lines.
    const base = this.blurred(0.8 * sc);
    const wide = this.blurred((3 + (1 - detail / 100) * 6) * sc);
    const grain = hatchNoise(w, h, Math.max(2, Math.round(5 * sc)));
    const out = new Float32Array(w * h);
    for (let i = 0; i < out.length; i++) {
      const dodge = Math.min(1, base[i] / Math.max(0.03, wide[i]));
      const edge = Math.max(0, Math.min(1, 1 - (1 - dodge) * 1.8));
      let v = tone[i] * edge;
      v -= (grain[i] - 0.5) * 0.22 * (1 - v);
      out[i] = Math.max(0, Math.min(1, v));
    }
    return out;
  }

  /** Main colors of the image. */
  palette(k = 6): Swatch[] {
    return mainColors(this.rgba, this.w, this.h, k);
  }

  /** The value and the color at one point. size is the side of the square to average: 1, 3, 5 or 11 pixels. */
  probe(x: number, y: number, size = 3): Probe | null {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    if (xi < 0 || yi < 0 || xi >= this.w || yi >= this.h) return null;
    const half = Math.max(0, Math.floor(Math.max(1, size) / 2));
    // Average a small area, like a real eyedropper.
    let sum = 0;
    let count = 0;
    let r = 0;
    let g = 0;
    let b = 0;
    for (let dy = -half; dy <= half; dy++) {
      for (let dx = -half; dx <= half; dx++) {
        const xx = xi + dx;
        const yy = yi + dy;
        if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) continue;
        const p = yy * this.w + xx;
        sum += this.lightness[p];
        r += this.rgba[p * 4];
        g += this.rgba[p * 4 + 1];
        b += this.rgba[p * 4 + 2];
        count++;
      }
    }
    const p = yi * this.w + xi;
    return {
      lightness: sum / count,
      band: this.lastBands ? this.lastBands[p] : -1,
      r: Math.round(r / count),
      g: Math.round(g / count),
      b: Math.round(b / count),
    };
  }
}

function inkToValue(ink: Float32Array): Float32Array {
  const v = new Float32Array(ink.length);
  for (let i = 0; i < ink.length; i++) v[i] = 1 - Math.min(1, ink[i]) * 0.97;
  return v;
}

/** Noise stretched along a diagonal. It looks like pencil hatching. */
function hatchNoise(w: number, h: number, length: number): Float32Array {
  let s = 12345;
  const rand = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  const noise = new Float32Array(w * h);
  for (let i = 0; i < noise.length; i++) noise[i] = rand();
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      let c = 0;
      for (let k = -length; k <= length; k++) {
        const xx = x + k;
        const yy = y - k;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        acc += noise[yy * w + xx];
        c++;
      }
      // Stretch the contrast, because averaging makes the noise flat.
      out[y * w + x] = 0.5 + (acc / c - 0.5) * Math.sqrt(c) * 0.5;
    }
  }
  return out;
}
