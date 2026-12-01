import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { readFileSync } from 'node:fs';

/**
 * Makes sw.js (the service worker) at build time.
 * The service worker keeps the app files on the device, so the app works offline.
 * Large files (the AI model and the AI runtime) are saved only when the AI mode is used.
 */
function serviceWorker(): Plugin {
  return {
    name: 'sketch-buddy-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle).filter(
        (name) => !name.endsWith('.map') && !name.endsWith('.wasm') && !name.endsWith('.onnx'),
      );
      const precache = ['./', ...files, 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
      const version = `sb-${Date.now().toString(36)}`;
      const template = readFileSync(new URL('./src/sw-template.js', import.meta.url), 'utf8');
      const source = template
        .replace('__VERSION__', JSON.stringify(version))
        .replace('__PRECACHE__', JSON.stringify(precache));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [serviceWorker()],
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
