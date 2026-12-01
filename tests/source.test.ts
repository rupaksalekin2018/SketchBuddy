import { describe, expect, it } from 'vitest';
import { combineCrop, flipCropH, NO_EDITS, rotateEdits } from '../src/image/source';

describe('photo edits', () => {
  it('flips a crop with the image', () => {
    const c = flipCropH({ x: 0.1, y: 0.2, w: 0.3, h: 0.4 });
    expect(c.x).toBeCloseTo(0.6);
    expect(c.y).toBe(0.2);
  });
  it('turns a crop with the image (90° clockwise)', () => {
    const e = rotateEdits({ ...NO_EDITS, crop: { x: 0, y: 0, w: 0.5, h: 0.25 } });
    expect(e.rotate).toBe(90);
    expect(e.crop).toEqual({ x: 0.75, y: 0, w: 0.25, h: 0.5 });
  });
  it('four turns give the start edits', () => {
    let e = { ...NO_EDITS, flipH: true, crop: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 } };
    for (let i = 0; i < 4; i++) e = rotateEdits(e);
    expect(e.rotate).toBe(0);
    expect(e.flipH).toBe(true);
    expect(e.crop.x).toBeCloseTo(0.1);
    expect(e.crop.y).toBeCloseTo(0.2);
  });
  it('puts a new crop inside the old crop', () => {
    expect(combineCrop({ x: 0.5, y: 0.5, w: 0.5, h: 0.5 }, { x: 0.5, y: 0, w: 0.5, h: 1 })).toEqual({ x: 0.75, y: 0.5, w: 0.25, h: 0.5 });
  });
});
