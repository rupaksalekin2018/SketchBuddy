import { describe, expect, it } from 'vitest';
import { rgbToLab } from '../src/filters/color';
import { colorName, compareColors, deltaE2000, extractColors, formatCode, formatValue, labToRgb, warmthOfLab, type Rgb } from '../src/filters/colorinfo';
import { adjustAdvice, findRecipes, mixPaints, PAINT_BY_ID, PAINTS, PALETTE_PRESETS, wholeParts } from '../src/filters/mixing';

const paint = (id: string) => PAINT_BY_ID.get(id)!;
const lab = (rgb: Rgb) => rgbToLab(rgb[0], rgb[1], rgb[2]);

describe('color information', () => {
  it('computes CIEDE2000 like the published test data', () => {
    // Sharma, Wu and Dalal (2005), test pairs 1 and 7.
    expect(deltaE2000([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 3);
    expect(deltaE2000([50, 0, 0], [50, -1, 2])).toBeCloseTo(2.3669, 3);
    expect(deltaE2000([60, 10, 10], [60, 10, 10])).toBe(0);
  });
  it('turns LAB back into the same RGB', () => {
    for (const c of [[200, 40, 30], [20, 120, 200], [128, 128, 128]] as Rgb[]) {
      const back = labToRgb(...lab(c));
      back.forEach((v, i) => expect(Math.abs(v - c[i])).toBeLessThanOrEqual(1));
    }
  });
  it('finds warm and cool colors', () => {
    expect(warmthOfLab(lab([230, 120, 30]))).toBeGreaterThan(0.5);
    expect(warmthOfLab(lab([30, 90, 220]))).toBeLessThan(-0.4);
    expect(Math.abs(warmthOfLab(lab([128, 128, 128])))).toBeLessThan(0.05);
  });
  it('gives plain color names', () => {
    expect(colorName([0, 0, 0])).toBe('Black');
    expect(colorName([255, 255, 255])).toBe('White');
    expect(colorName([200, 30, 30])).toMatch(/red/);
    expect(colorName([30, 60, 200])).toMatch(/blue/);
    expect(colorName([110, 70, 40])).toMatch(/brown/i);
  });
  it('formats codes and value scales', () => {
    expect(formatCode([255, 0, 0], 'hex')).toBe('#FF0000');
    expect(formatCode([255, 0, 0], 'rgb')).toBe('RGB 255, 0, 0');
    expect(formatValue(0.5, 'percent')).toBe('50%');
    expect(formatValue(0, '10-dark')).toBe('1/10');
    expect(formatValue(1, '10-light')).toBe('1/10');
    expect(formatValue(0.5, 'munsell')).toBe('N5.0');
  });
  it('compares 2 colors in words', () => {
    const words = compareColors([100, 100, 100], [180, 140, 90]).join(' ');
    expect(words).toContain('lighter');
    expect(words).toContain('Warmer');
  });
  it('extracts dominant, range and accent colors', () => {
    const w = 40;
    const h = 20;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      const x = i % w;
      const c = x < 20 ? [20, 20, 20] : x < 38 ? [230, 230, 230] : [230, 20, 20];
      rgba.set([...c, 255], i * 4);
    }
    const dominant = extractColors(rgba, w, h, 2, 'dominant');
    expect(dominant[0].share).toBeGreaterThanOrEqual(dominant[1].share);
    const range = extractColors(rgba, w, h, 3, 'range');
    expect(range[0].lightness).toBeLessThan(range[2].lightness);
    const accents = extractColors(rgba, w, h, 1, 'accents');
    expect(accents[0].r).toBeGreaterThan(150);
    expect(accents[0].g).toBeLessThan(100);
    expect(accents[0].x).toBeGreaterThan(37);
  });
});

describe('paint mixing', () => {
  it('white and black make a gray', () => {
    const g = mixPaints([
      { paint: paint('titanium-white'), amount: 1 },
      { paint: paint('ivory-black'), amount: 1 },
    ]);
    expect(Math.abs(g[0] - g[1])).toBeLessThan(8);
    expect(g[0]).toBeGreaterThan(30);
    expect(g[0]).toBeLessThan(200);
  });
  it('blue and yellow make a green (like real paint)', () => {
    const g = mixPaints([
      { paint: paint('ultramarine'), amount: 1 },
      { paint: paint('cad-yellow-light'), amount: 1 },
    ]);
    expect(g[1]).toBeGreaterThan(g[0]);
    expect(g[1]).toBeGreaterThan(g[2]);
  });
  it('finds a paint color with that paint', () => {
    const palette = PALETTE_PRESETS[0].paints.map(paint);
    const recipes = findRecipes(paint('ultramarine').rgb, palette);
    expect(recipes[0].deltaE).toBeLessThan(1);
    expect(recipes[0].parts.map((p) => p.paint.id)).toContain('ultramarine');
  });
  it('mixes a light skin tone close with the portrait palette', () => {
    const palette = PALETTE_PRESETS.find((p) => p.id === 'portrait')!.paints.map(paint);
    const recipes = findRecipes([224, 180, 150], palette);
    expect(recipes[0].deltaE).toBeLessThan(5);
    expect(recipes[0].parts.some((p) => p.paint.id === 'titanium-white')).toBe(true);
    // Alternatives use fewer paints than the main recipe.
    for (const r of recipes.slice(1)) expect(r.parts.length).toBeLessThan(recipes[0].parts.length);
  });
  it('makes simple whole parts', () => {
    expect(wholeParts([0.75, 0.25])).toEqual([3, 1]);
    expect(wholeParts([0.5, 0.5])).toEqual([1, 1]);
  });
  it('tells you what to add to a mix that is too dark', () => {
    const palette = PALETTE_PRESETS[0].paints.map(paint);
    const advice = adjustAdvice([90, 90, 90], [170, 170, 170], palette);
    expect(advice.add?.paint.id).toBe('titanium-white');
    expect(advice.differences.join(' ')).toContain('darker');
  });
  it('has unique paint ids', () => {
    expect(new Set(PAINTS.map((p) => p.id)).size).toBe(PAINTS.length);
    for (const preset of PALETTE_PRESETS) for (const id of preset.paints) expect(PAINT_BY_ID.has(id), id).toBe(true);
  });
});
