/**
 * Pictures for the 12-month learning path.
 *
 * Each picture is a small SVG drawing, made in code. The app shows the SVG in the Learn window.
 * The unit test writes the same SVG to docs/images/path/, for docs/LEARNING-PATH.md.
 * All drawings are new drawings for Sketch Buddy. They do not copy other images.
 *
 * Keys: a stage id ("see") or a stage id and a practice id ("see/forms").
 * "intro" and "closing" are for the first and the last page.
 */

export interface PathFigure {
  /** Short text for screen readers and for the Markdown image. */
  alt: string;
  /** One or two sentences under the picture. */
  caption: string;
  svg: string;
}

// ---------- Colors and small helpers ----------

const PAPER = '#fbf9f4';
const INK = '#2b2b2b';
const PENCIL = '#9a9a9a';
const LABEL = '#3a3a3a';
const RED = '#c8312b';
const BLUE = '#2f6fd6';
const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";

const r1 = (n: number) => Math.round(n * 10) / 10;
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

type Anchor = 'start' | 'middle' | 'end';
function text(x: number, y: number, t: string, o: { size?: number; anchor?: Anchor; weight?: number; fill?: string; italic?: boolean } = {}): string {
  const a = [`x="${r1(x)}"`, `y="${r1(y)}"`, `font-size="${o.size ?? 13}"`, `fill="${o.fill ?? LABEL}"`];
  if (o.anchor && o.anchor !== 'start') a.push(`text-anchor="${o.anchor}"`);
  if (o.weight) a.push(`font-weight="${o.weight}"`);
  if (o.italic) a.push('font-style="italic"');
  return `<text ${a.join(' ')}>${esc(t)}</text>`;
}

const line = (x1: number, y1: number, x2: number, y2: number, stroke = INK, width = 1.6, extra = '') =>
  `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"${extra ? ` ${extra}` : ''}/>`;

const rect = (x: number, y: number, w: number, h: number, fill: string, extra = '') =>
  `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" fill="${fill}"${extra ? ` ${extra}` : ''}/>`;

/** A tick (good) or a cross (not good) in a circle. */
function mark(x: number, y: number, good: boolean): string {
  const c = good ? BLUE : RED;
  const sign = good ? `M${x - 5} ${y} L${x - 1.5} ${y + 4} L${x + 5.5} ${y - 4.5}` : `M${x - 4.5} ${y - 4.5} L${x + 4.5} ${y + 4.5} M${x + 4.5} ${y - 4.5} L${x - 4.5} ${y + 4.5}`;
  return `<circle cx="${x}" cy="${y}" r="10" fill="${c}"/><path d="${sign}" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
}

/** Mixes 2 hex colors. t = 0 gives a, t = 1 gives b. */
function mix(a: string, b: string, t: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

const gray = (v: number) => mix('#000000', '#ffffff', v);

/** Relative luminance (0 to 1) of a hex color. */
function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

/** Context for one picture: ids in the SVG must be unique on the page. */
class Fig {
  defs: string[] = [];
  readonly key: string;
  constructor(key: string) {
    this.key = key;
  }
  id(name: string): string {
    return `pa-${this.key.replace(/[^a-z0-9]/gi, '-')}-${name}`;
  }
  /** A watercolor look: soft, uneven edges and paper grain. */
  wash(): string {
    const id = this.id('wash');
    if (!this.defs.some((d) => d.includes(`"${id}"`)))
      this.defs.push(
        `<filter id="${id}" x="-6%" y="-6%" width="112%" height="112%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="3" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.55 0 0 0 0.62" result="ga"/><feComposite in="d" in2="ga" operator="in"/></filter>`,
      );
    return `filter="url(#${id})"`;
  }
  /** A hand-drawn look for lines. */
  pen(): string {
    const id = this.id('pen');
    if (!this.defs.some((d) => d.includes(`"${id}"`)))
      this.defs.push(`<filter id="${id}"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="11" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G"/></filter>`);
    return `filter="url(#${id})"`;
  }
  arrow(): string {
    const id = this.id('arrow');
    if (!this.defs.some((d) => d.includes(`"${id}"`)))
      this.defs.push(`<marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${LABEL}"/></marker>`);
    return `marker-end="url(#${id})"`;
  }
  /** An arrow from (x1, y1) to (x2, y2). With bend, the arrow is a curve. */
  arrowLine(x1: number, y1: number, x2: number, y2: number, bend = 0, stroke = LABEL): string {
    const mx = (x1 + x2) / 2 - (y2 - y1) * bend;
    const my = (y1 + y2) / 2 + (x2 - x1) * bend;
    return `<path d="M${r1(x1)} ${r1(y1)} Q${r1(mx)} ${r1(my)} ${r1(x2)} ${r1(y2)}" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round" ${this.arrow()}/>`;
  }
  gradient(name: string, stops: [number, string][], x2 = 1, y2 = 0): string {
    const id = this.id(name);
    this.defs.push(`<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`);
    return `url(#${id})`;
  }
  radial(name: string, cx: number, cy: number, r: number, stops: [number, string][]): string {
    const id = this.id(name);
    this.defs.push(`<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</radialGradient>`);
    return `url(#${id})`;
  }
  svg(w: number, h: number, alt: string, body: string): string {
    const title = this.id('title');
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-labelledby="${title}" font-family="${FONT}">`,
      `<title id="${title}">${esc(alt)}</title>`,
      this.defs.length ? `<defs>${this.defs.join('')}</defs>` : '',
      `<rect width="${w}" height="${h}" rx="14" fill="${PAPER}"/>`,
      body,
      '</svg>',
    ].join('\n');
  }
}

// ---------- 3D forms (simple projection) ----------

type V3 = [number, number, number];
interface View {
  yaw: number;
  pitch: number;
}

function project([x, y, z]: V3, v: View): [number, number, number] {
  const cy = Math.cos(v.yaw),
    sy = Math.sin(v.yaw),
    cp = Math.cos(v.pitch),
    sp = Math.sin(v.pitch);
  const x1 = x * cy + z * sy;
  const z1 = -x * sy + z * cy;
  const y2 = y * cp - z1 * sp;
  const z2 = y * sp + z1 * cp;
  return [x1, -y2, z2];
}

function circle3(r: number, y: number, n = 48): V3[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [r * Math.cos(a), y, r * Math.sin(a)] as V3;
  });
}

/** Draws an ellipse from 3D points. The front half is dark, the back half is light and dashed. */
function ring(pts: V3[], v: View, s: number, cx: number, cy: number, backVisible = false): string {
  const p = pts.map((q) => project(q, v));
  const front: string[] = [];
  const back: string[] = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length];
    const seg = `M${r1(cx + a[0] * s)} ${r1(cy + a[1] * s)} L${r1(cx + b[0] * s)} ${r1(cy + b[1] * s)}`;
    ((a[2] + b[2]) / 2 >= -0.001 || backVisible ? front : back).push(seg);
  }
  return (
    `<path d="${front.join(' ')}" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>` +
    (back.length ? `<path d="${back.join(' ')}" fill="none" stroke="${PENCIL}" stroke-width="1.1" stroke-dasharray="3 3"/>` : '')
  );
}

function edges(verts: V3[], pairs: [number, number][], v: View, s: number, cx: number, cy: number): string {
  const p = verts.map((q) => project(q, v));
  let hidden = 0;
  p.forEach((q, i) => {
    if (q[2] < p[hidden][2]) hidden = i;
  });
  return pairs
    .map(([a, b]) => {
      const back = a === hidden || b === hidden;
      return line(cx + p[a][0] * s, cy + p[a][1] * s, cx + p[b][0] * s, cy + p[b][1] * s, back ? PENCIL : INK, back ? 1.1 : 1.7, back ? 'stroke-dasharray="3 3"' : '');
    })
    .join('');
}

const FORMS = ['Sphere', 'Cube', 'Cylinder', 'Cone', 'Pyramid'] as const;

function drawForm(form: (typeof FORMS)[number], v: View, s: number, cx: number, cy: number): string {
  const P = (q: V3) => project(q, v);
  switch (form) {
    case 'Sphere': {
      const tilt: V3[] = circle3(1, 0).map(([x, , z]) => [x * 0.42, z, x * 0.9] as V3);
      return `<circle cx="${cx}" cy="${cy}" r="${s}" fill="none" stroke="${INK}" stroke-width="1.7"/>` + ring(circle3(1, 0), v, s, cx, cy) + ring(tilt, v, s, cx, cy);
    }
    case 'Cube': {
      const c: V3[] = [];
      for (const x of [-0.75, 0.75]) for (const y of [-0.75, 0.75]) for (const z of [-0.75, 0.75]) c.push([x, y, z]);
      const pairs: [number, number][] = [];
      for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) if ([0, 1, 2].filter((k) => c[a][k] !== c[b][k]).length === 1) pairs.push([a, b]);
      return edges(c, pairs, v, s, cx, cy);
    }
    case 'Cylinder': {
      const top = circle3(0.7, 0.85),
        bottom = circle3(0.7, -0.85);
      const pb = bottom.map(P),
        pt = top.map(P);
      let l = 0,
        r = 0;
      pb.forEach((q, i) => {
        if (q[0] < pb[l][0]) l = i;
        if (q[0] > pb[r][0]) r = i;
      });
      return ring(top, v, s, cx, cy, true) + ring(bottom, v, s, cx, cy) + [l, r].map((i) => line(cx + pt[i][0] * s, cy + pt[i][1] * s, cx + pb[i][0] * s, cy + pb[i][1] * s)).join('');
    }
    case 'Cone': {
      const base = circle3(0.8, -0.8);
      const apex = P([0, 1, 0]);
      const pb = base.map(P);
      let lo = 0,
        hi = 0;
      const ang = (q: number[]) => Math.atan2(q[0] - apex[0], q[1] - apex[1]);
      pb.forEach((q, i) => {
        if (ang(q) < ang(pb[lo])) lo = i;
        if (ang(q) > ang(pb[hi])) hi = i;
      });
      return ring(base, v, s, cx, cy) + [lo, hi].map((i) => line(cx + apex[0] * s, cy + apex[1] * s, cx + pb[i][0] * s, cy + pb[i][1] * s)).join('');
    }
    case 'Pyramid': {
      const c: V3[] = [
        [-0.8, -0.75, -0.8],
        [0.8, -0.75, -0.8],
        [0.8, -0.75, 0.8],
        [-0.8, -0.75, 0.8],
        [0, 0.95, 0],
      ];
      return edges(
        c,
        [
          [0, 1],
          [1, 2],
          [2, 3],
          [3, 0],
          [0, 4],
          [1, 4],
          [2, 4],
          [3, 4],
        ],
        v,
        s,
        cx,
        cy,
      );
    }
  }
}

/** A shaded sphere with the 5 parts of light. Light comes from the upper left. */
function shadedSphere(f: Fig, name: string, cx: number, cy: number, r: number, light: string, dark: string, shadow: string): string {
  const fill = f.radial(name, 0.36, 0.32, 0.78, [
    [0, mix(light, '#ffffff', 0.85)],
    [0.12, light],
    [0.55, mix(light, dark, 0.45)],
    [0.82, dark],
    [0.93, mix(dark, light, 0.32)],
    [1, mix(dark, light, 0.42)],
  ]);
  const cast = f.radial(`${name}-cast`, 0.35, 0.5, 0.65, [
    [0, shadow],
    [0.6, mix(shadow, PAPER, 0.35)],
    [1, PAPER],
  ]);
  return `<ellipse cx="${r1(cx + r * 0.55)}" cy="${r1(cy + r * 0.92)}" rx="${r1(r * 1.25)}" ry="${r1(r * 0.3)}" fill="${cast}"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
}

// ---------- A simple landscape (for composition and value pictures) ----------

interface ScenePalette {
  sky: string;
  hill: string;
  field: string;
  tree: string;
  trunk: string;
  wall: string;
  roof: string;
}

const SCENE_COLOR: ScenePalette = { sky: '#cfe0ee', hill: '#8ea6b9', field: '#b5c479', tree: '#4e6a35', trunk: '#5a4330', wall: '#efe5cf', roof: '#a04a30' };
const D = '#262626',
  L = '#f4f4f4',
  M = '#9c9c9c';
const SCENE_NOTAN: ScenePalette = { sky: L, hill: L, field: D, tree: D, trunk: D, wall: L, roof: D };
const SCENE_NOTAN_B: ScenePalette = { sky: D, hill: D, field: L, tree: D, trunk: D, wall: L, roof: L };
const SCENE_3: ScenePalette = { sky: L, hill: M, field: M, tree: D, trunk: D, wall: L, roof: D };
const SCENE_KEYS: Record<'High key' | 'Middle key' | 'Low key', ScenePalette> = {
  'High key': { sky: '#fbfbfb', hill: '#e0e0e0', field: '#d0d0d0', tree: '#a6a6a6', trunk: '#9a9a9a', wall: '#ffffff', roof: '#b3b3b3' },
  'Middle key': { sky: '#bdbdbd', hill: '#9a9a9a', field: '#878787', tree: '#505050', trunk: '#454545', wall: '#dadada', roof: '#666666' },
  'Low key': { sky: '#4a4a4a', hill: '#343434', field: '#262626', tree: '#121212', trunk: '#101010', wall: '#a0a0a0', roof: '#1a1a1a' },
};
/** About how much of the scene each part covers. */
const SCENE_AREA: Record<keyof ScenePalette, number> = { sky: 0.47, hill: 0.17, field: 0.27, tree: 0.06, trunk: 0.004, wall: 0.015, roof: 0.011 };

/** The scene in a 300 × 200 box. The house is on the left third and the tree is on the right third. */
function scene(p: ScenePalette): string {
  return [
    rect(0, 0, 300, 200, p.sky),
    `<path d="M0 118 C50 96 95 102 140 112 S230 84 300 102 L300 200 L0 200 Z" fill="${p.hill}"/>`,
    `<path d="M0 150 C80 136 160 141 300 128 L300 200 L0 200 Z" fill="${p.field}"/>`,
    rect(197, 116, 7, 36, p.trunk),
    `<circle cx="200" cy="100" r="22" fill="${p.tree}"/><circle cx="187" cy="113" r="15" fill="${p.tree}"/><circle cx="214" cy="113" r="15" fill="${p.tree}"/>`,
    rect(84, 128, 34, 22, p.wall),
    `<path d="M79 129 L101 111 L123 129 Z" fill="${p.roof}"/>`,
  ].join('');
}

/** The scene in a box on the page. crop is [x, y, w, h] in scene units. */
function sceneBox(p: ScenePalette, x: number, y: number, w: number, h: number, crop: [number, number, number, number] = [0, 0, 300, 200], border = true): string {
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${crop.join(' ')}" preserveAspectRatio="xMidYMid slice">${scene(p)}</svg>${border ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${INK}" stroke-width="1.2"/>` : ''}`;
}

/** A small histogram of the scene values: dark on the left, light on the right. */
function histogram(p: ScenePalette, x: number, y: number, w: number, h: number): string {
  const bins = new Array(10).fill(0);
  for (const k of Object.keys(SCENE_AREA) as (keyof ScenePalette)[]) {
    const v = Math.cbrt(luminance(p[k]));
    bins[Math.min(9, Math.floor(v * 10))] += SCENE_AREA[k];
  }
  const max = Math.max(...bins);
  const bw = w / 10;
  return (
    bins.map((b, i) => rect(x + i * bw + 1, y + h - (b / max) * h, bw - 2, (b / max) * h, gray(i / 9 * 0.85 + 0.05), `stroke="${INK}" stroke-width="0.6"`)).join('') +
    line(x, y + h + 0.5, x + w, y + h + 0.5, LABEL, 1) +
    text(x, y + h + 14, 'dark', { size: 10 }) +
    text(x + w, y + h + 14, 'light', { size: 10, anchor: 'end' })
  );
}

// ---------- The pictures ----------

type Maker = (f: Fig) => { alt: string; caption: string; w: number; h: number; body: string };

const MAKERS: Record<string, Maker> = {
  intro(f) {
    const stages: [string, string][] = [
      ['1–2', 'See and draw forms'],
      ['3–4', 'Value and washes'],
      ['5–6', 'Color'],
      ['7–8', 'Composition'],
      ['9–10', 'Master studies'],
      ['11–12', 'Basics again'],
    ];
    const w = 640,
      top = 46,
      bw = 96,
      gap = 8,
      x0 = 22;
    const icons = [
      (x: number, y: number) => drawForm('Cube', { yaw: 0.6, pitch: 0.45 }, 15, x, y),
      (x: number, y: number) => [0, 1, 2, 3, 4].map((i) => rect(x - 30 + i * 12, y - 8, 12, 16, gray(1 - i * 0.22), `stroke="${INK}" stroke-width="0.8"`)).join(''),
      (x: number, y: number) =>
        ['#d64a3a', '#e8a33a', '#e9d24a', '#5fa356', '#3f6fb5', '#7a4f9e']
          .map((c, i) => {
            const a = (i / 6) * Math.PI * 2;
            return `<circle cx="${r1(x + Math.cos(a) * 11)}" cy="${r1(y + Math.sin(a) * 11)}" r="7" fill="${c}" ${f.wash()}/>`;
          })
          .join(''),
      (x: number, y: number) =>
        rect(x - 24, y - 16, 48, 32, 'none', `stroke="${INK}" stroke-width="1.3"`) +
        [1, 2].map((k) => line(x - 24 + k * 16, y - 16, x - 24 + k * 16, y + 16, PENCIL, 0.9) + line(x - 24, y - 16 + (k * 32) / 3, x + 24, y - 16 + (k * 32) / 3, PENCIL, 0.9)).join('') +
        `<circle cx="${x + 8}" cy="${r1(y - 16 + 32 / 3)}" r="4" fill="${RED}"/>`,
      (x: number, y: number) => rect(x - 22, y - 17, 44, 34, '#7a5a35') + sceneBox(SCENE_COLOR, x - 18, y - 13, 36, 26, undefined, false),
      (x: number, y: number) =>
        `<path d="M${x + 16} ${y - 6} A17 15 0 1 0 ${x + 14} ${y + 9}" fill="none" stroke="${INK}" stroke-width="1.8" ${f.arrow()}/>` + drawForm('Cube', { yaw: 0.6, pitch: 0.45 }, 7, x, y + 1),
    ];
    let body = text(w / 2, 26, 'One year: 6 stages of 2 months', { size: 15, anchor: 'middle', weight: 600 });
    stages.forEach(([m, t], i) => {
      const x = x0 + i * (bw + gap);
      const shade = gray(0.97 - i * 0.035);
      body += `<rect x="${x}" y="${top}" width="${bw}" height="128" rx="10" fill="${shade}" stroke="${INK}" stroke-width="1.2"/>`;
      body += text(x + bw / 2, top + 20, `Months ${m}`, { size: 11.5, anchor: 'middle', fill: '#555' });
      body += icons[i](x + bw / 2, top + 60);
      const words = t.split(' ');
      const half = Math.ceil(words.length / 2);
      const lines = words.length > 2 ? [words.slice(0, half).join(' '), words.slice(half).join(' ')] : [t];
      lines.forEach((l, k) => (body += text(x + bw / 2, top + 100 + k * 15, l, { size: 12.5, anchor: 'middle', weight: 600 })));
      if (i < stages.length - 1) body += f.arrowLine(x + bw - 2, top + 60, x + bw + gap + 2, top + 60);
    });
    const y = top + 150;
    body += f.arrowLine(x0 + 5 * (bw + gap) + bw / 2, top + 130, x0 + bw / 2, top + 130, -0.08);
    body += text(w / 2, y + 26, 'Then start again: you see more each time.', { size: 12.5, anchor: 'middle', italic: true });
    return { alt: 'A timeline of 6 stages over 12 months. An arrow goes from the last stage back to the first stage.', caption: 'The path has 6 stages. After the last stage, you start again with more skill.', w, h: 238, body };
  },

  see(f) {
    const w = 640;
    let body = '';
    body += text(160, 26, 'A plate: what you know', { size: 13, anchor: 'middle', weight: 600 });
    body += `<g ${f.pen()}><circle cx="160" cy="105" r="52" fill="none" stroke="${INK}" stroke-width="1.8"/><circle cx="160" cy="105" r="34" fill="none" stroke="${PENCIL}" stroke-width="1.2"/></g>`;
    body += mark(222, 54, false);
    body += text(160, 182, 'A circle from the top.', { anchor: 'middle' });
    body += text(160, 200, 'But you do not see it from the top.', { anchor: 'middle', size: 12, fill: '#666' });
    body += text(470, 26, 'A plate: what you see', { size: 13, anchor: 'middle', weight: 600 });
    body += `<g ${f.pen()}><ellipse cx="470" cy="100" rx="78" ry="24" fill="none" stroke="${INK}" stroke-width="1.8"/><ellipse cx="470" cy="98" rx="52" ry="14" fill="none" stroke="${PENCIL}" stroke-width="1.2"/><path d="M392 100 Q394 112 410 116 L530 116 Q546 112 548 100" fill="none" stroke="${INK}" stroke-width="1.4"/></g>`;
    body += mark(564, 54, true);
    body += text(470, 150, 'An ellipse from the side.', { anchor: 'middle' });
    // round and pointed ends
    body += `<ellipse cx="410" cy="183" rx="30" ry="9" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
    body += mark(452, 183, true);
    body += `<path d="M500 183 Q530 172 560 183 Q530 194 500 183 Z" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
    body += mark(574, 183, false);
    body += text(470, 210, 'Ellipse ends are round, not pointed.', { anchor: 'middle', size: 12, fill: '#666' });
    return { alt: 'A plate drawn as a circle, marked wrong, and a plate drawn as an ellipse, marked correct.', caption: 'Draw what you see, not what you know. A plate seen from the side is an ellipse with round ends.', w, h: 224, body };
  },

  'see/forms'(f) {
    const w = 640,
      cell = 124;
    const views: View[] = [
      { yaw: 0.62, pitch: 0.38 },
      { yaw: 0.25, pitch: 0.85 },
    ];
    let body = `<g ${f.pen()}>`;
    views.forEach((v, row) =>
      FORMS.forEach((form, i) => {
        body += drawForm(form, v, 34, 20 + cell * i + cell / 2, 64 + row * 112);
      }),
    );
    body += '</g>';
    FORMS.forEach((form, i) => (body += text(20 + cell * i + cell / 2, 250, form, { anchor: 'middle', weight: 600 })));
    return {
      alt: 'A sphere, a cube, a cylinder, a cone and a pyramid, each drawn from 2 angles. Hidden lines are dashed.',
      caption: 'The 5 basic forms from 2 angles. Draw the hidden lines lightly. They help you see the form.',
      w,
      h: 266,
      body,
    };
  },

  'see/proportion'(f) {
    const w = 640;
    let body = '';
    // a mug
    const x = 210,
      y = 50,
      mw = 100,
      mh = 150;
    body += `<g ${f.pen()}>`;
    body += `<path d="M${x} ${y + 8} L${x} ${y + mh - 8} Q${x} ${y + mh} ${x + 14} ${y + mh} L${x + mw - 14} ${y + mh} Q${x + mw} ${y + mh} ${x + mw} ${y + mh - 8} L${x + mw} ${y + 8}" fill="#e9edf2" stroke="${INK}" stroke-width="1.8"/>`;
    body += `<ellipse cx="${x + mw / 2}" cy="${y + 8}" rx="${mw / 2}" ry="9" fill="#d6dde6" stroke="${INK}" stroke-width="1.8"/>`;
    body += `<path d="M${x + mw} ${y + 40} C${x + mw + 42} ${y + 38} ${x + mw + 42} ${y + 98} ${x + mw} ${y + 100}" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M${x + mw} ${y + 40} C${x + mw + 42} ${y + 38} ${x + mw + 42} ${y + 98} ${x + mw} ${y + 100}" fill="none" stroke="#e9edf2" stroke-width="4.5" stroke-linecap="round"/>`;
    body += '</g>';
    // width: 1 unit
    body += line(x, y - 18, x + mw, y - 18, RED, 2.2) + line(x, y - 24, x, y - 12, RED, 2.2) + line(x + mw, y - 24, x + mw, y - 12, RED, 2.2);
    body += text(x + mw / 2, y - 26, 'width = 1 unit', { anchor: 'middle', fill: RED, weight: 600 });
    // height in units
    const hx = x - 30;
    [0, 1].forEach((k) => (body += line(hx, y + k * mw, hx, y + Math.min(mh, (k + 1) * mw), k ? BLUE : RED, 2.2)));
    [0, mw, mh].forEach((t) => (body += line(hx - 6, y + t, hx + 6, y + t, LABEL, 1.6)));
    body += text(hx - 12, y + mw / 2 + 4, '1', { anchor: 'end', weight: 600, fill: RED }) + text(hx - 12, y + mw + (mh - mw) / 2 + 4, '½', { anchor: 'end', weight: 600, fill: BLUE });
    body += text(hx - 12, y + mh + 20, 'height = 1½ units', { anchor: 'middle', weight: 600 });
    // pencil at arm length
    const px = 470;
    body += text(px + 30, 40, 'Measure with your pencil', { anchor: 'middle', weight: 600 });
    body += `<circle cx="${px - 40}" cy="140" r="9" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
    body += text(px - 40, 166, 'eye', { anchor: 'middle', size: 11, fill: '#666' });
    body += line(px - 31, 140, px + 110, 140, PENCIL, 1, 'stroke-dasharray="4 4"');
    body += `<path d="M${px + 70} 82 L${px + 70} 186" stroke="#e3b23c" stroke-width="9" stroke-linecap="butt"/><path d="M${px + 65.5} 186 L${px + 70} 198 L${px + 74.5} 186 Z" fill="#e8cfa0" stroke="${INK}" stroke-width="0.8"/>`;
    body += line(px + 60, 120, px + 80, 120, INK, 2) + text(px + 86, 124, 'thumb', { size: 11, fill: '#666' });
    body += text(px + 30, 222, 'Keep your arm straight.', { anchor: 'middle', size: 12, fill: '#666' });
    return {
      alt: 'A mug. The width is 1 unit. The height is 1 and a half units. A pencil held at arm length measures it.',
      caption: 'Use the width as 1 unit. Then count how many units tall the object is. Your drawing must have the same numbers.',
      w,
      h: 236,
      body,
    };
  },

  'see/daily-forms'(f) {
    const w = 640;
    let body = '';
    // timer
    body += `<circle cx="80" cy="96" r="44" fill="#fff" stroke="${INK}" stroke-width="2"/><path d="M80 96 L80 60 A36 36 0 0 1 114 108 Z" fill="${mix(BLUE, '#ffffff', 0.7)}"/>`;
    body += line(80, 96, 80, 62, INK, 2) + rect(72, 44, 16, 8, INK, 'rx="2"');
    body += text(80, 166, '2 minutes', { anchor: 'middle', weight: 600 }) + text(80, 184, 'for each form', { anchor: 'middle', size: 12, fill: '#666' });
    const v: View = { yaw: 0.55, pitch: 0.45 };
    body += `<g ${f.pen()}>`;
    FORMS.forEach((form, i) => (body += drawForm(form, v, 24, 190 + i * 96, 96)));
    body += '</g>';
    FORMS.forEach((_, i) => (body += text(190 + i * 96, 150, `${i + 1}`, { anchor: 'middle', weight: 600, fill: '#666' })));
    body += text(382, 184, '5 forms each day = 10 minutes', { anchor: 'middle', weight: 600 });
    return { alt: 'A timer set to 2 minutes, then 5 basic forms in a row, numbered 1 to 5.', caption: 'Draw 1 form in 2 minutes. Do 5 forms each day.', w, h: 204, body };
  },

  'value/light-on-form'(f) {
    const w = 640;
    const cx = 250,
      cy = 112,
      r = 70;
    let body = shadedSphere(f, 'ball', cx, cy, r, '#ececec', '#3a3a3a', '#5a5a5a');
    // sun
    body += `<circle cx="70" cy="40" r="14" fill="#f2c94c"/>` + f.arrowLine(90, 50, 168, 82);
    body += text(70, 74, 'light', { anchor: 'middle', size: 12, fill: '#666' });
    const labels: [string, number, number, number, number][] = [
      ['1 Highlight', cx - 26, cy - 32, 430, 40],
      ['2 Middle tone', cx + 8, cy - 4, 430, 78],
      ['3 Core shadow', cx + 44, cy + 36, 430, 116],
      ['4 Reflected light', cx + 30, cy + 60, 430, 154],
      ['5 Cast shadow', cx + 110, cy + 80, 430, 192],
    ];
    for (const [t, x1, y1, x2, y2] of labels) {
      body += `<circle cx="${r1(x1)}" cy="${r1(y1)}" r="3.5" fill="${RED}" stroke="#fff" stroke-width="1"/>`;
      body += line(x1, y1, x2 - 6, y2 - 4, RED, 1);
      body += text(x2, y2, t, { weight: 600 });
    }
    return {
      alt: 'A shaded ball with 5 labels: highlight, middle tone, core shadow, reflected light and cast shadow.',
      caption: 'The 5 parts of light on a form. The core shadow is darker than the reflected light next to it.',
      w,
      h: 222,
      body,
    };
  },

  'value/value-scales'(f) {
    const w = 640;
    let body = '';
    const row = (y: number, n: number, color: (t: number) => string, label: string, wash = false) => {
      const bw = Math.min(64, 520 / n);
      let s = text(30, y - 10, label, { weight: 600 });
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        s += rect(30 + i * bw, y, bw - 4, 40, color(t), wash && t > 0 ? f.wash() : '');
        s += rect(30 + i * bw, y, bw - 4, 40, 'none', `stroke="${INK}" stroke-width="1"`);
      }
      return s;
    };
    body += row(40, 5, (t) => gray(1 - t * 0.92), '5 steps with a pencil');
    body += row(118, 9, (t) => gray(1 - t * 0.92), '9 steps (harder)');
    body += row(196, 5, (t) => (t === 0 ? '#ffffff' : mix('#dbe6f5', '#1d3a78', (t - 0.25) / 0.75)), '5 steps with 1 watercolor and water', true);
    body += text(30, 254, 'white paper', { size: 11, fill: '#666' }) + text(342, 254, 'pure paint', { size: 11, fill: '#666', anchor: 'end' });
    body += text(560, 70, 'Even', { anchor: 'middle', weight: 600 }) + text(560, 86, 'steps', { anchor: 'middle', weight: 600 });
    body += f.arrowLine(560, 96, 560, 150);
    return { alt: 'A 5-step gray scale, a 9-step gray scale, and a 5-step blue watercolor scale from white paper to pure paint.', caption: 'Each step must be the same change from the step before it. In watercolor, the white paper is the lightest value.', w, h: 266, body };
  },

  'value/water-control'(f) {
    const w = 640;
    let body = '';
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      body += rect(36 + i * 72, 60, 60, 60, mix('#e4ecf8', '#1b3c86', t ** 0.85), f.wash());
    }
    body += f.arrowLine(300, 150, 40, 150) + f.arrowLine(340, 150, 600, 150);
    body += text(36, 40, 'More water, less paint', { weight: 600 }) + text(604, 40, 'Less water, more paint', { weight: 600, anchor: 'end' });
    body += text(170, 176, 'light and runny', { anchor: 'middle', size: 12, fill: '#666' }) + text(470, 176, 'dark and creamy', { anchor: 'middle', size: 12, fill: '#666' });
    return { alt: 'A row of 8 blue squares. They go from very light (more water) to very dark (more paint).', caption: 'The ratio of water to paint controls the value. Change only 1 thing in each square.', w, h: 196, body };
  },

  'value/washes'(f) {
    const w = 640;
    let body = '';
    const blue = '#5b82c6';
    body += text(110, 30, 'Flat wash', { anchor: 'middle', weight: 600 });
    body += rect(40, 44, 140, 110, mix(blue, '#ffffff', 0.35), f.wash());
    body += text(110, 176, '1 even color', { anchor: 'middle', size: 12, fill: '#666' });
    const g = f.gradient('graded', [
      [0, mix(blue, '#14285a', 0.35)],
      [1, '#f2f5fb'],
    ], 0, 1);
    body += text(320, 30, 'Graded wash', { anchor: 'middle', weight: 600 });
    body += rect(250, 44, 140, 110, g, f.wash());
    body += text(320, 176, 'dark at the top, light at the bottom', { anchor: 'middle', size: 12, fill: '#666' });
    body += text(530, 30, 'Wet and dry', { anchor: 'middle', weight: 600 });
    body += rect(460, 44, 66, 110, mix(blue, '#14285a', 0.1), f.wash()) + rect(534, 44, 66, 110, mix(blue, '#ffffff', 0.38), f.wash());
    body += text(493, 172, 'wet', { anchor: 'middle', size: 12, fill: '#666' }) + text(567, 172, 'dry', { anchor: 'middle', size: 12, fill: '#666' });
    body += text(530, 190, 'Watercolor dries lighter.', { anchor: 'middle', size: 12, fill: '#666' });
    return { alt: 'A flat blue wash, a graded wash from dark to light, and a wet wash next to the same wash when it is dry.', caption: 'A flat wash and a graded wash. Look at each wash again when it is dry.', w, h: 204, body };
  },

  'color/complement-strips'(f) {
    const w = 640;
    const pairs: [string, string, string, string][] = [
      ['#e8792b', '#2a5aa8', 'Orange', 'Blue'],
      ['#c8302c', '#3a8a3a', 'Red', 'Green'],
      ['#ecc834', '#6a3d8f', 'Yellow', 'Purple'],
    ];
    let body = '';
    pairs.forEach(([a, b, na, nb], i) => {
      const y = 34 + i * 62;
      const grad = f.gradient(`strip${i}`, [0, 0.25, 0.5, 0.75, 1].map((t) => [t, mix(a, b, t)] as [number, string]));
      body += text(24, y + 26, na, { weight: 600 }) + text(616, y + 26, nb, { weight: 600, anchor: 'end' });
      body += rect(90, y, 460, 40, grad, f.wash());
      body += line(320, y - 4, 320, y + 44, INK, 1, 'stroke-dasharray="2 3"');
    });
    body += text(320, 230, 'neutral in the middle', { anchor: 'middle', weight: 600 });
    return { alt: 'Three painted strips: orange to blue, red to green, and yellow to purple. Each strip is a neutral in the middle.', caption: 'Two complements make a neutral in the middle. Some neutrals are warm, some are cool and some are almost gray.', w, h: 244, body };
  },

  'color/analogous-complementary'(f) {
    const w = 640;
    const hues = ['#e8d43a', '#f0b23a', '#ee8a2f', '#e35e2c', '#cf3a33', '#b2366a', '#7d3f93', '#4f4c9e', '#2f67b0', '#2b8fa6', '#3a9a5b', '#8ab944'];
    const wheel = (cx: number, cy: number, pick: number[], pair: boolean) => {
      let s = '';
      hues.forEach((c, i) => {
        const a0 = ((i - 0.5) / 12) * Math.PI * 2 - Math.PI / 2,
          a1 = ((i + 0.5) / 12) * Math.PI * 2 - Math.PI / 2;
        const R = pick.includes(i) ? 62 : 54,
          r0 = 26;
        const p = (r: number, a: number) => `${r1(cx + r * Math.cos(a))} ${r1(cy + r * Math.sin(a))}`;
        s += `<path d="M${p(r0, a0)} L${p(R, a0)} A${R} ${R} 0 0 1 ${p(R, a1)} L${p(r0, a1)} A${r0} ${r0} 0 0 0 ${p(r0, a0)} Z" fill="${c}" opacity="${pick.includes(i) ? 1 : 0.28}" stroke="${PAPER}" stroke-width="1.5"/>`;
      });
      if (pair) {
        const a = (pick[0] / 12) * Math.PI * 2 - Math.PI / 2;
        s += line(cx + 40 * Math.cos(a), cy + 40 * Math.sin(a), cx - 40 * Math.cos(a), cy - 40 * Math.sin(a), INK, 1.6);
      }
      return s;
    };
    const apple = (cx: number, cy: number, body: string, shade: string, bg: string) =>
      `<rect x="${cx - 52}" y="${cy - 46}" width="104" height="92" rx="6" fill="${bg}" ${f.wash()}/><circle cx="${cx}" cy="${cy + 4}" r="30" fill="${body}" ${f.wash()}/><path d="M${cx + 4} ${cy + 6} A30 30 0 0 1 ${cx - 22} ${cy + 26} A30 30 0 0 0 ${cx + 26} ${cy + 14} Z" fill="${shade}" opacity="0.7"/><path d="M${cx} ${cy - 24} Q${cx + 2} ${cy - 34} ${cx + 8} ${cy - 38}" stroke="#5a4330" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    let body = '';
    body += text(160, 28, 'Analogous: neighbors', { anchor: 'middle', weight: 600 });
    body += wheel(90, 112, [2, 3, 4], false) + apple(226, 112, '#e35e2c', '#cf3a33', '#f6d9a8');
    body += text(160, 196, 'Calm', { anchor: 'middle', weight: 600, fill: '#666' });
    body += text(480, 28, 'Complementary: opposites', { anchor: 'middle', weight: 600 });
    body += wheel(410, 112, [2, 8], true) + apple(546, 112, '#ee8a2f', '#2f67b0', '#9fbbe0');
    body += text(480, 196, 'More energy', { anchor: 'middle', weight: 600, fill: '#666' });
    return { alt: 'Two color wheels. The first shows 3 neighbor colors and a fruit painted with them. The second shows orange and blue.', caption: 'Analogous colors are neighbors on the color wheel. Complementary colors are opposites.', w, h: 212, body };
  },

  'color/limited-palette'(f) {
    const w = 640;
    let body = '';
    body += text(110, 28, 'Photo', { anchor: 'middle', weight: 600 }) + sceneBox(SCENE_COLOR, 30, 40, 160, 107);
    body += f.arrowLine(198, 94, 232, 94);
    const colors: [string, number][] = [
      ['#cfe0ee', 47],
      ['#b5c479', 27],
      ['#8ea6b9', 17],
      ['#4e6a35', 6],
      ['#a04a30', 3],
    ];
    body += text(330, 28, '5 simple colors', { anchor: 'middle', weight: 600 });
    colors.forEach(([c, a], i) => {
      const y = 40 + i * 22;
      body += rect(246, y, 30, 18, c, `stroke="${INK}" stroke-width="0.8"`);
      body += rect(284, y + 4, a * 1.6, 10, gray(Math.cbrt(luminance(c))), `stroke="${INK}" stroke-width="0.5"`);
      body += text(290 + a * 1.6, y + 14, `${a}%`, { size: 11, fill: '#666' });
    });
    body += text(330, 166, 'value bar and area', { anchor: 'middle', size: 11, fill: '#666' });
    body += f.arrowLine(420, 94, 452, 94);
    const paints: [string, string][] = [
      ['#2b4d9b', 'Blue'],
      ['#c99a3a', 'Yellow ochre'],
      ['#8a3d24', 'Burnt sienna'],
    ];
    body += text(540, 28, '3 paints', { anchor: 'middle', weight: 600 });
    paints.forEach(([c, n], i) => {
      body += `<circle cx="490" cy="${56 + i * 40}" r="15" fill="${c}" ${f.wash()}/>` + text(514, 61 + i * 40, n, { size: 12.5 });
    });
    body += text(540, 180, 'They mix all 5 colors.', { anchor: 'middle', size: 12, fill: '#666' });
    return { alt: 'A landscape photo, its 5 simple colors with value bars and areas, and the 3 paints that mix them.', caption: 'Find the few colors that the picture needs. Then choose 3 or 4 paints that can mix them.', w, h: 196, body };
  },

  'color/warm-cool'(f) {
    const w = 640;
    let body = '';
    body += `<circle cx="70" cy="46" r="16" fill="#f2b84c"/>` + text(70, 82, 'warm light', { anchor: 'middle', size: 12, fill: '#a5651a', weight: 600 });
    body += f.arrowLine(92, 56, 196, 92);
    body += shadedSphere(f, 'warm', 270, 118, 70, '#f6c27a', '#4a4f8c', '#7d86b8');
    body += line(318, 148, 430, 132, '#4a4f8c', 1) + text(436, 136, 'cool shadow on the form', { weight: 600, fill: '#3d4380' });
    body += line(380, 200, 430, 186, '#4a4f8c', 1) + text(436, 190, 'cool cast shadow', { weight: 600, fill: '#3d4380' });
    body += line(232, 82, 430, 62, '#a5651a', 1) + text(436, 66, 'warm side in the light', { weight: 600, fill: '#a5651a' });
    return { alt: 'A ball in sunlight. The side in the light is warm orange. The shadows are cool blue.', caption: 'In sunlight, the lights are warm and the shadows are cool.', w, h: 226, body };
  },

  'color/glazing'(f) {
    const w = 640;
    let body = '';
    const y = 50,
      s = 120;
    const layer = (x: number, n: number) => {
      let g = `<g style="isolation:isolate">`;
      g += rect(x, y, s, s, '#f2d35a', `opacity="0.75" ${f.wash()}`);
      if (n > 1) g += rect(x + 40, y + 20, s - 40, s - 20, '#4f86c8', `opacity="0.6" style="mix-blend-mode:multiply" ${f.wash()}`);
      if (n > 2) g += rect(x + 15, y + 60, s - 55, s - 60, '#d0495b', `opacity="0.55" style="mix-blend-mode:multiply" ${f.wash()}`);
      return g + '</g>';
    };
    ['Layer 1', 'Layer 2', 'Layer 3'].forEach((t, i) => {
      const x = 40 + i * 205;
      body += text(x + s / 2, 34, t, { anchor: 'middle', weight: 600 });
      body += layer(x, i + 1);
      if (i < 2) {
        body += f.arrowLine(x + s + 12, y + s / 2, x + 193, y + s / 2);
        body += text(x + s + 42, y + s / 2 - 10, 'let it dry', { anchor: 'middle', size: 11, fill: '#666' });
      }
    });
    body += text(320, 200, 'Thin layers mix on the paper. The paint under each layer must be dry.', { anchor: 'middle', size: 12, fill: '#666' });
    return { alt: 'Three steps of glazing: a yellow wash, then a blue layer over part of it, then a red layer. The overlaps make new colors.', caption: 'Glazing: thin layers on dry paint. Where the layers cross, the colors mix.', w, h: 216, body };
  },

  composition() {
    const w = 640;
    let body = '';
    const frame = (x: number, y: number, fx: number, fy: number) => {
      let s = sceneBox(SCENE_COLOR, x, y, 240, 160, undefined, true);
      s += `<g opacity="0.85">`;
      for (const k of [1, 2]) s += line(x + (240 * k) / 3, y, x + (240 * k) / 3, y + 160, '#ffffff', 1.2, 'stroke-dasharray="4 4"') + line(x, y + (160 * k) / 3, x + 240, y + (160 * k) / 3, '#ffffff', 1.2, 'stroke-dasharray="4 4"');
      s += '</g>';
      s += `<circle cx="${fx}" cy="${fy}" r="15" fill="none" stroke="${RED}" stroke-width="2.4"/>`;
      return s;
    };
    body += text(170, 30, 'Subject in the center', { anchor: 'middle', weight: 600 });
    body += sceneBox(SCENE_COLOR, 50, 44, 240, 160, [26, 80, 150, 100]);
    body += `<g opacity="0.85">${[1, 2].map((k) => line(50 + (240 * k) / 3, 44, 50 + (240 * k) / 3, 204, '#fff', 1.2, 'stroke-dasharray="4 4"') + line(50, 44 + (160 * k) / 3, 290, 44 + (160 * k) / 3, '#fff', 1.2, 'stroke-dasharray="4 4"')).join('')}</g>`;
    body += mark(300, 34, false);
    body += text(470, 30, 'Subject on a third', { anchor: 'middle', weight: 600 });
    body += frame(350, 44, 350 + 80, 44 + 105);
    body += mark(600, 34, true);
    body += text(320, 230, 'The house sits where 2 thirds lines cross. The tree balances it.', { anchor: 'middle', size: 12, fill: '#666' });
    return { alt: 'Two crops of a landscape with thirds lines. In the second crop, the house is on a point where 2 thirds lines cross.', caption: 'The rule of thirds. Put the subject near a point where 2 thirds lines cross, not in the center.', w, h: 244, body };
  },

  'composition/thumbnails'() {
    const w = 640;
    let body = '';
    const thumbs: [string, ScenePalette, [number, number, number, number]][] = [
      ['A: dark land, light sky', SCENE_NOTAN, [0, 0, 300, 200]],
      ['B: dark sky, light land', SCENE_NOTAN_B, [0, 0, 300, 200]],
      ['C: a close crop', SCENE_NOTAN, [60, 70, 180, 120]],
    ];
    thumbs.forEach(([t, p, c], i) => {
      const x = 30 + i * 204;
      body += sceneBox(p, x, 40, 172, 120, c);
      body += text(x + 86, 28, t, { anchor: 'middle', weight: 600, size: 12.5 });
    });
    body += text(320, 186, 'Only big shapes of light and dark. No outlines. No details. 6 minutes or less.', { anchor: 'middle', size: 12, fill: '#666' });
    return { alt: 'Three small black and white thumbnails of the same landscape, each with a different value pattern or crop.', caption: 'Three thumbnails of 1 scene. Each one tries a different crop or a different value pattern.', w, h: 202, body };
  },

  'composition/crop'(f) {
    const w = 640;
    let body = '';
    body += sceneBox(SCENE_COLOR, 30, 30, 330, 220);
    const s = 330 / 300;
    const crops: [number, number, number, number, string, boolean][] = [
      [20, 20, 140, 100, '1', false],
      [150, 70, 140, 120, '2', false],
      [40, 60, 230, 140, '3', true],
    ];
    for (const [x, y, cw, ch, n, best] of crops) {
      body += rect(30 + x * s, 30 + y * s, cw * s, ch * s, 'none', `stroke="${best ? RED : INK}" stroke-width="${best ? 3 : 1.6}" stroke-dasharray="${best ? '' : '6 4'}"`);
      body += `<circle cx="${r1(30 + x * s + 12)}" cy="${r1(30 + y * s + 12)}" r="10" fill="${best ? RED : INK}"/>` + text(30 + x * s + 12, 30 + y * s + 16.5, n, { anchor: 'middle', size: 12, fill: '#fff', weight: 700 });
    }
    body += f.arrowLine(372, 150, 410, 150);
    body += text(505, 38, 'Crop 3 in 2 tones', { anchor: 'middle', weight: 600 });
    body += sceneBox(SCENE_NOTAN, 420, 52, 172, 105, [40, 60, 230, 140]);
    body += mark(592, 52, true);
    body += text(505, 184, 'The big shapes are clear.', { anchor: 'middle', size: 12, fill: '#666' });
    return { alt: 'A landscape with 3 crop frames. Crop 3 is marked in red and shows clear big shapes in 2 tones.', caption: 'Try 3 crops. Keep the crop with the clearest big shapes in the Notan.', w, h: 266, body };
  },

  'composition/check-thumbnails'(f) {
    const w = 640;
    let body = '';
    body += sceneBox(SCENE_3, 40, 40, 270, 180);
    const pts: [number, number][] = [
      [40 + 101 * 0.9, 40 + 135 * 0.9],
      [40 + 200 * 0.9, 40 + 100 * 0.9],
      [40 + 250 * 0.9, 40 + 60 * 0.9],
    ];
    pts.forEach(([x, y], i) => {
      if (i) body += f.arrowLine(pts[i - 1][0] + 10, pts[i - 1][1] - 6, x - 12, y + 4, 0.2, RED);
      body += `<circle cx="${r1(x)}" cy="${r1(y)}" r="11" fill="${RED}" stroke="#fff" stroke-width="1.5"/>` + text(x, y + 4.5, String(i + 1), { anchor: 'middle', size: 12, fill: '#fff', weight: 700 });
    });
    body += text(175, 28, 'Where does the eye go first?', { anchor: 'middle', weight: 600 });
    const qs = ['1 The light house on the dark field:', 'the strongest contrast.', '2 Then the dark tree.', '3 Then out to the sky.', '', 'Hold it at arm length.', 'Is it easy to read?'];
    qs.forEach((q, i) => (body += text(340, 70 + i * 22, q, { size: 13, weight: i < 4 && q.startsWith(String(q[0])) && /\d/.test(q[0]) ? 600 : 400, fill: i >= 5 ? '#666' : LABEL })));
    return { alt: 'A 3-tone thumbnail with numbered points. The eye goes first to the light house, then to the tree, then to the sky.', caption: 'The eye goes first to the strongest contrast. Then it follows the shapes.', w, h: 238, body };
  },

  'study/value-keys'() {
    const w = 640;
    let body = '';
    (Object.keys(SCENE_KEYS) as (keyof typeof SCENE_KEYS)[]).forEach((k, i) => {
      const x = 30 + i * 204;
      body += text(x + 86, 28, k, { anchor: 'middle', weight: 600 });
      body += sceneBox(SCENE_KEYS[k], x, 40, 172, 115);
      body += histogram(SCENE_KEYS[k], x + 16, 168, 140, 40);
      body += text(x + 86, 244, ['Mostly light values', 'Mostly middle values', 'Mostly dark values'][i], { anchor: 'middle', size: 12, fill: '#666' });
    });
    return { alt: 'One landscape painted in a high key, a middle key and a low key, each with a histogram of its values.', caption: 'One subject in 3 value keys. The histogram shows where most of the values are.', w, h: 258, body };
  },

  'study/master-study'(f) {
    const w = 640;
    let body = '';
    const box = (x: number, title: string, inner: string) => `<rect x="${x}" y="40" width="108" height="108" rx="10" fill="#fff" stroke="${INK}" stroke-width="1.2"/>${inner}${text(x + 54, 172, title, { anchor: 'middle', weight: 600, size: 12.5 })}`;
    const xs = [14, 140, 266, 392, 518];
    body += box(xs[0], 'Painting', rect(xs[0] + 12, 60, 84, 68, '#7a5a35') + sceneBox(SCENE_COLOR, xs[0] + 18, 66, 72, 56, undefined, false));
    body += box(
      xs[1],
      'Before questions',
      [0, 1, 2, 3].map((i) => text(xs[1] + 16, 68 + i * 20, '?', { weight: 700, fill: RED }) + line(xs[1] + 30, 64 + i * 20, xs[1] + 92, 64 + i * 20, PENCIL, 2)).join(''),
    );
    body += box(xs[2], '3-tone thumbnail', sceneBox(SCENE_3, xs[2] + 14, 64, 80, 58));
    body += box(xs[3], 'Paint the study', `<g ${f.wash()}>${sceneBox(SCENE_COLOR, xs[3] + 14, 64, 80, 58, undefined, false)}</g>`);
    body += box(
      xs[4],
      'After questions',
      [0, 1, 2, 3].map((i) => mark(xs[4] + 22, 62 + i * 20, true).replace('r="10"', 'r="7"') + line(xs[4] + 36, 62 + i * 20, xs[4] + 94, 62 + i * 20, PENCIL, 2)).join(''),
    );
    for (let i = 0; i < 4; i++) body += f.arrowLine(xs[i] + 110, 94, xs[i + 1] - 2, 94);
    body += text(320, 204, 'Copy the values, the shapes and the edges. Do not copy the style.', { anchor: 'middle', size: 12, fill: '#666' });
    return { alt: 'Five steps in a row: a painting, the before questions, a 3-tone thumbnail, the painted study and the after questions.', caption: 'A master study has 5 steps. The questions before and after are where you learn the most.', w, h: 218, body };
  },

  return(f) {
    const w = 640;
    let body = '';
    const cx = 300,
      cy = 128;
    const pts: [number, number][] = [];
    for (let t = 0; t <= 3 * Math.PI * 2; t += 0.05) {
      const r = 18 + t * 5.2;
      pts.push([cx + r * Math.cos(t - Math.PI / 2) * 1.6, cy + r * Math.sin(t - Math.PI / 2)]);
    }
    body += `<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${r1(p[0])} ${r1(p[1])}`).join(' ')}" fill="none" stroke="${PENCIL}" stroke-width="2" ${f.arrow()}/>`;
    const skills: [string, string][] = [
      ['Sketching', '#5b82c6'],
      ['Value', '#555555'],
      ['Composition', '#c8312b'],
    ];
    for (let turn = 0; turn < 3; turn++)
      skills.forEach(([name, c], k) => {
        const t = turn * Math.PI * 2 + (k * Math.PI * 2) / 3 + 0.4;
        const r = 18 + t * 5.2;
        const x = cx + r * Math.cos(t - Math.PI / 2) * 1.6,
          y = cy + r * Math.sin(t - Math.PI / 2);
        body += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${4 + turn * 2}" fill="${c}"/>`;
        if (turn === 2) body += text(x + (x > cx ? 14 : -14), y + 4, name, { anchor: x > cx ? 'start' : 'end', weight: 600, fill: c });
      });
    body += text(cx, cy + 4, 'start', { anchor: 'middle', size: 11, fill: '#666' });
    body += text(560, 120, 'Each round:', { anchor: 'middle', size: 12, fill: '#666' }) + text(560, 138, 'more skill,', { anchor: 'middle', size: 12, fill: '#666' }) + text(560, 156, 'more confidence.', { anchor: 'middle', size: 12, fill: '#666' });
    return { alt: 'A spiral that gets wider. On each turn, it passes sketching, value and composition again. The dots get bigger.', caption: 'You come back to the same 3 skills. Each time, you see them more clearly.', w, h: 252, body };
  },

  'return/daily-sketch'(f) {
    const w = 640;
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const forms: (typeof FORMS)[number][] = ['Cube', 'Sphere', 'Cylinder', 'Cone', 'Pyramid', 'Cube', 'Sphere'];
    let body = text(320, 28, '10 to 15 minutes each day', { anchor: 'middle', weight: 600 });
    days.forEach((d, i) => {
      const x = 30 + i * 84;
      body += `<rect x="${x}" y="44" width="74" height="104" rx="8" fill="#fff" stroke="${INK}" stroke-width="1.1"/>`;
      body += text(x + 37, 62, d, { anchor: 'middle', size: 12, weight: 600, fill: '#666' });
      if (i < 6) body += `<g ${f.pen()}>${drawForm(forms[i], { yaw: 0.5 + i * 0.2, pitch: 0.4 + (i % 3) * 0.15 }, 16, x + 37, 100)}</g>` + mark(x + 60, 134, true).replace('r="10"', 'r="8"');
      else body += text(x + 37, 106, 'today', { anchor: 'middle', size: 12, fill: BLUE, weight: 600 });
    });
    body += text(320, 176, 'Short and often is better than long and rare.', { anchor: 'middle', size: 12, fill: '#666' });
    return { alt: 'A week of 7 days. Each day from Monday to Saturday has a small sketch and a tick. Sunday says today.', caption: 'A small sketch each day adds up. Use a photo set and the 2-minute timer.', w, h: 192, body };
  },

  'return/plan-painting'(f) {
    const w = 640;
    let body = '';
    const steps: [string, string][] = [
      ['Photo', sceneBox(SCENE_COLOR, 0, 0, 100, 68)],
      ['Notan: 2 tones', sceneBox(SCENE_NOTAN, 0, 0, 100, 68)],
      ['Thumbnails', sceneBox(SCENE_NOTAN, 0, 0, 46, 68, [80, 0, 140, 200]) + sceneBox(SCENE_NOTAN_B, 54, 0, 46, 68, [80, 0, 140, 200])],
      ['3 tones', sceneBox(SCENE_3, 0, 0, 100, 68)],
      ['Paint', `<g ${f.wash()}>${sceneBox(SCENE_COLOR, 0, 0, 100, 68, undefined, false)}</g>`],
    ];
    steps.forEach(([t, inner], i) => {
      const x = 16 + i * 124;
      body += `<g transform="translate(${x} 50)">${inner}</g>`;
      body += `<circle cx="${x + 10}" cy="34" r="10" fill="${INK}"/>` + text(x + 10, 38.5, String(i + 1), { anchor: 'middle', size: 12, fill: '#fff', weight: 700 });
      body += text(x + 50, 140, t, { anchor: 'middle', weight: 600, size: 12.5 });
      if (i < steps.length - 1) body += f.arrowLine(x + 104, 84, x + 120, 84);
    });
    body += text(320, 172, 'Plan the big shapes first. Keep the plan simple.', { anchor: 'middle', size: 12, fill: '#666' });
    return { alt: 'Five steps: a photo, the same scene in 2 tones, 2 thumbnails, the scene in 3 tones and the finished painting.', caption: 'Plan each painting in 5 steps: photo, Notan, thumbnails, 3 tones, then paint.', w, h: 188, body };
  },

  'return/review'(f) {
    const w = 640;
    let body = '';
    body += text(150, 28, 'Your first drawing', { anchor: 'middle', weight: 600 });
    body += `<rect x="60" y="40" width="180" height="150" fill="#fff" stroke="${INK}" stroke-width="1"/>`;
    body += `<path d="M110 90 L170 82 L196 104 L190 162 L128 168 L104 140 Z M110 90 L132 112 L196 104 M132 112 L128 168" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round" ${f.pen()}/>`;
    body += f.arrowLine(258, 115, 362, 115);
    body += text(310, 104, '1 year', { anchor: 'middle', size: 12, fill: '#666', weight: 600 });
    body += text(470, 28, 'Your newest drawing', { anchor: 'middle', weight: 600 });
    body += `<rect x="380" y="40" width="180" height="150" fill="#fff" stroke="${INK}" stroke-width="1"/>`;
    const v: View = { yaw: 0.62, pitch: 0.42 };
    const s = 38,
      cx = 470,
      cy = 112;
    const P = (q: V3) => project(q, v);
    const c = (x: number, y: number, z: number) => {
      const p = P([x, y, z]);
      return `${r1(cx + p[0] * s)} ${r1(cy + p[1] * s)}`;
    };
    const k = 0.75;
    // Light from the upper right: the top is light, the front is middle, the left side is dark.
    const sh = 1.5;
    body += `<path d="M${c(k, -k, k)} L${c(-k, -k, k)} L${c(-k - sh, -k, k - 0.3)} L${c(-k - sh, -k, -k - 0.3)} L${c(-k, -k, -k)} L${c(k, -k, -k)} Z" fill="#c4c4c4" opacity="0.7"/>`;
    body += `<path d="M${c(-k, k, -k)} L${c(k, k, -k)} L${c(k, k, k)} L${c(-k, k, k)} Z" fill="#f4f4f4"/>`;
    body += `<path d="M${c(-k, k, -k)} L${c(-k, k, k)} L${c(-k, -k, k)} L${c(-k, -k, -k)} Z" fill="#6e6e6e"/>`;
    body += `<path d="M${c(-k, k, k)} L${c(k, k, k)} L${c(k, -k, k)} L${c(-k, -k, k)} Z" fill="#b8b8b8"/>`;
    body += `<g ${f.pen()}>${drawForm('Cube', v, s, cx, cy)}</g>`;
    body += text(320, 214, 'Write down 3 things that are better now.', { anchor: 'middle', size: 12, fill: '#666' });
    return { alt: 'A first drawing of a box with wrong angles, an arrow labeled 1 year, and a newer, shaded box with correct angles.', caption: 'Put your first drawing next to your newest drawing. See how much changed.', w, h: 228, body };
  },

  closing() {
    const w = 640;
    let body = '';
    const parts: [string, string][] = [
      ['Practice with', 'a purpose'],
      ['Practice', 'often'],
      ['Time', ''],
    ];
    parts.forEach(([a, b], i) => {
      const x = 20 + i * 150;
      body += `<rect x="${x}" y="30" width="116" height="56" rx="28" fill="#fff" stroke="${INK}" stroke-width="1.3"/>`;
      body += text(x + 58, b ? 54 : 63, a, { anchor: 'middle', weight: 600, size: 12.5 });
      if (b) body += text(x + 58, 70, b, { anchor: 'middle', weight: 600, size: 12.5 });
      body += text(x + 133, 64, i < 2 ? '×' : '=', { anchor: 'middle', size: 20, weight: 600 });
    });
    body += `<rect x="470" y="30" width="150" height="56" rx="28" fill="${INK}"/>` + text(545, 63, 'Real progress', { anchor: 'middle', weight: 700, fill: '#fff' });
    // compounding bars
    const base = 210;
    for (let i = 0; i < 12; i++) {
      const hgt = 6 + 92 * ((1.22 ** i - 1) / (1.22 ** 11 - 1));
      body += rect(150 + i * 28, base - hgt, 20, hgt, mix('#c9d6ee', BLUE, i / 11), 'rx="3"');
    }
    body += line(140, base + 1, 490, base + 1, LABEL, 1);
    body += text(150, base + 18, 'month 1', { size: 11, fill: '#666' }) + text(486, base + 18, 'month 12', { size: 11, fill: '#666', anchor: 'end' });
    body += text(500, 140, 'Small practice', { size: 12, fill: '#666' }) + text(500, 156, 'adds up.', { size: 12, fill: '#666' });
    return { alt: 'Practice with a purpose, times practice often, times time, equals real progress. Bars grow faster each month.', caption: 'Practice that adds up grows faster over time.', w, h: 238, body };
  },
};

const cache = new Map<string, PathFigure>();

/** The picture for a key, or null. */
export function pathFigure(key: string): PathFigure | null {
  const make = MAKERS[key];
  if (!make) return null;
  let fig = cache.get(key);
  if (!fig) {
    const f = new Fig(key);
    const m = make(f);
    fig = { alt: m.alt, caption: m.caption, svg: f.svg(m.w, m.h, m.alt, m.body) };
    cache.set(key, fig);
  }
  return fig;
}

/** All keys that have a picture. */
export const PATH_FIGURE_KEYS = Object.keys(MAKERS);

/** The file name of a picture in docs/images/path/. */
export const figureFile = (key: string) => `${key.replace('/', '-')}.svg`;
