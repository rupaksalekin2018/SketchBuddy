import type { GuideSettings, RenderSettings } from './settings';

/** One saved study in the Gallery. It stays on this device (IndexedDB). */
export interface Study {
  id: number;
  name: string;
  created: number;
  thumb: Blob;
  /** The edited photo. */
  image: Blob;
  render: RenderSettings;
  guides: GuideSettings;
  /** Picked colors with their markers (from version 1.3). */
  picked?: { id: number; rgb: [number, number, number]; x: number; y: number; name: string }[];
}

const DB = 'sketch-buddy';
const STORE = 'studies';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Storage is not available.'));
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => {
      db.close();
      resolve(req.result);
    };
    tx.onerror = () => reject(tx.error ?? new Error('Storage error.'));
  });
}

export const gallery = {
  save: (s: Study) => run('readwrite', (store) => store.put(s)),
  list: async (): Promise<Study[]> => (await run<Study[]>('readonly', (store) => store.getAll())).sort((a, b) => b.created - a.created),
  get: (id: number) => run<Study | undefined>('readonly', (store) => store.get(id)),
  remove: (id: number) => run('readwrite', (store) => store.delete(id)),
};

/** Small settings in localStorage. All calls are safe if storage is blocked. */
const PREFS = 'sketch-buddy:prefs';

export function loadPrefs<T extends object>(fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFS);
    if (!raw) return fallback;
    const saved = JSON.parse(raw) as Partial<T>;
    const out = { ...fallback };
    for (const key of Object.keys(fallback) as (keyof T)[]) {
      const f = fallback[key];
      const v = saved[key];
      if (v === undefined) continue;
      out[key] = (f && typeof f === 'object' && !Array.isArray(f) ? { ...f, ...v } : v) as T[keyof T];
    }
    return out;
  } catch {
    return fallback;
  }
}

export function savePrefs(value: object): void {
  try {
    localStorage.setItem(PREFS, JSON.stringify(value));
  } catch {
    /* Storage is blocked. The app still works. */
  }
}
