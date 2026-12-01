import type { GroupMethod, ToneStyle } from './filters/quantize';

export type View = 'photo' | 'values' | 'sketch';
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
  /** Photo view: show only a few main colors. */
  simpleColors: boolean;
  /** 2–12 colors for simple colors. */
  colorCount: number;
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
  simpleColors: false,
  colorCount: 6,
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
  /** Square cells: the app works out the columns from the rows. */
  square: boolean;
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
  square: false,
  diagonals: false,
  thirds: false,
  center: false,
  color: '#ff3b30',
  width: 1.5,
  opacity: 80,
};

export const MIN_LEVELS = 2;
export const MAX_LEVELS = 10;
