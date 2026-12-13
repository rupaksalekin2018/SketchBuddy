import type { GroupMethod, ToneStyle } from './filters/quantize';

export type View = 'photo' | 'values' | 'color' | 'sketch';
/** Color view: the photo (to pick colors), simple color shapes, or a warm and cool map. */
export type ColorMode = 'photo' | 'simplify' | 'temperature';
export type SimplifyMethod = 'clusters' | 'poster';
export type ColorEdges = 'off' | 'over' | 'only';
export type Colorize = 'off' | 'hue' | 'false';
export type SketchMode = 'lines' | 'shading' | 'linesValues' | 'shapes' | 'ai';
export type Paper = 'white' | 'toned';
export type OutlineColor = 'red' | 'black' | 'white' | 'blue';

/** Settings that change the picture. The image worker reads these. */
export interface RenderSettings {
  view: View;
  /** Photo view: show color (true) or grayscale (false). */
  color: boolean;
  /** 0–100. Blur, like squinting your eyes. */
  squint: number;
  /** −50 to 50. Makes the photo lighter or darker. */
  exposure: number;
  /** −50 to 50. Makes light and dark further apart or closer. */
  contrast: number;
  /** Stretches the values from black to white. */
  autoLevels: boolean;
  /** −50 to 50. Cooler or warmer colors. */
  warmth: number;
  /** −50 to 50. Grayer or stronger colors. */
  saturation: number;
  /** −50 to 50. Lighter or darker dark areas. */
  shadows: number;
  /** −50 to 50. Lighter or darker light areas. */
  highlights: number;
  colorMode: ColorMode;
  simplifyMethod: SimplifyMethod;
  /** 2–16 colors for simple colors. */
  colorCount: number;
  /** 0–100. Removes small color spots. */
  colorSimplify: number;
  colorEdges: ColorEdges;
  /** −50 to 50. Moves the point between warm and cool. */
  tempBalance: number;
  /** Highlight all areas close to this color. null is off. */
  matchColor: [number, number, number] | null;
  /** Color difference (ΔE) for the highlight. */
  matchTolerance: number;
  matchStyle: 'highlight' | 'outline';
  /** Values view: gray, the hue of the photo, or a different color for each tone. */
  colorize: Colorize;
  /** Splits for the "custom" method (0–1). */
  customCuts: number[];
  /** Notan: swap black and white. */
  notanInvert: boolean;
  /** Sketch view: white lines on black. */
  sketchInvert: boolean;
  /** 10–100. How dark the lines are. */
  lineDarkness: number;
  /** 2–10 tone groups. */
  levels: number;
  method: GroupMethod;
  /** Notan: 2 tones with a split you set. */
  notan: boolean;
  /** 0–100. Notan split point. */
  split: number;
  /** 0–100. Removes small shapes. */
  simplify: number;
  /** Lines around each tone shape. They show in the Values view and on the photo. */
  outlines: boolean;
  outlineColor: OutlineColor;
  /** Tone group to highlight. -1 is none. */
  highlight: number;
  dimOthers: boolean;
  toneStyle: ToneStyle;
  sketchMode: SketchMode;
  detail: number;
  weight: number;
  cleanup: number;
  softness: number;
  paper: Paper;
}

export const DEFAULT_RENDER: RenderSettings = {
  view: 'values',
  color: true,
  squint: 0,
  exposure: 0,
  contrast: 0,
  autoLevels: false,
  warmth: 0,
  saturation: 0,
  shadows: 0,
  highlights: 0,
  colorMode: 'photo',
  simplifyMethod: 'clusters',
  colorCount: 6,
  colorSimplify: 30,
  colorEdges: 'off',
  tempBalance: 0,
  matchColor: null,
  matchTolerance: 10,
  matchStyle: 'highlight',
  colorize: 'off',
  customCuts: [],
  notanInvert: false,
  sketchInvert: false,
  lineDarkness: 100,
  levels: 3,
  method: 'smart',
  notan: false,
  split: 50,
  simplify: 30,
  outlines: false,
  outlineColor: 'red',
  highlight: -1,
  dimOthers: false,
  toneStyle: 'scale',
  sketchMode: 'lines',
  detail: 50,
  weight: 25,
  cleanup: 40,
  softness: 50,
  paper: 'white',
};

/** Lines over the image. */
export interface GuideSettings {
  grid: boolean;
  rows: number;
  cols: number;
  /**
   * free: rows and columns are set one by one.
   * fill: the columns follow the rows, so the cells have the shape of the image.
   * square: the cells are square. The app sets the columns from the rows.
   */
  cellMode: 'free' | 'fill' | 'square';
  lineStyle: 'solid' | 'dashed' | 'dotted';
  /** 1 is off. 2, 3 or 4 divides each cell with faint lines. */
  subdivisions: number;
  diagonals: boolean;
  thirds: boolean;
  center: boolean;
  color: string;
  width: number;
  opacity: number;
}

export const DEFAULT_GUIDES: GuideSettings = {
  grid: false,
  rows: 4,
  cols: 4,
  cellMode: 'free',
  lineStyle: 'solid',
  subdivisions: 1,
  diagonals: false,
  thirds: false,
  center: false,
  color: '#ff3b30',
  width: 1.5,
  opacity: 80,
};

export const MIN_LEVELS = 2;
export const MAX_LEVELS = 10;
