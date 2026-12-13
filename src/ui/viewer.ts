import type { GuideSettings } from '../settings';
import { h } from './dom';

export type Tool = 'move' | 'eyedropper' | 'crop' | 'measure';

/** A line in image pixels. */
export interface Line {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function lineLength(l: Line): number {
  return Math.hypot(l.x2 - l.x1, l.y2 - l.y1);
}

/** Angle of a line from the horizontal, 0° to 180°, counter-clockwise. */
export function lineAngle(l: Line): number {
  let a = (Math.atan2(-(l.y2 - l.y1), l.x2 - l.x1) * 180) / Math.PI;
  if (a < 0) a += 180;
  if (a >= 180) a -= 180;
  return a;
}

export interface DrawingOverlay {
  canvas: HTMLCanvasElement;
  opacity: number;
  blend: 'normal' | 'difference';
  /** Percent, 100 = same size as the reference. */
  scale: number;
  /** Percent of the image size. */
  dx: number;
  dy: number;
}

const SVG = 'http://www.w3.org/2000/svg';

/** A picked color, shown as a numbered marker on the image. */
export interface Marker {
  x: number;
  y: number;
  label: string;
  color: string;
  selected: boolean;
}

type Seg = [number, number, number, number];

/** The number of grid columns for the cell mode. */
export function gridColumns(g: GuideSettings, w: number, h: number): number {
  const rows = Math.max(1, g.rows);
  if (g.cellMode === 'fill') return rows;
  if (g.cellMode === 'square') return Math.max(1, w / (h / rows));
  return Math.max(1, g.cols);
}

/** Lines for the guides, in image pixels. "faint" lines are the subdivisions. */
export function guideLines(g: GuideSettings, w: number, h: number): { lines: Seg[]; dashed: Seg[]; faint: Seg[] } {
  const lines: Seg[] = [];
  const dashed: Seg[] = [];
  const faint: Seg[] = [];
  if (g.grid) {
    const rows = Math.max(1, g.rows);
    const ch = h / rows;
    const cols = gridColumns(g, w, h);
    const cw = g.cellMode === 'square' ? ch : w / cols;
    const sub = Math.max(1, Math.round(g.subdivisions ?? 1));
    for (let i = 1; i < rows * sub; i++) {
      const y = (i * ch) / sub;
      (i % sub === 0 ? lines : faint).push([0, y, w, y]);
    }
    for (let i = 1; (i * cw) / sub < w - 0.5; i++) {
      const x = (i * cw) / sub;
      (i % sub === 0 ? lines : faint).push([x, 0, x, h]);
    }
  }
  if (g.diagonals) {
    lines.push([0, 0, w, h]);
    lines.push([w, 0, 0, h]);
  }
  if (g.thirds) {
    for (const t of [1 / 3, 2 / 3]) {
      dashed.push([w * t, 0, w * t, h]);
      dashed.push([0, h * t, w, h * t]);
    }
  }
  if (g.center) {
    dashed.push([w / 2, 0, w / 2, h]);
    dashed.push([0, h / 2, w, h / 2]);
  }
  return { lines, dashed, faint };
}

export class Viewer {
  readonly stage = h('div', { class: 'stage' });
  readonly canvas = h('canvas', { class: 'output', 'aria-label': 'Study image' });
  private compareCanvas = h('canvas', { class: 'compare', 'aria-hidden': 'true' });
  private compareHandle = h('div', { class: 'compare-handle', role: 'slider', 'aria-label': 'Compare with the original', tabindex: '0' });
  private drawingCanvas = h('canvas', { class: 'drawing', 'aria-hidden': 'true' });
  private guides = document.createElementNS(SVG, 'svg');
  private cropBox = h('div', { class: 'crop-box', hidden: true });
  private measureSvg = document.createElementNS(SVG, 'svg');
  private markerSvg = document.createElementNS(SVG, 'svg');
  private loupe = h('canvas', { class: 'loupe', width: 132, height: 132, 'aria-hidden': 'true', hidden: true });
  /** Show a magnifier with the eyedropper. */
  loupeOn = true;
  /** Magnifier zoom: 2, 3 or 4. */
  loupeZoom = 3;
  /** Eyedropper sample size in pixels: 1, 3, 5 or 11. */
  sampleSize = 3;
  /** Crop shape (width / height), or null for a free crop. */
  private cropRatio: number | null = null;
  private measureLabel = h('div', { class: 'measure-label', hidden: true });
  measureLine: Line | null = null;
  unitLine: Line | null = null;
  private measureStart: { x: number; y: number } | null = null;
  private lastTap = { time: 0, x: 0, y: 0 };
  w = 0;
  h = 0;
  scale = 1;
  private tx = 0;
  private ty = 0;
  private fitted = true;
  tool: Tool = 'move';
  /** Space at the bottom for a bar (crop or measure), so the bar does not cover the image. */
  bottomInset = 0;
  comparePercent = 0;
  private crop = { x: 0, y: 0, w: 0, h: 0 };
  private pointers = new Map<number, { x: number; y: number }>();
  private gesture: { kind: 'pan' | 'pinch' | 'measure' | 'probe'; startX: number; startY: number; tx: number; ty: number; dist: number; scale: number; moved: boolean } | null = null;

  onPick: (x: number, y: number, clientX: number, clientY: number) => void = () => {};
  onZoom: (scale: number) => void = () => {};
  onCompare: (percent: number) => void = () => {};
  /** Mouse moves over the image (only with the eyedropper). */
  onHover: (x: number, y: number) => void = () => {};
  /** A measure line is finished. */
  onMeasure: (line: Line) => void = () => {};
  /** Text for the measure label. */
  measureText: (line: Line) => string = (l) => `${Math.round(lineLength(l))} px`;

  constructor(readonly root: HTMLElement) {
    this.guides.setAttribute('class', 'guides');
    this.guides.setAttribute('aria-hidden', 'true');
    this.measureSvg.setAttribute('class', 'measure');
    this.measureSvg.setAttribute('aria-hidden', 'true');
    this.markerSvg.setAttribute('class', 'markers');
    this.markerSvg.setAttribute('aria-hidden', 'true');
    this.stage.append(this.canvas, this.drawingCanvas, this.compareCanvas, this.guides, this.markerSvg, this.measureSvg, this.measureLabel, this.compareHandle, this.cropBox);
    root.append(this.loupe);
    for (const pos of ['nw', 'ne', 'sw', 'se']) this.cropBox.append(h('span', { class: `crop-handle ${pos}`, 'data-pos': pos }));
    root.prepend(this.stage);
    this.drawingCanvas.hidden = true;
    this.setCompare(0);
    this.bindPointer();
    this.bindCompareHandle();
    this.bindCrop();
    new ResizeObserver(() => {
      if (this.fitted) this.fit();
    }).observe(root);
  }

  setImageSize(w: number, h: number, refit: boolean): void {
    const changed = w !== this.w || h !== this.h;
    this.w = w;
    this.h = h;
    for (const el of [this.canvas, this.compareCanvas]) {
      if (el.width !== w) el.width = w;
      if (el.height !== h) el.height = h;
    }
    this.stage.style.width = `${w}px`;
    this.stage.style.height = `${h}px`;
    for (const svg of [this.markerSvg]) {
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      svg.setAttribute('width', String(w));
      svg.setAttribute('height', String(h));
    }
    this.measureSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    this.measureSvg.setAttribute('width', String(w));
    this.measureSvg.setAttribute('height', String(h));
    this.guides.setAttribute('viewBox', `0 0 ${w} ${h}`);
    this.guides.setAttribute('width', String(w));
    this.guides.setAttribute('height', String(h));
    if (refit || changed) this.fit();
  }

  showResult(rgba: Uint8ClampedArray, w: number, h: number): void {
    if (w !== this.w || h !== this.h) this.setImageSize(w, h, true);
    const ctx = this.canvas.getContext('2d');
    ctx?.putImageData(new ImageData(new Uint8ClampedArray(rgba), w, h), 0, 0);
  }

  setOriginal(source: HTMLCanvasElement): void {
    this.compareCanvas.width = source.width;
    this.compareCanvas.height = source.height;
    this.compareCanvas.getContext('2d')?.drawImage(source, 0, 0);
  }

  setCompare(percent: number): void {
    this.comparePercent = Math.max(0, Math.min(100, percent));
    const on = this.comparePercent > 0;
    this.compareCanvas.hidden = !on;
    this.compareHandle.hidden = !on;
    this.compareCanvas.style.clipPath = `inset(0 ${100 - this.comparePercent}% 0 0)`;
    this.compareHandle.style.left = `${this.comparePercent}%`;
    this.compareHandle.setAttribute('aria-valuenow', String(Math.round(this.comparePercent)));
  }

  setDrawing(d: DrawingOverlay | null): void {
    if (!d) {
      this.drawingCanvas.hidden = true;
      return;
    }
    if (this.drawingCanvas.width !== d.canvas.width || this.drawingCanvas.height !== d.canvas.height) {
      this.drawingCanvas.width = d.canvas.width;
      this.drawingCanvas.height = d.canvas.height;
    }
    this.drawingCanvas.getContext('2d')?.drawImage(d.canvas, 0, 0);
    const fit = Math.min(this.w / d.canvas.width, this.h / d.canvas.height) * (d.scale / 100);
    const dw = d.canvas.width * fit;
    const dh = d.canvas.height * fit;
    Object.assign(this.drawingCanvas.style, {
      width: `${dw}px`,
      height: `${dh}px`,
      left: `${(this.w - dw) / 2 + (d.dx / 100) * this.w}px`,
      top: `${(this.h - dh) / 2 + (d.dy / 100) * this.h}px`,
      opacity: String(d.opacity / 100),
      mixBlendMode: d.blend,
    });
    this.drawingCanvas.hidden = false;
  }

  setGuides(g: GuideSettings): void {
    const { lines, dashed, faint } = guideLines(g, this.w, this.h);
    this.guides.replaceChildren();
    const style = g.lineStyle === 'dashed' ? '10 6' : g.lineStyle === 'dotted' ? '0.5 6' : '';
    const add = (l: Seg, dash: boolean, cls = '') => {
      const line = document.createElementNS(SVG, 'line');
      line.setAttribute('x1', String(l[0]));
      line.setAttribute('y1', String(l[1]));
      line.setAttribute('x2', String(l[2]));
      line.setAttribute('y2', String(l[3]));
      line.setAttribute('vector-effect', 'non-scaling-stroke');
      if (dash) line.setAttribute('stroke-dasharray', '6 5');
      else if (style) line.setAttribute('stroke-dasharray', style);
      if (cls) line.setAttribute('class', cls);
      this.guides.append(line);
    };
    faint.forEach((l) => add(l, false, 'faint'));
    lines.forEach((l) => add(l, false));
    dashed.forEach((l) => add(l, true));
    this.guides.style.stroke = g.color;
    this.guides.style.strokeWidth = `${g.width}px`;
    this.guides.style.opacity = String(g.opacity / 100);
  }

  /** Moves the image so an image point is in the middle of the view. */
  centerOn(x: number, y: number): void {
    const r = this.root.getBoundingClientRect();
    this.tx = r.width / 2 - x * this.scale;
    this.ty = r.height / 2 - y * this.scale;
    this.fitted = false;
    this.apply();
  }

  /** Makes the whole image fit in the view. */
  fit(): void {
    const r = this.root.getBoundingClientRect();
    if (!this.w || !r.width || !r.height) return;
    const pad = r.width < 500 ? 12 : 32;
    // Keep the image below the toolbar, so the toolbar does not cover the top of the image.
    const bar = this.root.querySelector<HTMLElement>('.toolbar');
    const barBottom = bar && bar.offsetParent !== null ? bar.offsetTop + bar.offsetHeight + 8 : 0;
    const top = Math.max(pad, barBottom);
    const bottom = Math.max(pad, this.bottomInset);
    this.scale = Math.min((r.width - pad * 2) / this.w, (r.height - top - bottom) / this.h);
    this.tx = (r.width - this.w * this.scale) / 2;
    this.ty = top + (r.height - top - bottom - this.h * this.scale) / 2;
    this.fitted = true;
    this.apply();
  }

  zoomBy(factor: number, cx?: number, cy?: number): void {
    const r = this.root.getBoundingClientRect();
    const px = cx ?? r.width / 2;
    const py = cy ?? r.height / 2;
    const next = Math.max(0.02, Math.min(32, this.scale * factor));
    const f = next / this.scale;
    this.tx = px - (px - this.tx) * f;
    this.ty = py - (py - this.ty) * f;
    this.scale = next;
    this.fitted = false;
    this.apply();
  }

  private apply(): void {
    this.stage.style.transform = `translate(${this.tx}px, ${this.ty}px) scale(${this.scale})`;
    this.stage.style.setProperty('--inv-scale', String(1 / this.scale));
    for (const dot of this.measureSvg.querySelectorAll('circle')) dot.setAttribute('r', String(4 / this.scale));
    this.onZoom(this.scale);
  }

  private clampToImage(p: { x: number; y: number }): { x: number; y: number } {
    return { x: Math.max(0, Math.min(this.w, p.x)), y: Math.max(0, Math.min(this.h, p.y)) };
  }

  /** Draws the measure line and the unit line. */
  drawMeasure(): void {
    this.measureSvg.replaceChildren();
    const add = (l: Line, cls: string) => {
      const line = document.createElementNS(SVG, 'line');
      line.setAttribute('x1', String(l.x1));
      line.setAttribute('y1', String(l.y1));
      line.setAttribute('x2', String(l.x2));
      line.setAttribute('y2', String(l.y2));
      line.setAttribute('vector-effect', 'non-scaling-stroke');
      line.setAttribute('class', cls);
      this.measureSvg.append(line);
      for (const [x, y] of [
        [l.x1, l.y1],
        [l.x2, l.y2],
      ]) {
        const dot = document.createElementNS(SVG, 'circle');
        dot.setAttribute('cx', String(x));
        dot.setAttribute('cy', String(y));
        dot.setAttribute('r', String(4 / this.scale));
        dot.setAttribute('class', cls);
        this.measureSvg.append(dot);
      }
    };
    if (this.unitLine) add(this.unitLine, 'unit');
    if (this.measureLine) add(this.measureLine, 'current');
    const l = this.measureLine;
    this.measureLabel.hidden = !l;
    if (l) {
      this.measureLabel.textContent = this.measureText(l);
      this.measureLabel.style.left = `${(l.x1 + l.x2) / 2}px`;
      this.measureLabel.style.top = `${(l.y1 + l.y2) / 2}px`;
    }
  }

  clearMeasure(all: boolean): void {
    this.measureLine = null;
    if (all) this.unitLine = null;
    this.drawMeasure();
  }

  /** Shows numbered markers for the picked colors. */
  setMarkers(markers: Marker[], numbers: boolean): void {
    this.markerSvg.replaceChildren();
    for (const m of markers) {
      const g = document.createElementNS(SVG, 'g');
      g.setAttribute('class', `marker${m.selected ? ' selected' : ''}`);
      g.style.transform = `translate(${m.x}px, ${m.y}px) scale(var(--inv-scale, 1))`;
      const ring = document.createElementNS(SVG, 'circle');
      ring.setAttribute('r', m.selected ? '13' : '10');
      ring.setAttribute('class', 'ring');
      const dot = document.createElementNS(SVG, 'circle');
      dot.setAttribute('r', m.selected ? '10' : '7.5');
      dot.setAttribute('fill', m.color);
      g.append(ring, dot);
      if (numbers) {
        const t = document.createElementNS(SVG, 'text');
        t.setAttribute('x', '13');
        t.setAttribute('y', '-11');
        t.textContent = m.label;
        g.append(t);
      }
      this.markerSvg.append(g);
    }
  }

  /** Draws the magnifier near a page point. */
  private showLoupe(clientX: number, clientY: number, touch: boolean): void {
    if (!this.loupeOn) return;
    const p = this.toImage(clientX, clientY);
    const size = this.loupe.width;
    const ctx = this.loupe.getContext('2d');
    if (!ctx) return;
    const zoom = this.scale * this.loupeZoom;
    const src = size / zoom;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#777';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(this.canvas, p.x - src / 2, p.y - src / 2, src, src, 0, 0, size, size);
    // The square shows the area that the eyedropper averages.
    const box = Math.max(3, this.sampleSize * zoom);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.strokeRect(size / 2 - box / 2, size / 2 - box / 2, box, box);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(size / 2 - box / 2, size / 2 - box / 2, box, box);
    const r = this.root.getBoundingClientRect();
    const x = clientX - r.left;
    const y = clientY - r.top;
    // On a touch screen, show the magnifier above the finger.
    const left = Math.max(4, Math.min(r.width - size - 4, x + (touch ? -size / 2 : 18)));
    const top = Math.max(4, Math.min(r.height - size - 4, y + (touch ? -size - 40 : 18)));
    this.loupe.style.left = `${left}px`;
    this.loupe.style.top = `${top}px`;
    this.loupe.hidden = false;
  }

  hideLoupe(): void {
    this.loupe.hidden = true;
  }

  /** Page point to image pixel. */
  toImage(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.root.getBoundingClientRect();
    return { x: (clientX - r.left - this.tx) / this.scale, y: (clientY - r.top - this.ty) / this.scale };
  }

  setTool(tool: Tool): void {
    this.tool = tool;
    this.root.dataset.tool = tool;
    if (tool !== 'eyedropper') this.hideLoupe();
  }

  private bindPointer(): void {
    const el = this.root;
    el.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('.crop-box, .compare-handle, .viewer-ui')) return;
      el.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.startGesture();
      if (this.tool === 'measure' && this.pointers.size === 1 && this.gesture) {
        this.gesture.kind = 'measure';
        this.measureStart = this.toImage(e.clientX, e.clientY);
      }
      // Eyedropper: a drag moves the magnifier (it does not move the image). Release to pick.
      if (this.tool === 'eyedropper' && this.pointers.size === 1 && this.gesture) {
        this.gesture.kind = 'probe';
        this.showLoupe(e.clientX, e.clientY, e.pointerType !== 'mouse');
        const p = this.toImage(e.clientX, e.clientY);
        this.onHover(p.x, p.y);
      }
      if (this.pointers.size > 1) this.hideLoupe();
    });
    el.addEventListener('pointermove', (e) => {
      if (!this.pointers.has(e.pointerId)) {
        if (this.tool === 'eyedropper' && e.pointerType === 'mouse' && e.buttons === 0) {
          const p = this.toImage(e.clientX, e.clientY);
          if (p.x >= 0 && p.y >= 0 && p.x < this.w && p.y < this.h) {
            this.onHover(p.x, p.y);
            this.showLoupe(e.clientX, e.clientY, false);
          } else this.hideLoupe();
        }
        return;
      }
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const g = this.gesture;
      if (!g) return;
      const pts = [...this.pointers.values()];
      const r = el.getBoundingClientRect();
      if (g.kind === 'probe') {
        this.showLoupe(e.clientX, e.clientY, e.pointerType !== 'mouse');
        const p = this.toImage(e.clientX, e.clientY);
        this.onHover(p.x, p.y);
        return;
      }
      if (g.kind === 'measure' && this.measureStart) {
        const p = this.clampToImage(this.toImage(e.clientX, e.clientY));
        this.measureLine = { x1: this.measureStart.x, y1: this.measureStart.y, x2: p.x, y2: p.y };
        this.drawMeasure();
        return;
      }
      if (g.kind === 'pan') {
        const dx = pts[0].x - g.startX;
        const dy = pts[0].y - g.startY;
        if (Math.abs(dx) + Math.abs(dy) > 4) g.moved = true;
        if (g.moved) {
          this.tx = g.tx + dx;
          this.ty = g.ty + dy;
          this.fitted = false;
          this.apply();
        }
      } else if (pts.length >= 2) {
        const mx = (pts[0].x + pts[1].x) / 2 - r.left;
        const my = (pts[0].y + pts[1].y) / 2 - r.top;
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const next = Math.max(0.02, Math.min(32, (g.scale * dist) / g.dist));
        const sx = g.startX - r.left;
        const sy = g.startY - r.top;
        // Keep the image point under the first middle point under the fingers.
        this.tx = mx - ((sx - g.tx) / g.scale) * next;
        this.ty = my - ((sy - g.ty) / g.scale) * next;
        this.scale = next;
        this.fitted = false;
        this.apply();
      }
    });
    const end = (e: PointerEvent) => {
      if (!this.pointers.has(e.pointerId)) return;
      const g = this.gesture;
      this.pointers.delete(e.pointerId);
      if (g && g.kind === 'measure') {
        this.measureStart = null;
        if (this.measureLine && lineLength(this.measureLine) > 3) this.onMeasure(this.measureLine);
      }
      if (g && g.kind === 'probe') {
        if (e.pointerType !== 'mouse') this.hideLoupe();
        if (e.type === 'pointerup') {
          const p = this.toImage(e.clientX, e.clientY);
          this.onPick(p.x, p.y, e.clientX, e.clientY);
        }
      }
      // Double-tap on a touch screen fits the image (a mouse uses the dblclick event).
      if (g && g.kind === 'pan' && !g.moved && e.type === 'pointerup' && e.pointerType === 'touch' && this.pointers.size === 0) {
        const now = performance.now();
        const near = Math.hypot(e.clientX - this.lastTap.x, e.clientY - this.lastTap.y) < 30;
        if (now - this.lastTap.time < 350 && near && this.tool === 'move') {
          this.fit();
          this.lastTap.time = 0;
        } else {
          this.lastTap = { time: now, x: e.clientX, y: e.clientY };
        }
      }
      this.startGesture();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse' && !this.pointers.size) this.hideLoupe();
    });
    el.addEventListener('pointercancel', end);
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const r = el.getBoundingClientRect();
        if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
          this.zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - r.left, e.clientY - r.top);
        } else {
          this.tx -= e.deltaX;
          this.fitted = false;
          this.apply();
        }
      },
      { passive: false },
    );
    el.addEventListener('dblclick', (e) => {
      if ((e.target as HTMLElement).closest('.viewer-ui, .crop-box')) return;
      this.fit();
    });
  }

  private startGesture(): void {
    const pts = [...this.pointers.values()];
    if (pts.length === 0) {
      this.gesture = null;
      return;
    }
    if (pts.length === 1) {
      this.gesture = { kind: 'pan', startX: pts[0].x, startY: pts[0].y, tx: this.tx, ty: this.ty, dist: 1, scale: this.scale, moved: false };
    } else {
      this.gesture = {
        kind: 'pinch',
        startX: (pts[0].x + pts[1].x) / 2,
        startY: (pts[0].y + pts[1].y) / 2,
        tx: this.tx,
        ty: this.ty,
        dist: Math.max(10, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)),
        scale: this.scale,
        moved: true,
      };
    }
  }

  private bindCompareHandle(): void {
    const handle = this.compareHandle;
    handle.addEventListener('pointerdown', (e) => {
      handle.setPointerCapture(e.pointerId);
      e.stopPropagation();
    });
    handle.addEventListener('pointermove', (e) => {
      if (!handle.hasPointerCapture(e.pointerId)) return;
      const p = this.toImage(e.clientX, e.clientY);
      const percent = Math.max(1, Math.min(100, (p.x / this.w) * 100));
      this.setCompare(percent);
      this.onCompare(percent);
    });
    handle.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowLeft' ? -5 : e.key === 'ArrowRight' ? 5 : 0;
      if (!step) return;
      e.preventDefault();
      const percent = Math.max(1, Math.min(100, this.comparePercent + step));
      this.setCompare(percent);
      this.onCompare(percent);
    });
  }

  // ---- Crop ----

  /** Starts a crop. ratio is width / height (for example 0.8 for 8 × 10 in portrait), or null for a free crop. */
  startCrop(ratio: number | null = null): void {
    this.setCropRatio(ratio);
    this.cropBox.hidden = false;
    this.setTool('crop');
  }

  /** Changes the crop shape. The box becomes the largest box of that shape, in the center. */
  setCropRatio(ratio: number | null): void {
    this.cropRatio = ratio && ratio > 0 ? ratio : null;
    const m = 0.84;
    let w = this.w * m;
    let h = this.h * m;
    if (this.cropRatio) {
      if (w / h > this.cropRatio) w = h * this.cropRatio;
      else h = w / this.cropRatio;
    }
    this.crop = { x: (this.w - w) / 2, y: (this.h - h) / 2, w, h };
    this.layoutCrop();
  }

  endCrop(): { x: number; y: number; w: number; h: number } | null {
    this.cropBox.hidden = true;
    this.setTool('move');
    if (this.crop.w < 8 || this.crop.h < 8) return null;
    return { x: this.crop.x / this.w, y: this.crop.y / this.h, w: this.crop.w / this.w, h: this.crop.h / this.h };
  }

  private layoutCrop(): void {
    Object.assign(this.cropBox.style, {
      left: `${this.crop.x}px`,
      top: `${this.crop.y}px`,
      width: `${this.crop.w}px`,
      height: `${this.crop.h}px`,
    });
  }

  private bindCrop(): void {
    let start: { px: number; py: number; crop: { x: number; y: number; w: number; h: number }; pos: string } | null = null;
    this.cropBox.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.cropBox.setPointerCapture(e.pointerId);
      const p = this.toImage(e.clientX, e.clientY);
      const pos = (e.target as HTMLElement).dataset.pos ?? 'move';
      start = { px: p.x, py: p.y, crop: { ...this.crop }, pos };
    });
    this.cropBox.addEventListener('pointermove', (e) => {
      if (!start || !this.cropBox.hasPointerCapture(e.pointerId)) return;
      const p = this.toImage(e.clientX, e.clientY);
      const dx = p.x - start.px;
      const dy = p.y - start.py;
      const c = { ...start.crop };
      const min = 16;
      if (start.pos === 'move') {
        c.x = Math.max(0, Math.min(this.w - c.w, c.x + dx));
        c.y = Math.max(0, Math.min(this.h - c.h, c.y + dy));
      } else {
        let x0 = c.x;
        let y0 = c.y;
        let x1 = c.x + c.w;
        let y1 = c.y + c.h;
        if (start.pos.includes('w')) x0 = Math.max(0, Math.min(x1 - min, x0 + dx));
        if (start.pos.includes('e')) x1 = Math.min(this.w, Math.max(x0 + min, x1 + dx));
        if (start.pos.includes('n')) y0 = Math.max(0, Math.min(y1 - min, y0 + dy));
        if (start.pos.includes('s')) y1 = Math.min(this.h, Math.max(y0 + min, y1 + dy));
        if (this.cropRatio) {
          // Keep the shape: the width sets the height. The opposite corner stays in place.
          const ratio = this.cropRatio;
          let w = x1 - x0;
          let hh = w / ratio;
          const maxH = start.pos.includes('n') ? c.y + c.h : this.h - c.y;
          if (hh > maxH) {
            hh = maxH;
            w = hh * ratio;
          }
          if (start.pos.includes('w')) x0 = x1 - w;
          else x1 = x0 + w;
          if (start.pos.includes('n')) y0 = c.y + c.h - hh;
          else y1 = c.y + hh;
          if (start.pos.includes('n')) y1 = c.y + c.h;
          else y0 = c.y;
        }
        Object.assign(c, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
      }
      this.crop = c;
      this.layoutCrop();
    });
    this.cropBox.addEventListener('pointerup', () => (start = null));
  }
}
