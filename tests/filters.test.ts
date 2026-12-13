import { describe, expect, it } from 'vitest';
import { gaussianBlur, maxFilter } from '../src/filters/blur';
import { lightnessMap, lightnessToGray, rgbLightness, valuePercent } from '../src/filters/color';
import { dogInk, lineArt } from '../src/filters/lines';
import { mainColors } from '../src/filters/palette';
import { bandStats, displayValues, histogram, quantize, thresholds } from '../src/filters/quantize';
import { bandEdges, labelRegions, removeSmallInk, removeSmallRegions } from '../src/filters/regions';
import { Pipeline } from '../src/pipeline';
import { DEFAULT_RENDER } from '../src/settings';

/** A test image: left half dark gray, right half light gray, with a tiny dark dot. */
function testImage(w = 64, h = 48): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = x < w / 2 ? 40 : 220;
      const i = (y * w + x) * 4;
      rgba[i] = rgba[i + 1] = rgba[i + 2] = v;
      rgba[i + 3] = 255;
    }
  const dot = (10 * w + 50) * 4;
  rgba[dot] = rgba[dot + 1] = rgba[dot + 2] = 0;
  return rgba;
}

describe('color', () => {
  it('gives 0 for black and 1 for white', () => {
    expect(rgbLightness(0, 0, 0)).toBeCloseTo(0, 5);
    expect(rgbLightness(255, 255, 255)).toBeCloseTo(1, 3);
  });
  it('gives middle gray (L* 50) for sRGB 119', () => {
    expect(valuePercent(rgbLightness(119, 119, 119))).toBe(50);
  });
  it('turns lightness back into the same gray', () => {
    for (const g of [0, 30, 119, 200, 255]) expect(Math.abs(lightnessToGray(rgbLightness(g, g, g)) - g)).toBeLessThanOrEqual(1);
  });
  it('makes a lightness map of the right size', () => {
    expect(lightnessMap(testImage(), 64, 48).length).toBe(64 * 48);
  });
});

describe('blur', () => {
  it('keeps a flat image flat', () => {
    const src = new Float32Array(100).fill(0.5);
    for (const s of [1, 3, 8]) gaussianBlur(src, 10, 10, s).forEach((v) => expect(v).toBeCloseTo(0.5, 4));
  });
  it('spreads a single bright pixel', () => {
    const src = new Float32Array(25);
    src[12] = 1;
    const out = gaussianBlur(src, 5, 5, 1);
    expect(out[12]).toBeLessThan(1);
    expect(out[11]).toBeGreaterThan(0);
  });
  it('max filter grows a dot', () => {
    const src = new Float32Array(25);
    src[12] = 1;
    expect(maxFilter(src, 5, 5, 1).reduce((a, b) => a + b, 0)).toBe(9);
  });
});

describe('tone groups', () => {
  const l = new Float32Array([0.1, 0.1, 0.12, 0.5, 0.52, 0.9, 0.92, 0.95]);
  it('makes even splits', () => {
    expect(thresholds(histogram(l), 4, 'even')).toEqual([0.25, 0.5, 0.75]);
  });
  it('makes n-1 increasing splits for every method', () => {
    for (const m of ['smart', 'even', 'balanced'] as const) {
      const t = thresholds(histogram(l), 3, m);
      expect(t).toHaveLength(2);
      expect(t[0]).toBeLessThan(t[1]);
    }
  });
  it('smart method finds the 3 natural groups', () => {
    const bands = quantize(l, thresholds(histogram(l), 3, 'smart'));
    expect(Array.from(bands)).toEqual([0, 0, 0, 1, 1, 2, 2, 2]);
  });
  it('counts the share of each group', () => {
    const stats = bandStats(new Uint8Array([0, 0, 1, 1]), new Float32Array([0, 0.2, 0.8, 1]), 2);
    expect(stats.shares).toEqual([0.5, 0.5]);
    expect(stats.means[0]).toBeCloseTo(0.1);
  });
  it('shows a black-to-white scale', () => {
    expect(displayValues(3, 'scale', [])).toEqual([0, 0.5, 1]);
  });
});

describe('regions', () => {
  it('finds connected regions', () => {
    const map = new Uint8Array([0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 0, 0]);
    expect(labelRegions(map, 4, 3).sizes.sort()).toEqual([4, 8]);
  });
  it('removes a small region', () => {
    const map = new Uint8Array(25);
    map[12] = 1;
    expect(removeSmallRegions(map, 5, 5, 3, 2)[12]).toBe(0);
  });
  it('removes a small ink speck but keeps a long line', () => {
    const ink = new Float32Array(100);
    ink[5] = 1;
    for (let x = 0; x < 10; x++) ink[70 + x] = 1;
    const out = removeSmallInk(ink, 10, 10, 4);
    expect(out[5]).toBe(0);
    expect(out[75]).toBe(1);
  });
  it('finds edges between groups', () => {
    const edges = bandEdges(new Uint8Array([0, 1, 0, 1]), 2, 2);
    expect(edges[0]).toBe(1);
  });
});

describe('line art', () => {
  it('draws a line at the dark side of an edge and keeps flat areas clean', () => {
    const l = lightnessMap(testImage(), 64, 48);
    const ink = dogInk(l, 64, 48, 50);
    expect(ink[24 * 64 + 31]).toBeGreaterThan(0.2);
    expect(ink[24 * 64 + 5]).toBe(0);
    expect(ink[24 * 64 + 60]).toBe(0);
  });
  it('gives values from 0 to 1', () => {
    const out = lineArt(lightnessMap(testImage(), 64, 48), 64, 48, { detail: 50, weight: 50, cleanup: 50 });
    for (const v of out) expect(v >= 0 && v <= 1).toBe(true);
  });
});

describe('palette', () => {
  it('finds the two colors of a two-color image', () => {
    const swatches = mainColors(testImage(), 64, 48, 2);
    expect(swatches).toHaveLength(2);
    expect(swatches[0].lightness).toBeLessThan(swatches[1].lightness);
  });
});

describe('pipeline', () => {
  const p = new Pipeline(testImage(), 64, 48);
  it('renders every view and sketch mode', () => {
    for (const view of ['photo', 'values', 'sketch'] as const)
      for (const sketchMode of ['lines', 'shading', 'linesValues', 'shapes'] as const) {
        const r = p.render({ ...DEFAULT_RENDER, view, sketchMode });
        expect(r.rgba.length).toBe(64 * 48 * 4);
        expect(r.needsAi).toBe(false);
      }
  });
  it('asks for the AI drawing when AI mode has none', () => {
    expect(p.render({ ...DEFAULT_RENDER, view: 'sketch', sketchMode: 'ai' }).needsAi).toBe(true);
  });
  it('uses 2 groups in Notan mode', () => {
    const r = p.render({ ...DEFAULT_RENDER, notan: true, split: 50 });
    expect(r.values.n).toBe(2);
    expect(r.values.cuts).toEqual([0.5]);
  });
  it('reads the value at a point', () => {
    p.render({ ...DEFAULT_RENDER, levels: 2, simplify: 0 });
    const left = p.probe(5, 5)!;
    const right = p.probe(60, 40)!;
    expect(left.lightness).toBeLessThan(right.lightness);
    expect(left.band).toBe(0);
    expect(right.band).toBe(1);
    expect(p.probe(-1, 0)).toBeNull();
  });
});

describe('photo adjustments', () => {
  it('changes nothing with neutral settings', async () => {
    const { adjustImage } = await import('../src/filters/adjust');
    const rgba = testImage();
    const l = lightnessMap(rgba, 64, 48);
    expect(adjustImage(rgba, l, { exposure: 0, contrast: 0, auto: false }).rgba).toBe(rgba);
  });
  it('makes the photo lighter with more exposure', async () => {
    const { adjustImage } = await import('../src/filters/adjust');
    const rgba = testImage();
    const l = lightnessMap(rgba, 64, 48);
    const out = adjustImage(rgba, l, { exposure: 40, contrast: 0, auto: false });
    expect(out.l[0]).toBeGreaterThan(l[0]);
    expect(out.rgba[0]).toBeGreaterThan(rgba[0]);
  });
  it('auto levels stretch the values to black and white', async () => {
    const { adjustImage } = await import('../src/filters/adjust');
    const rgba = testImage();
    const l = lightnessMap(rgba, 64, 48);
    const out = adjustImage(rgba, l, { exposure: 0, contrast: 0, auto: true });
    expect(out.l[24 * 64 + 60]).toBeGreaterThan(0.95);
  });
});

describe('simple colors', () => {
  it('finds two color groups and covers the whole image', async () => {
    const { colorGroups } = await import('../src/filters/colorgroups');
    const g = colorGroups(testImage(), 64, 48, 2, 4);
    expect(g.swatches).toHaveLength(2);
    expect(g.swatches[0].share + g.swatches[1].share).toBeCloseTo(1);
    expect(g.map[24 * 64 + 5]).not.toBe(g.map[24 * 64 + 60]);
  });
  it('renders simple colors (clusters and poster) in the color view', () => {
    const p = new Pipeline(testImage(), 64, 48);
    const r = p.render({ ...DEFAULT_RENDER, view: 'color', colorMode: 'simplify', colorCount: 3 });
    expect(r.colors?.length).toBeGreaterThan(0);
    const poster = p.render({ ...DEFAULT_RENDER, view: 'color', colorMode: 'simplify', simplifyMethod: 'poster', colorCount: 2 });
    expect(poster.colors?.length).toBeGreaterThan(0);
  });
});

describe('outlines on the photo', () => {
  it('draws outlines in the photo view when they are on', () => {
    const p = new Pipeline(testImage(), 64, 48);
    const off = p.render({ ...DEFAULT_RENDER, view: 'photo', levels: 2, simplify: 0, outlines: false });
    const on = p.render({ ...DEFAULT_RENDER, view: 'photo', levels: 2, simplify: 0, outlines: true, outlineColor: 'blue' });
    // The edge between the dark half and the light half is near x = 31.
    const edge = (20 * 64 + 31) * 4;
    expect(Array.from(off.rgba.slice(edge, edge + 3))).not.toEqual([30, 110, 255]);
    expect(Array.from(on.rgba.slice(edge, edge + 3))).toEqual([30, 110, 255]);
    // Far from the edge, the photo does not change.
    const flat = (20 * 64 + 5) * 4;
    expect(on.rgba[flat]).toBe(off.rgba[flat]);
  });
});

/** A test image with a warm (orange) left half and a cool (blue) right half. */
function warmCoolImage(w = 40, h = 20): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) rgba.set(i % w < w / 2 ? [230, 120, 40, 255] : [40, 90, 220, 255], i * 4);
  return rgba;
}

describe('color view', () => {
  const p = new Pipeline(warmCoolImage(), 40, 20);
  it('maps warm and cool areas', () => {
    const r = p.render({ ...DEFAULT_RENDER, view: 'color', colorMode: 'temperature', colorSimplify: 0 });
    expect(r.temperature!.warm).toBeCloseTo(0.5, 1);
    expect(r.temperature!.cool).toBeCloseTo(0.5, 1);
    expect(r.rgba[0]).toBeGreaterThan(r.rgba[2]);
    const right = (10 * 40 + 35) * 4;
    expect(r.rgba[right + 2]).toBeGreaterThan(r.rgba[right]);
  });
  it('highlights the areas close to a color', () => {
    const r = p.render({ ...DEFAULT_RENDER, view: 'color', colorMode: 'photo', matchColor: [230, 120, 40], matchTolerance: 10 });
    expect(r.matchShare).toBeCloseTo(0.5, 1);
    const off = p.render({ ...DEFAULT_RENDER, view: 'color', colorMode: 'photo', matchColor: null });
    expect(off.matchShare).toBeNull();
  });
  it('makes the photo warmer and more saturated', async () => {
    const { adjustImage } = await import('../src/filters/adjust');
    const gray = new Uint8ClampedArray([128, 128, 128, 255]);
    const l = lightnessMap(gray, 1, 1);
    const warm = adjustImage(gray, l, { exposure: 0, contrast: 0, auto: false, warmth: 50 });
    expect(warm.rgba[0]).toBeGreaterThan(warm.rgba[2]);
    expect(Math.abs(warm.l[0] - l[0])).toBeLessThan(0.03);
  });
});

describe('values view options', () => {
  const p = new Pipeline(testImage(), 64, 48);
  it('gives each tone its own color with false color', () => {
    const r = p.render({ ...DEFAULT_RENDER, levels: 2, simplify: 0, colorize: 'false' });
    const a = Array.from(r.rgba.slice(0, 3));
    const b = Array.from(r.rgba.slice((24 * 64 + 60) * 4, (24 * 64 + 60) * 4 + 3));
    expect(a).not.toEqual(b);
    expect(new Set(a).size).toBeGreaterThan(1);
  });
  it('inverts the Notan', () => {
    const normal = p.render({ ...DEFAULT_RENDER, notan: true, split: 50, simplify: 0 });
    const inverted = p.render({ ...DEFAULT_RENDER, notan: true, split: 50, simplify: 0, notanInvert: true });
    expect(normal.rgba[0]).toBe(255 - inverted.rgba[0]);
  });
  it('uses custom splits when they fit the number of tones', () => {
    const r = p.render({ ...DEFAULT_RENDER, levels: 3, method: 'custom', customCuts: [0.2, 0.8], simplify: 0 });
    expect(r.values.cuts).toEqual([0.2, 0.8]);
    const bad = p.render({ ...DEFAULT_RENDER, levels: 3, method: 'custom', customCuts: [0.5], simplify: 0 });
    expect(bad.values.cuts).toHaveLength(2);
  });
  it('inverts the sketch', () => {
    const normal = p.render({ ...DEFAULT_RENDER, view: 'sketch', sketchMode: 'lines' });
    const inverted = p.render({ ...DEFAULT_RENDER, view: 'sketch', sketchMode: 'lines', sketchInvert: true });
    expect(normal.rgba[0] + inverted.rgba[0]).toBe(255);
  });
  it('makes lighter lines without a change to the cache', () => {
    const light = p.render({ ...DEFAULT_RENDER, view: 'sketch', sketchMode: 'lines', lineDarkness: 30 });
    const dark = p.render({ ...DEFAULT_RENDER, view: 'sketch', sketchMode: 'lines', lineDarkness: 100 });
    const edge = (24 * 64 + 31) * 4;
    expect(light.rgba[edge]).toBeGreaterThan(dark.rgba[edge]);
    const again = p.render({ ...DEFAULT_RENDER, view: 'sketch', sketchMode: 'lines', lineDarkness: 100 });
    expect(again.rgba[edge]).toBe(dark.rgba[edge]);
  });
  it('averages a larger area with a larger sample size', () => {
    p.render({ ...DEFAULT_RENDER });
    const small = p.probe(31, 24, 1)!;
    const large = p.probe(31, 24, 11)!;
    expect(small.lightness).not.toBeCloseTo(large.lightness, 2);
  });
});

describe('value key', () => {
  it('finds high, middle and low keys', async () => {
    const { valueKey } = await import('../src/filters/quantize');
    const make = (v: number) => {
      const h = new Uint32Array(100);
      h[Math.floor(v * 99)] = 1000;
      return h;
    };
    expect(valueKey(make(0.85)).key).toBe('high');
    expect(valueKey(make(0.15)).key).toBe('low');
    expect(valueKey(make(0.5)).key).toBe('middle');
  });
});
