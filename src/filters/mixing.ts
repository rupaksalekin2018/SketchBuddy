/**
 * Paint mixing.
 *
 * The app mixes paints with the Kubelka-Munk model, used one time for each color channel.
 * This model acts like real pigments: blue and yellow make a dull green, and white makes a tint.
 * The paint colors are typical masstone colors. Real paints differ by brand, so all recipes are estimates.
 */
import { rgbToLab } from './color';
import { compareColors, deltaE2000, type Rgb } from './colorinfo';

export interface Paint {
  id: string;
  name: string;
  /** Pigment code, for example "PB29". */
  pigment: string;
  rgb: Rgb;
  /** Tinting strength. Strong paints (phthalos) change a mix more. */
  strength: number;
}

const P = (id: string, name: string, pigment: string, rgb: Rgb, strength = 1): Paint => ({ id, name, pigment, rgb, strength });

/** Common artist paints (oil and acrylic), with typical colors. */
export const PAINTS: Paint[] = [
  P('titanium-white', 'Titanium White', 'PW6', [249, 249, 246]),
  P('ivory-black', 'Ivory Black', 'PBk9', [38, 36, 35]),
  P('mars-black', 'Mars Black', 'PBk11', [30, 30, 31], 1.3),
  P('paynes-gray', "Payne's Gray", 'PB29 + PBk9', [52, 62, 74]),
  P('lemon-yellow', 'Lemon Yellow', 'PY175', [250, 232, 50]),
  P('cad-yellow-light', 'Cadmium Yellow Light', 'PY35', [255, 216, 0]),
  P('cad-yellow-medium', 'Cadmium Yellow Medium', 'PY35', [255, 186, 0]),
  P('hansa-yellow', 'Hansa Yellow Medium', 'PY74', [255, 200, 25], 0.9),
  P('naples-yellow', 'Naples Yellow', 'PW6 + PY42', [238, 206, 140], 0.7),
  P('yellow-ochre', 'Yellow Ochre', 'PY42', [196, 146, 62], 0.8),
  P('raw-sienna', 'Raw Sienna', 'PBr7', [183, 117, 45], 0.8),
  P('cad-orange', 'Cadmium Orange', 'PO20', [245, 120, 20]),
  P('cad-red-light', 'Cadmium Red Light', 'PR108', [226, 56, 36]),
  P('cad-red-medium', 'Cadmium Red Medium', 'PR108', [200, 36, 36]),
  P('pyrrole-red', 'Pyrrole Red', 'PR254', [214, 40, 38], 1.1),
  P('alizarin', 'Alizarin Crimson (Permanent)', 'PR177', [140, 22, 42], 1.2),
  P('quin-rose', 'Quinacridone Rose', 'PV19', [200, 40, 92], 1.1),
  P('quin-magenta', 'Quinacridone Magenta', 'PR122', [170, 32, 102], 1.4),
  P('venetian-red', 'Venetian Red', 'PR101', [150, 54, 40]),
  P('burnt-sienna', 'Burnt Sienna', 'PBr7', [138, 62, 32], 0.9),
  P('burnt-umber', 'Burnt Umber', 'PBr7', [82, 52, 36]),
  P('raw-umber', 'Raw Umber', 'PBr7', [96, 80, 60]),
  P('dioxazine-purple', 'Dioxazine Purple', 'PV23', [62, 22, 82], 1.8),
  P('ultramarine', 'Ultramarine Blue', 'PB29', [36, 46, 140]),
  P('cobalt-blue', 'Cobalt Blue', 'PB28', [10, 72, 170], 0.8),
  P('cerulean', 'Cerulean Blue', 'PB35', [42, 122, 190], 0.8),
  P('phthalo-blue', 'Phthalo Blue (Green Shade)', 'PB15:3', [0, 46, 96], 2.5),
  P('prussian-blue', 'Prussian Blue', 'PB27', [22, 40, 62], 2),
  P('phthalo-green', 'Phthalo Green (Blue Shade)', 'PG7', [0, 92, 72], 2.5),
  P('viridian', 'Viridian', 'PG18', [22, 110, 90], 0.9),
  P('chromium-green', 'Chromium Oxide Green', 'PG17', [96, 122, 72], 0.8),
  P('sap-green', 'Sap Green', 'PG36 + PY150', [62, 92, 32]),
];

export const PAINT_BY_ID = new Map(PAINTS.map((p) => [p.id, p]));

/** Ready-made palettes. */
export const PALETTE_PRESETS: { id: string; name: string; paints: string[] }[] = [
  { id: 'basic', name: 'Basic', paints: ['titanium-white', 'ivory-black', 'cad-yellow-medium', 'cad-red-medium', 'ultramarine'] },
  { id: 'zorn', name: 'Zorn (4 paints)', paints: ['titanium-white', 'yellow-ochre', 'cad-red-light', 'ivory-black'] },
  { id: 'portrait', name: 'Portrait', paints: ['titanium-white', 'yellow-ochre', 'cad-red-light', 'alizarin', 'burnt-sienna', 'burnt-umber', 'ultramarine'] },
  {
    id: 'split-primary',
    name: 'Split primary',
    paints: ['titanium-white', 'lemon-yellow', 'cad-yellow-medium', 'cad-red-light', 'alizarin', 'ultramarine', 'phthalo-blue'],
  },
  { id: 'triad', name: 'Primary triad', paints: ['titanium-white', 'hansa-yellow', 'quin-magenta', 'phthalo-blue'] },
  { id: 'earth', name: 'Earth colors', paints: ['titanium-white', 'yellow-ochre', 'burnt-sienna', 'burnt-umber', 'ivory-black'] },
];

// ---------- Kubelka-Munk ----------

const toLinear = (v: number) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
const toByte = (y: number) => {
  const c = Math.max(0, Math.min(1, y));
  return Math.round((c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 255);
};

/** Absorption to scattering ratio (K/S) for each channel of a color. */
export function ksOf(rgb: Rgb): [number, number, number] {
  return rgb.map((v) => {
    const r = Math.max(0.0015, Math.min(0.9985, toLinear(v)));
    return ((1 - r) * (1 - r)) / (2 * r);
  }) as [number, number, number];
}

function rgbOfKs(ks: number[]): Rgb {
  return ks.map((k) => toByte(1 + k - Math.sqrt(k * k + 2 * k))) as Rgb;
}

const KS = new Map(PAINTS.map((p) => [p.id, ksOf(p.rgb)]));

export interface Part {
  paint: Paint;
  /** Amount, in parts or as a fraction. Only the proportion matters. */
  amount: number;
}

/** The color of a mix of paints. */
export function mixPaints(parts: Part[]): Rgb {
  let total = 0;
  const ks = [0, 0, 0];
  for (const { paint, amount } of parts) {
    if (amount <= 0) continue;
    const k = KS.get(paint.id) ?? ksOf(paint.rgb);
    const weight = amount * paint.strength;
    total += weight;
    for (let c = 0; c < 3; c++) ks[c] += k[c] * weight;
  }
  if (total <= 0) return [255, 255, 255];
  return rgbOfKs(ks.map((v) => v / total));
}

// ---------- Recipes ----------

export interface Recipe {
  parts: Part[];
  /** The predicted color of the mix. */
  rgb: Rgb;
  /** CIEDE2000 difference to the target. */
  deltaE: number;
}

function evaluate(paints: Paint[], weights: number[], target: number[], fast = false): { rgb: Rgb; dE: number } {
  const rgb = mixPaints(paints.map((paint, i) => ({ paint, amount: weights[i] })));
  const lab = rgbToLab(rgb[0], rgb[1], rgb[2]);
  // The coarse search uses the fast CIE76 difference. The final result uses CIEDE2000.
  const dE = fast ? Math.hypot(lab[0] - target[0], lab[1] - target[1], lab[2] - target[2]) : deltaE2000(lab, target);
  return { rgb, dE };
}

/** Weight grid on a simplex: all lists of k weights (steps of 1/n) that add up to 1, each more than 0. */
function simplex(k: number, n: number): number[][] {
  const out: number[][] = [];
  const rec = (left: number, depth: number, acc: number[]) => {
    if (depth === k - 1) {
      if (left > 0) out.push([...acc, left / n]);
      return;
    }
    for (let i = 1; i < left; i++) rec(left - i, depth + 1, [...acc, i / n]);
  };
  if (k === 1) return [[1]];
  rec(n, 0, []);
  return out;
}

function combinations<T>(list: T[], k: number): T[][] {
  const out: T[][] = [];
  const rec = (start: number, acc: T[]) => {
    if (acc.length === k) {
      out.push(acc);
      return;
    }
    for (let i = start; i < list.length; i++) rec(i + 1, [...acc, list[i]]);
  };
  rec(0, []);
  return out;
}

/** Small local search to improve the weights of one recipe. */
function refine(paints: Paint[], weights: number[], target: number[]): { weights: number[]; rgb: Rgb; dE: number } {
  let w = weights.slice();
  let best = evaluate(paints, w, target);
  let step = 0.04;
  for (let iter = 0; iter < 60 && step > 0.002; iter++) {
    let improved = false;
    for (let i = 0; i < w.length; i++) {
      for (const dir of [1, -1]) {
        const next = w.slice();
        next[i] = Math.max(0.005, next[i] + dir * step);
        const sum = next.reduce((a, b) => a + b, 0);
        const norm = next.map((v) => v / sum);
        const r = evaluate(paints, norm, target);
        if (r.dE < best.dE - 1e-4) {
          best = r;
          w = norm;
          improved = true;
        }
      }
    }
    if (!improved) step /= 2;
  }
  return { weights: w, ...best };
}

export interface RecipeOptions {
  /** "all": closest match. "fewer": drop a paint if the difference is 1.5 ΔE or less. "fewest": 3 ΔE or less. */
  paintsPerRecipe: 'all' | 'fewer' | 'fewest';
  /** Recipes with fewer paints: "none", "close" (up to 5 ΔE worse), "wider" (up to 15 ΔE worse). */
  alternatives: 'none' | 'close' | 'wider';
}

export const DEFAULT_RECIPE_OPTIONS: RecipeOptions = { paintsPerRecipe: 'fewer', alternatives: 'close' };

/**
 * Recipes for a target color with the paints of a palette.
 * The first recipe is the main recipe. The next recipes use fewer paints (simpler, but less close).
 */
export function findRecipes(target: Rgb, palette: Paint[], options: RecipeOptions = DEFAULT_RECIPE_OPTIONS): Recipe[] {
  const t = rgbToLab(target[0], target[1], target[2]);
  const paints = palette.slice(0, 24);
  const maxK = Math.min(paints.length, paints.length <= 10 ? 4 : 3);
  const result: Recipe[] = [];
  for (let k = 1; k <= maxK; k++) {
    const grid = simplex(k, k <= 2 ? 40 : k === 3 ? 16 : 8);
    const candidates: { paints: Paint[]; weights: number[]; dE: number }[] = [];
    for (const combo of combinations(paints, k)) {
      let best: { weights: number[]; dE: number } | null = null;
      for (const weights of grid) {
        const r = evaluate(combo, weights, t, true);
        if (!best || r.dE < best.dE) best = { weights, dE: r.dE };
      }
      if (best) candidates.push({ paints: combo, ...best });
    }
    candidates.sort((a, b) => a.dE - b.dE);
    let top: Recipe | null = null;
    for (const c of candidates.slice(0, 4)) {
      const r = refine(c.paints, c.weights, t);
      if (!top || r.dE < top.deltaE) top = { parts: c.paints.map((paint, i) => ({ paint, amount: r.weights[i] })), rgb: r.rgb, deltaE: r.dE };
    }
    if (top) result.push(top);
  }
  if (!result.length) return [];
  // The main recipe: the fewest paints that are close enough to the closest match.
  const closest = Math.min(...result.map((r) => r.deltaE));
  const allow = options.paintsPerRecipe === 'fewest' ? 3 : options.paintsPerRecipe === 'fewer' ? 1.5 : 0.0001;
  const main = result.filter((r) => r.deltaE <= closest + allow).sort((a, b) => a.parts.length - b.parts.length)[0];
  const limit = options.alternatives === 'wider' ? 15 : options.alternatives === 'close' ? 5 : -1;
  const alternatives = result
    .filter((r) => r.parts.length < main.parts.length && r.deltaE <= main.deltaE + limit)
    .sort((a, b) => b.parts.length - a.parts.length);
  return [main, ...alternatives];
}

/** Simple whole-number parts, for example [3, 1]. Every paint gets at least 1 part. */
export function wholeParts(amounts: number[]): number[] {
  const sum = amounts.reduce((a, b) => a + b, 0);
  const f = amounts.map((a) => a / sum);
  let bestParts = f.map(() => 1);
  let bestErr = Infinity;
  for (let total = f.length; total <= 24; total++) {
    const parts = f.map((v) => Math.max(1, Math.round(v * total)));
    const s = parts.reduce((a, b) => a + b, 0);
    const err = parts.reduce((e, p, i) => e + Math.abs(p / s - f[i]), 0);
    if (err < bestErr - 0.02) {
      bestErr = err;
      bestParts = parts;
    }
  }
  return bestParts;
}

/** Steps to mix a recipe by eye. The largest amount comes first. */
export function mixingSteps(recipe: Recipe): string[] {
  const parts = wholeParts(recipe.parts.map((p) => p.amount));
  const order = recipe.parts.map((p, i) => ({ p, n: parts[i] })).sort((a, b) => b.n - a.n);
  const word = (n: number) => `${n} part${n === 1 ? '' : 's'}`;
  const steps = [`Start with ${word(order[0].n)} of ${order[0].p.paint.name}.`];
  for (const o of order.slice(1)) steps.push(`Add ${word(o.n)} of ${o.p.paint.name}. Add it a little at a time, and mix well.`);
  steps.push('Compare the mix with the target color. Then change the mix a little if necessary.');
  return steps;
}

/** Advice to bring a mixed color closer to the target. */
export function adjustAdvice(mix: Rgb, target: Rgb, palette: Paint[]): { differences: string[]; add: { paint: Paint; amount: number; deltaE: number } | null; deltaE: number } {
  const t = rgbToLab(target[0], target[1], target[2]);
  const now = deltaE2000(rgbToLab(mix[0], mix[1], mix[2]), t);
  const mixPaint: Paint = { id: '__mix', name: 'Your mix', pigment: '', rgb: mix, strength: 1 };
  let best: { paint: Paint; amount: number; deltaE: number } | null = null;
  for (const paint of palette) {
    for (const amount of [0.03, 0.06, 0.1, 0.2, 0.33]) {
      const rgb = mixPaints([
        { paint: mixPaint, amount: 1 - amount },
        { paint, amount },
      ]);
      const dE = deltaE2000(rgbToLab(rgb[0], rgb[1], rgb[2]), t);
      if (!best || dE < best.deltaE) best = { paint, amount, deltaE: dE };
    }
  }
  // Show the differences of the mix, compared to the target.
  const differences = compareColors(target, mix).map((s) => s.replace(/^/, 'Your mix: '));
  if (!best || best.deltaE > now - 0.5) return { differences, add: null, deltaE: now };
  return { differences, add: best, deltaE: now };
}

/** "1 part to 10 parts of your mix" style text for a small fraction. */
export function amountText(fraction: number): string {
  const ratio = Math.max(1, Math.round((1 - fraction) / fraction));
  return `about 1 part to ${ratio} parts of your mix`;
}
