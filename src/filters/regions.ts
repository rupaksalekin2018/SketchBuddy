/**
 * Region tools: find connected areas, remove small areas, find edges between areas.
 */

/**
 * Gives each pixel the number of its connected region (4-neighbours).
 * Pixels are in the same region if they have the same value and touch.
 */
export function labelRegions(map: Uint8Array, w: number, h: number): { labels: Int32Array; sizes: number[] } {
  const n = w * h;
  const labels = new Int32Array(n).fill(-1);
  const sizes: number[] = [];
  const stack = new Int32Array(n);
  for (let start = 0; start < n; start++) {
    if (labels[start] !== -1) continue;
    const id = sizes.length;
    const value = map[start];
    let top = 0;
    stack[top++] = start;
    labels[start] = id;
    let size = 0;
    while (top > 0) {
      const p = stack[--top];
      size++;
      const x = p % w;
      if (x > 0 && labels[p - 1] === -1 && map[p - 1] === value) {
        labels[p - 1] = id;
        stack[top++] = p - 1;
      }
      if (x < w - 1 && labels[p + 1] === -1 && map[p + 1] === value) {
        labels[p + 1] = id;
        stack[top++] = p + 1;
      }
      if (p >= w && labels[p - w] === -1 && map[p - w] === value) {
        labels[p - w] = id;
        stack[top++] = p - w;
      }
      if (p < n - w && labels[p + w] === -1 && map[p + w] === value) {
        labels[p + w] = id;
        stack[top++] = p + w;
      }
    }
    sizes.push(size);
  }
  return { labels, sizes };
}

/**
 * Merges regions smaller than minArea into the neighbour value they touch most.
 * This makes clean, simple shapes. Returns a new map.
 */
export function removeSmallRegions(map: Uint8Array, w: number, h: number, minArea: number, levels: number, passes = 2): Uint8Array {
  let current = map.slice();
  if (minArea < 2) return current;
  for (let pass = 0; pass < passes; pass++) {
    const { labels, sizes } = labelRegions(current, w, h);
    const smallIndex = new Int32Array(sizes.length).fill(-1);
    let smallCount = 0;
    for (let i = 0; i < sizes.length; i++) if (sizes[i] < minArea) smallIndex[i] = smallCount++;
    if (smallCount === 0) break;
    const votes = new Float32Array(smallCount * levels);
    const n = w * h;
    for (let p = 0; p < n; p++) {
      const si = smallIndex[labels[p]];
      if (si < 0) continue;
      const x = p % w;
      const own = labels[p];
      const vote = (q: number) => {
        if (labels[q] !== own) votes[si * levels + current[q]] += sizes[labels[q]] >= minArea ? 2 : 1;
      };
      if (x > 0) vote(p - 1);
      if (x < w - 1) vote(p + 1);
      if (p >= w) vote(p - w);
      if (p < n - w) vote(p + w);
    }
    const target = new Int16Array(smallCount).fill(-1);
    for (let s = 0; s < smallCount; s++) {
      let best = -1;
      let bestVote = 0;
      for (let v = 0; v < levels; v++) {
        const c = votes[s * levels + v];
        if (c > bestVote) {
          bestVote = c;
          best = v;
        }
      }
      target[s] = best;
    }
    const next = current.slice();
    let changed = 0;
    for (let p = 0; p < n; p++) {
      const si = smallIndex[labels[p]];
      if (si >= 0 && target[si] >= 0) {
        next[p] = target[si];
        changed++;
      }
    }
    current = next;
    if (changed === 0) break;
  }
  return current;
}

/** Removes ink specks: connected ink areas (8-neighbours) smaller than minArea become 0. */
export function removeSmallInk(ink: Float32Array, w: number, h: number, minArea: number, cut = 0.35): Float32Array {
  const out = ink.slice();
  if (minArea < 2) return out;
  const n = w * h;
  const seen = new Uint8Array(n);
  const stack = new Int32Array(n);
  const members = new Int32Array(n);
  for (let start = 0; start < n; start++) {
    if (seen[start] || ink[start] < cut) continue;
    let top = 0;
    let count = 0;
    stack[top++] = start;
    seen[start] = 1;
    while (top > 0) {
      const p = stack[--top];
      members[count++] = p;
      const x = p % w;
      const y = (p - x) / w;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          const q = yy * w + xx;
          if (!seen[q] && ink[q] >= cut) {
            seen[q] = 1;
            stack[top++] = q;
          }
        }
      }
    }
    if (count < minArea) for (let i = 0; i < count; i++) out[members[i]] = 0;
  }
  return out;
}

/** 1 where a pixel's group differs from its right or lower neighbour. */
export function bandEdges(map: Uint8Array, w: number, h: number): Float32Array {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if ((x < w - 1 && map[p] !== map[p + 1]) || (y < h - 1 && map[p] !== map[p + w])) out[p] = 1;
    }
  }
  return out;
}
