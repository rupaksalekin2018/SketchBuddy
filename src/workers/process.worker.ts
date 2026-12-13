/// <reference lib="webworker" />
import { extractColors, type ExtractMode } from '../filters/colorinfo';
import { resizeGray } from '../filters/resize';
import { Pipeline } from '../pipeline';
import type { RenderSettings } from '../settings';

/** Messages from the page to this worker. */
export type ProcessRequest =
  | { type: 'image'; id: number; w: number; h: number; buffer: ArrayBuffer }
  | { type: 'render'; id: number; settings: RenderSettings }
  | { type: 'probe'; id: number; x: number; y: number; size: number }
  | { type: 'extract'; id: number; n: number; mode: ExtractMode }
  | { type: 'palette'; id: number; k: number }
  | { type: 'ai'; id: number; data: Float32Array | null; w: number; h: number };

const scope = self as unknown as DedicatedWorkerGlobalScope;
let pipe: Pipeline | null = null;

scope.onmessage = (event: MessageEvent<ProcessRequest>) => {
  const m = event.data;
  try {
    switch (m.type) {
      case 'image':
        pipe = new Pipeline(new Uint8ClampedArray(m.buffer), m.w, m.h);
        scope.postMessage({ id: m.id, ok: true });
        break;
      case 'render': {
        if (!pipe) throw new Error('No image');
        const result = pipe.render(m.settings);
        scope.postMessage({ id: m.id, ok: true, result }, [result.rgba.buffer]);
        break;
      }
      case 'probe':
        scope.postMessage({ id: m.id, ok: true, result: pipe ? pipe.probe(m.x, m.y, m.size) : null });
        break;
      case 'extract':
        scope.postMessage({ id: m.id, ok: true, result: pipe ? extractColors(pipe.rgba, pipe.w, pipe.h, m.n, m.mode) : [] });
        break;
      case 'palette':
        scope.postMessage({ id: m.id, ok: true, result: pipe ? pipe.palette(m.k) : [] });
        break;
      case 'ai': {
        if (!pipe) throw new Error('No image');
        const drawing = m.data ? resizeGray(m.data, m.w, m.h, pipe.w, pipe.h) : null;
        pipe.setAiDrawing(drawing);
        scope.postMessage({ id: m.id, ok: true });
        break;
      }
    }
  } catch (error) {
    scope.postMessage({ id: m.id, ok: false, error: String(error) });
  }
};
