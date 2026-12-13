import { lightnessToGray, valuePercent } from './filters/color';
import type { ValuesInfo } from './pipeline';
import type { GuideSettings } from './settings';
import { canvasToBlob, newCanvas } from './image/source';
import { guideLines } from './ui/viewer';

/** Draws the guides on a 2D canvas (for export). */
export function drawGuides(ctx: CanvasRenderingContext2D, g: GuideSettings, w: number, h: number): void {
  const { lines, dashed, faint } = guideLines(g, w, h);
  if (!lines.length && !dashed.length && !faint.length) return;
  ctx.save();
  ctx.strokeStyle = g.color;
  ctx.globalAlpha = g.opacity / 100;
  ctx.lineWidth = Math.max(1, g.width * Math.max(1, Math.max(w, h) / 1000));
  const stroke = (l: [number, number, number, number]) => {
    ctx.beginPath();
    ctx.moveTo(l[0], l[1]);
    ctx.lineTo(l[2], l[3]);
    ctx.stroke();
  };
  ctx.lineCap = 'round';
  const style = g.lineStyle === 'dashed' ? [ctx.lineWidth * 6, ctx.lineWidth * 4] : g.lineStyle === 'dotted' ? [0.1, ctx.lineWidth * 4] : [];
  ctx.setLineDash(style);
  ctx.globalAlpha = (g.opacity / 100) * 0.45;
  faint.forEach(stroke);
  ctx.globalAlpha = g.opacity / 100;
  lines.forEach(stroke);
  ctx.setLineDash([ctx.lineWidth * 4, ctx.lineWidth * 3]);
  dashed.forEach(stroke);
  ctx.restore();
}

/** The current view as a new canvas, with or without guides. */
export function composeView(view: HTMLCanvasElement, guides: GuideSettings | null, footer: { text: string; swatches: string[] } | null = null): HTMLCanvasElement {
  const scale = Math.max(1, view.width / 900);
  const barH = footer ? Math.round((footer.swatches.length ? 52 : 30) * scale) : 0;
  const c = newCanvas(view.width, view.height + barH);
  const ctx = c.getContext('2d')!;
  ctx.drawImage(view, 0, 0);
  if (guides) drawGuides(ctx, guides, view.width, view.height);
  if (footer) {
    // A bar under the image with the settings (and the tones of a value study).
    ctx.fillStyle = '#f2f2f2';
    ctx.fillRect(0, view.height, c.width, barH);
    let y = view.height;
    if (footer.swatches.length) {
      const sw = c.width / footer.swatches.length;
      footer.swatches.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(i * sw, y, Math.ceil(sw), 22 * scale);
      });
      y += 22 * scale;
    }
    ctx.fillStyle = '#222';
    ctx.font = `${Math.round(13 * scale)}px system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(footer.text, 10 * scale, y + 15 * scale);
  }
  return c;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function downloadPng(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  downloadBlob(await canvasToBlob(canvas, 'image/png'), filename);
}

/** A one-page PDF: the study, the original, and the value scale. */
export async function downloadPrintSheet(opts: {
  study: HTMLCanvasElement;
  original: HTMLCanvasElement;
  values: ValuesInfo;
  title: string;
  viewName: string;
}): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const landscape = opts.study.width > opts.study.height * 1.15;
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const m = 12;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(opts.title, m, m + 4);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90);
  doc.text(`${opts.viewName} · ${new Date().toLocaleDateString()} · Made with Sketsi-kaveri`, m, m + 10);
  doc.setTextColor(0);

  // Main image
  const top = m + 15;
  const scaleH = 26;
  const boxW = pw - 2 * m;
  const boxH = ph - top - m - scaleH - 4;
  const s = Math.min(boxW / opts.study.width, boxH / opts.study.height);
  const iw = opts.study.width * s;
  const ih = opts.study.height * s;
  const jpeg = (c: HTMLCanvasElement) => c.toDataURL('image/jpeg', 0.92);
  doc.addImage(jpeg(opts.study), 'JPEG', m + (boxW - iw) / 2, top, iw, ih);
  doc.setDrawColor(160);
  doc.rect(m + (boxW - iw) / 2, top, iw, ih);

  // Value scale
  const y = ph - m - scaleH + 4;
  doc.setFontSize(9);
  doc.text('Value scale (0% = black, 100% = white)', m, y - 2);
  const n = opts.values.n;
  const thumbW = 40;
  const sw = Math.min(18, (pw - 2 * m - thumbW - 6) / n);
  opts.values.display.forEach((v, k) => {
    const g = lightnessToGray(v);
    doc.setFillColor(g, g, g);
    doc.rect(m + k * sw, y, sw, 10, 'FD');
    doc.setFontSize(7);
    doc.text(`${valuePercent(v)}%`, m + k * sw + 1, y + 14);
    doc.text(`${Math.round(opts.values.shares[k] * 100)}% area`, m + k * sw + 1, y + 18);
  });

  // Original (small)
  const os = Math.min(thumbW / opts.original.width, (scaleH - 2) / opts.original.height);
  const ow = opts.original.width * os;
  const oh = opts.original.height * os;
  doc.addImage(jpeg(opts.original), 'JPEG', pw - m - ow, ph - m - oh, ow, oh);

  doc.save(`sketsi-kaveri-print-sheet.pdf`);
}
