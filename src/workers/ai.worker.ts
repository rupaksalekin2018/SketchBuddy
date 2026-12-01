/// <reference lib="webworker" />
/**
 * AI line art.
 * Model: "Informative Drawings" by Caroline Chan (MIT license),
 * ONNX version by Joseph Rocca. It runs on this device with ONNX Runtime Web.
 */
import * as ort from 'onnxruntime-web/wasm';

export type AiRequest = { type: 'run'; id: number; modelUrl: string; w: number; h: number; buffer: ArrayBuffer };

export type AiMessage =
  | { type: 'progress'; id: number; stage: 'download' | 'start' | 'run'; percent: number }
  | { type: 'done'; id: number; w: number; h: number; data: Float32Array }
  | { type: 'error'; id: number; message: string };

const scope = self as unknown as DedicatedWorkerGlobalScope;
ort.env.wasm.numThreads = scope.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;

let session: ort.InferenceSession | null = null;

async function download(url: string, id: number): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`Download failed (${response.status})`);
  const total = Number(response.headers.get('content-length')) || 17_193_338;
  const reader = response.body.getReader();
  const parts: Uint8Array[] = [];
  let loaded = 0;
  let last = -1;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    loaded += value.length;
    const percent = Math.min(100, Math.round((loaded / total) * 100));
    if (percent !== last) {
      last = percent;
      scope.postMessage({ type: 'progress', id, stage: 'download', percent } satisfies AiMessage);
    }
  }
  const bytes = new Uint8Array(loaded);
  let offset = 0;
  for (const p of parts) {
    bytes.set(p, offset);
    offset += p.length;
  }
  return bytes;
}

scope.onmessage = async (event: MessageEvent<AiRequest>) => {
  const m = event.data;
  try {
    if (!session) {
      const bytes = await download(m.modelUrl, m.id);
      scope.postMessage({ type: 'progress', id: m.id, stage: 'start', percent: 0 } satisfies AiMessage);
      session = await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
    }
    scope.postMessage({ type: 'progress', id: m.id, stage: 'run', percent: 0 } satisfies AiMessage);
    const { w, h } = m;
    const rgba = new Uint8ClampedArray(m.buffer);
    const plane = w * h;
    const input = new Float32Array(plane * 3);
    for (let i = 0; i < plane; i++) {
      input[i] = rgba[i * 4] / 255;
      input[plane + i] = rgba[i * 4 + 1] / 255;
      input[2 * plane + i] = rgba[i * 4 + 2] / 255;
    }
    const feeds: Record<string, ort.Tensor> = { [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, h, w]) };
    const results = await session.run(feeds);
    const out = results[session.outputNames[0]];
    const dims = out.dims as number[];
    const src = out.data as Float32Array;
    const data = new Float32Array(src.length);
    for (let i = 0; i < src.length; i++) data[i] = Math.max(0, Math.min(1, src[i]));
    scope.postMessage({ type: 'done', id: m.id, w: dims[3], h: dims[2], data } satisfies AiMessage, [data.buffer]);
  } catch (error) {
    scope.postMessage({ type: 'error', id: m.id, message: error instanceof Error ? error.message : String(error) } satisfies AiMessage);
  }
};
