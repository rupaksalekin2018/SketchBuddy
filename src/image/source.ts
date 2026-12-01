/**
 * The photo and its edits (rotate, flip, crop).
 * The "working image" is the edited photo at a size that is fast to process.
 */

export const MAX_ORIGINAL = 3000;
export const MAX_WORKING = 1600;

/** Crop rectangle in parts of the image (0–1), after rotate and flip. */
export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Edits {
  /** 0, 90, 180 or 270 degrees, clockwise. */
  rotate: number;
  flipH: boolean;
  flipV: boolean;
  crop: Crop;
}

export const NO_EDITS: Edits = { rotate: 0, flipH: false, flipV: false, crop: { x: 0, y: 0, w: 1, h: 1 } };

export function newCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function context(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas is not available.');
  return ctx;
}

/** Loads a file (or blob) into a canvas. Very large photos become smaller. */
export async function loadBlob(blob: Blob): Promise<HTMLCanvasElement> {
  let bitmap: ImageBitmap | HTMLImageElement;
  try {
    bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch {
    bitmap = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('This file is not an image that the browser can open.'));
      img.src = URL.createObjectURL(blob);
    });
  }
  const w = bitmap.width;
  const h = bitmap.height;
  const s = Math.min(1, MAX_ORIGINAL / Math.max(w, h));
  const c = newCanvas(w * s, h * s);
  const ctx = context(c);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, c.width, c.height);
  if ('close' in bitmap) bitmap.close();
  return c;
}

/** Flips a crop rectangle with the image. */
export function flipCropH(c: Crop): Crop {
  return { ...c, x: 1 - c.x - c.w };
}
export function flipCropV(c: Crop): Crop {
  return { ...c, y: 1 - c.y - c.h };
}
/** Turns a crop rectangle 90° clockwise with the image. */
export function rotateCrop(c: Crop): Crop {
  return { x: 1 - c.y - c.h, y: c.x, w: c.h, h: c.w };
}
/** Puts a new crop (in parts of the current crop) inside the current crop. */
export function combineCrop(outer: Crop, inner: Crop): Crop {
  return { x: outer.x + inner.x * outer.w, y: outer.y + inner.y * outer.h, w: inner.w * outer.w, h: inner.h * outer.h };
}

/** Rotate 90° clockwise: rotate the image, and the flips and crop with it. */
export function rotateEdits(e: Edits): Edits {
  return { rotate: (e.rotate + 90) % 360, flipH: e.flipV, flipV: e.flipH, crop: rotateCrop(e.crop) };
}

/** Makes the working image from the original and the edits. */
export function makeWorking(original: HTMLCanvasElement, e: Edits, max = MAX_WORKING): HTMLCanvasElement {
  const turned = e.rotate % 180 !== 0;
  const fw = turned ? original.height : original.width;
  const fh = turned ? original.width : original.height;
  const full = newCanvas(fw, fh);
  const fctx = context(full);
  fctx.translate(fw / 2, fh / 2);
  fctx.scale(e.flipH ? -1 : 1, e.flipV ? -1 : 1);
  fctx.rotate((e.rotate * Math.PI) / 180);
  fctx.drawImage(original, -original.width / 2, -original.height / 2);

  const cx = e.crop.x * fw;
  const cy = e.crop.y * fh;
  const cw = Math.max(8, e.crop.w * fw);
  const ch = Math.max(8, e.crop.h * fh);
  const s = Math.min(1, max / Math.max(cw, ch));
  const out = newCanvas(cw * s, ch * s);
  const ctx = context(out);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(full, cx, cy, cw, ch, 0, 0, out.width, out.height);
  return out;
}

export function imageData(c: HTMLCanvasElement): ImageData {
  return context(c).getImageData(0, 0, c.width, c.height);
}

export function canvasToBlob(c: HTMLCanvasElement, type = 'image/png', quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make the file.'))), type, quality));
}

/** Makes the input for the AI model: size is a multiple of 8, long side = maxSide. */
export function aiInput(working: HTMLCanvasElement, maxSide: number): ImageData {
  const s = Math.min(1, maxSide / Math.max(working.width, working.height));
  const w = Math.max(8, Math.round((working.width * s) / 8) * 8);
  const h = Math.max(8, Math.round((working.height * s) / 8) * 8);
  const c = newCanvas(w, h);
  const ctx = context(c);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(working, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}

/** A sample still life (sphere, cube and shadows), drawn in code. It has no copyright. */
export function sampleImage(): HTMLCanvasElement {
  const W = 1200;
  const H = 900;
  const c = newCanvas(W, H);
  const ctx = context(c);
  // Wall
  const wall = ctx.createLinearGradient(0, 0, W, 0);
  wall.addColorStop(0, '#b9b2a6');
  wall.addColorStop(1, '#7d776d');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H * 0.58);
  // Table
  const table = ctx.createLinearGradient(0, H * 0.58, 0, H);
  table.addColorStop(0, '#8a6d4d');
  table.addColorStop(1, '#5e4630');
  ctx.fillStyle = table;
  ctx.fillRect(0, H * 0.58, W, H * 0.42);

  // Cast shadows (light comes from the upper left)
  const shadow = (x: number, y: number, rx: number, ry: number, a: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx);
    g.addColorStop(0, `rgba(25,18,10,${a})`);
    g.addColorStop(1, 'rgba(25,18,10,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  shadow(560, 705, 230, 60, 0.75);
  shadow(905, 690, 190, 55, 0.7);

  // Cube
  const cube = { x: 760, y: 470, s: 190, d: 80 };
  ctx.fillStyle = '#d8d2c8';
  ctx.beginPath();
  ctx.moveTo(cube.x, cube.y);
  ctx.lineTo(cube.x + cube.d, cube.y - cube.d * 0.55);
  ctx.lineTo(cube.x + cube.s + cube.d, cube.y - cube.d * 0.55);
  ctx.lineTo(cube.x + cube.s, cube.y);
  ctx.closePath();
  ctx.fill();
  const front = ctx.createLinearGradient(cube.x, 0, cube.x + cube.s, 0);
  front.addColorStop(0, '#b3ab9e');
  front.addColorStop(1, '#9d9588');
  ctx.fillStyle = front;
  ctx.fillRect(cube.x, cube.y, cube.s, cube.s);
  ctx.fillStyle = '#5f594f';
  ctx.beginPath();
  ctx.moveTo(cube.x + cube.s, cube.y);
  ctx.lineTo(cube.x + cube.s + cube.d, cube.y - cube.d * 0.55);
  ctx.lineTo(cube.x + cube.s + cube.d, cube.y + cube.s - cube.d * 0.55);
  ctx.lineTo(cube.x + cube.s, cube.y + cube.s);
  ctx.closePath();
  ctx.fill();

  // Sphere
  const sx = 470;
  const sy = 520;
  const r = 165;
  const ball = ctx.createRadialGradient(sx - r * 0.42, sy - r * 0.45, r * 0.05, sx, sy, r);
  ball.addColorStop(0, '#f4efe7');
  ball.addColorStop(0.35, '#cfc6b8');
  ball.addColorStop(0.75, '#6e665b');
  ball.addColorStop(0.92, '#4a443c');
  ball.addColorStop(1, '#6a6258');
  ctx.fillStyle = ball;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  return c;
}
