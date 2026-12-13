import type { ExtractMode } from './filters/colorinfo';
import type { Swatch } from './filters/palette';
import type { Probe, RenderResult } from './pipeline';
import type { RenderSettings } from './settings';
import type { AiMessage } from './workers/ai.worker';

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void };

/** Talks to the image worker. Only the newest render request runs, so the page stays fast. */
export class Engine {
  private worker = new Worker(new URL('./workers/process.worker.ts', import.meta.url), { type: 'module' });
  private nextId = 1;
  private pending = new Map<number, Pending>();
  private queued: RenderSettings | null = null;
  private busy = false;
  private hasImage = false;

  constructor(private onRender: (r: RenderResult) => void, private onError: (message: string) => void) {
    this.worker.onmessage = (e: MessageEvent<{ id: number; ok: boolean; result?: unknown; error?: string }>) => {
      const p = this.pending.get(e.data.id);
      if (!p) return;
      this.pending.delete(e.data.id);
      if (e.data.ok) p.resolve(e.data.result);
      else p.reject(new Error(e.data.error));
    };
  }

  private call<T>(message: Record<string, unknown>, transfer: Transferable[] = []): Promise<T> {
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
      this.worker.postMessage({ ...message, id }, transfer);
    });
  }

  async setImage(data: ImageData): Promise<void> {
    const copy = data.data.slice();
    await this.call({ type: 'image', w: data.width, h: data.height, buffer: copy.buffer }, [copy.buffer]);
    this.hasImage = true;
  }

  /** True when a newer render request waits. */
  get hasQueued(): boolean {
    return this.queued !== null;
  }

  render(settings: RenderSettings): void {
    this.queued = settings;
    if (!this.busy) void this.drain();
  }

  private async drain(): Promise<void> {
    this.busy = true;
    while (this.queued && this.hasImage) {
      const s = this.queued;
      this.queued = null;
      try {
        this.onRender(await this.call<RenderResult>({ type: 'render', settings: s }));
      } catch (e) {
        this.onError(String(e));
      }
    }
    this.busy = false;
  }

  probe(x: number, y: number, size = 3): Promise<Probe | null> {
    return this.call<Probe | null>({ type: 'probe', x, y, size });
  }

  /** Key colors of the photo, with a point where each color is. */
  extract(n: number, mode: ExtractMode): Promise<(Swatch & { x: number; y: number })[]> {
    return this.call({ type: 'extract', n, mode });
  }

  palette(k = 6): Promise<Swatch[]> {
    return this.call<Swatch[]>({ type: 'palette', k });
  }

  setAi(data: Float32Array | null, w: number, h: number): Promise<void> {
    return this.call<void>({ type: 'ai', data, w, h }, data ? [data.buffer] : []);
  }
}

/** Runs the AI model in its own worker. The model loads one time. */
export class AiEngine {
  private worker: Worker | null = null;
  private nextId = 1;

  run(
    image: ImageData,
    onProgress: (stage: 'download' | 'start' | 'run', percent: number) => void,
  ): Promise<{ data: Float32Array; w: number; h: number }> {
    if (!this.worker) this.worker = new Worker(new URL('./workers/ai.worker.ts', import.meta.url), { type: 'module' });
    const worker = this.worker;
    const id = this.nextId++;
    const modelUrl = new URL('models/line-art.onnx', document.baseURI).href;
    return new Promise((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<AiMessage>) => {
        const m = e.data;
        if (m.id !== id) return;
        if (m.type === 'progress') onProgress(m.stage, m.percent);
        else if (m.type === 'done') resolve({ data: m.data, w: m.w, h: m.h });
        else reject(new Error(m.message));
      };
      worker.onerror = (e) => reject(new Error(e.message || 'The AI worker stopped.'));
      const copy = image.data.slice();
      worker.postMessage({ type: 'run', id, modelUrl, w: image.width, h: image.height, buffer: copy.buffer }, [copy.buffer]);
    });
  }
}
