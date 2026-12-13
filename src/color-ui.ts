/**
 * The Color tab and the Paint mixing window.
 *
 * - Color view: the photo, simple colors, or a warm and cool map.
 * - Pick colors: the eyedropper selects a color. Picked colors show as numbered markers (a color map).
 * - Find colors automatically: dominant, range or accent colors.
 * - Color details, compare, and highlight similar colors.
 * - Paint mixing: recipes from your own paints, a virtual mixer, a mix check, and saved recipes.
 */
import { colorDetails, compareColors, describeDeltaE, formatCode, formatValue, warmthWord, type ColorCode, type ExtractMode, type Rgb, type ValueScale } from './filters/colorinfo';
import { rgbToLab } from './filters/color';
import { deltaE2000 } from './filters/colorinfo';
import { adjustAdvice, amountText, findRecipes, mixingSteps, mixPaints, PAINT_BY_ID, PAINTS, PALETTE_PRESETS, wholeParts, type Paint, type Recipe, type RecipeOptions } from './filters/mixing';
import type { Swatch } from './filters/palette';
import type { Engine } from './engine';
import { canvasToBlob, loadBlob, newCanvas } from './image/source';
import type { RenderResult } from './pipeline';
import type { ColorEdges, ColorMode, RenderSettings, SimplifyMethod } from './settings';
import { button, h, more, section, segmented, slider, toggle, type Control } from './ui/dom';
import { icons } from './ui/icons';
import type { Viewer } from './ui/viewer';
import { downloadBlob } from './export';

export interface PickedColor {
  id: number;
  rgb: Rgb;
  x: number;
  y: number;
  /** Your own name. Empty means the standard name. */
  name: string;
}

export interface SavedRecipe {
  id: number;
  name: string;
  target: Rgb;
  parts: { paint: string; amount: number }[];
  deltaE: number;
  created: number;
}

/** Settings that the Color tab keeps (saved with the other settings). */
export interface ColorPrefs {
  colorCode: ColorCode;
  valueScale: ValueScale;
  palette: string[];
  recipeOptions: RecipeOptions;
  savedRecipes: SavedRecipe[];
  showMarkers: boolean;
  markerNumbers: boolean;
  sampleSize: number;
  loupe: boolean;
  loupeZoom: number;
  extractMode: ExtractMode;
  extractCount: number;
  mapSwatches: 'below' | 'none';
}

export const DEFAULT_COLOR_PREFS: ColorPrefs = {
  colorCode: 'hex',
  valueScale: 'percent',
  palette: PALETTE_PRESETS.find((p) => p.id === 'portrait')!.paints,
  recipeOptions: { paintsPerRecipe: 'fewer', alternatives: 'close' },
  savedRecipes: [],
  showMarkers: true,
  markerNumbers: true,
  sampleSize: 3,
  loupe: true,
  loupeZoom: 3,
  extractMode: 'dominant',
  extractCount: 6,
  mapSwatches: 'below',
};

export interface ColorContext {
  prefs: { render: RenderSettings; color: ColorPrefs };
  setRender(patch: Partial<RenderSettings>): void;
  persist(): void;
  say(message: string): void;
  engine: Engine;
  viewer: Viewer;
  body: HTMLElement;
  last(): RenderResult | null;
  working(): HTMLCanvasElement | null;
  bind<T>(control: Control<T>, read: () => T): HTMLElement;
  onSync(fn: () => void): void;
  setEyedropper(on: boolean): void;
  eyedropperOn(): boolean;
}

const css = (rgb: Rgb) => `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
const chip = (rgb: Rgb, big = false, title = '') => h('span', { class: `chip${big ? ' big' : ''}`, style: `background:${css(rgb)}`, title });

export function createColorUi(ctx: ColorContext) {
  const { prefs } = ctx;
  const cp = prefs.color;
  let picked: PickedColor[] = [];
  let nextId = 1;
  /** The color that the details card shows. */
  let selected: { rgb: Rgb; x: number; y: number; pickedId: number | null } | null = null;
  let compareWith: number | null = null;
  let found: (Swatch & { x: number; y: number })[] = [];

  const v = (l: number) => formatValue(l, cp.valueScale);
  const nameOf = (p: PickedColor) => p.name || colorDetails(p.rgb).name;

  // ---------- Markers ----------

  function refreshMarkers(): void {
    const show = cp.showMarkers && prefs.render.view !== 'values';
    ctx.viewer.setMarkers(
      show
        ? picked
            .map((p, i) => ({ x: p.x, y: p.y, label: String(i + 1), color: css(p.rgb), selected: selected?.pickedId === p.id }))
            .filter((m) => m.x >= 0 && m.y >= 0)
        : [],
      cp.markerNumbers,
    );
  }

  // ---------- Selection ----------

  function select(rgb: Rgb, x: number, y: number, pickedId: number | null): void {
    selected = { rgb, x, y, pickedId };
    if (prefs.render.matchColor) ctx.setRender({ matchColor: rgb });
    renderSelected();
    renderPicked();
    refreshMarkers();
  }

  function addSelected(): void {
    if (!selected) return;
    if (selected.pickedId !== null) return ctx.say('This color is already in the picked colors.');
    const p: PickedColor = { id: nextId++, rgb: selected.rgb, x: selected.x, y: selected.y, name: '' };
    picked.push(p);
    selected.pickedId = p.id;
    renderPicked();
    renderSelected();
    refreshMarkers();
    ctx.say(`Added color ${picked.length}: ${nameOf(p)}.`);
  }

  // ---------- Color view section ----------

  const colorsList = h('div', { class: 'palette' });
  const tempInfo = h('p', { class: 'note' });
  const simplifyGroup = h(
    'div',
    {},
    ctx.bind(
      segmented<SimplifyMethod>(
        'Method',
        [
          { value: 'clusters', label: 'Clusters', hint: 'Groups similar colors. Good for most photos.' },
          { value: 'poster', label: 'Poster', hint: 'A few levels for each color channel, like a poster.' },
        ],
        prefs.render.simplifyMethod,
        (m) => ctx.setRender({ simplifyMethod: m }),
      ),
      () => prefs.render.simplifyMethod,
    ),
    ctx.bind(
      slider({ label: 'Number of colors', min: 2, max: 16, value: prefs.render.colorCount, hint: 'Fewer colors give bigger, simpler shapes.', onInput: (n) => ctx.setRender({ colorCount: n }) }),
      () => prefs.render.colorCount,
    ),
    ctx.bind(
      slider({ label: 'Simplify', min: 0, max: 100, value: prefs.render.colorSimplify, format: (n) => `${n}%`, hint: 'Removes small spots and smooths the shapes.', onInput: (n) => ctx.setRender({ colorSimplify: n }) }),
      () => prefs.render.colorSimplify,
    ),
    ctx.bind(
      segmented<ColorEdges>(
        'Edges',
        [
          { value: 'off', label: 'Off' },
          { value: 'over', label: 'On the colors' },
          { value: 'only', label: 'Only edges' },
        ],
        prefs.render.colorEdges,
        (e) => ctx.setRender({ colorEdges: e }),
      ),
      () => prefs.render.colorEdges,
    ),
    h('p', { class: 'hint small' }, 'Click a color in the list to select it.'),
    colorsList,
  );
  const tempGroup = h(
    'div',
    {},
    h('p', { class: 'hint' }, 'Orange areas are warmer than the middle of the photo. Blue areas are cooler. Gray areas are in the middle.'),
    ctx.bind(
      slider({
        label: 'Balance',
        min: -50,
        max: 50,
        value: prefs.render.tempBalance,
        format: (n) => (n === 0 ? '0' : n > 0 ? `+${n} (more warm)` : `${n} (more cool)`),
        hint: 'Moves the point between warm and cool.',
        onInput: (n) => ctx.setRender({ tempBalance: n }),
      }),
      () => prefs.render.tempBalance,
    ),
    ctx.bind(
      slider({ label: 'Smoothing', min: 0, max: 100, value: prefs.render.colorSimplify, format: (n) => `${n}%`, hint: 'Gives cleaner warm and cool areas.', onInput: (n) => ctx.setRender({ colorSimplify: n }) }),
      () => prefs.render.colorSimplify,
    ),
    tempInfo,
    h('p', { class: 'tip' }, 'Tip: Warm light usually makes cool shadows. Cool light usually makes warm shadows. Check if your photo follows this rule.'),
  );
  function updateModeGroups(): void {
    simplifyGroup.hidden = prefs.render.colorMode !== 'simplify';
    tempGroup.hidden = prefs.render.colorMode !== 'temperature';
  }
  ctx.onSync(updateModeGroups);

  // ---------- Pick colors section ----------

  const eyeBtn = button('Turn on the eyedropper', () => ctx.setEyedropper(!ctx.eyedropperOn()), { icon: icons.eyedropper, cls: 'primary' });
  function updateEyeBtn(): void {
    const on = ctx.eyedropperOn();
    eyeBtn.innerHTML = `${icons.eyedropper}<span>${on ? 'Turn off the eyedropper' : 'Turn on the eyedropper'}</span>`;
    eyeBtn.classList.toggle('primary', !on);
  }
  const selectedEl = h('div', { class: 'selected-color' });
  const pickedEl = h('div', { class: 'picked' });

  function renderSelected(): void {
    updateEyeBtn();
    if (!selected) {
      selectedEl.replaceChildren(h('p', { class: 'hint' }, 'No color is selected yet.'));
      renderDetails();
      return;
    }
    const d = colorDetails(selected.rgb);
    const p = picked.find((x) => x.id === selected!.pickedId);
    selectedEl.replaceChildren(
      h(
        'div',
        { class: 'swatch-row' },
        chip(selected.rgb, true),
        h('span', {}, h('b', {}, p ? `${picked.indexOf(p) + 1}. ${nameOf(p)}` : d.name), h('br'), h('small', {}, `${formatCode(selected.rgb, cp.colorCode)} · Value ${v(d.lightness)}`)),
      ),
      h(
        'div',
        { class: 'row' },
        p
          ? button('Remove', () => removePicked(p.id), { icon: icons.trash, cls: 'small quiet' })
          : button('Add to picked colors', addSelected, { icon: icons.plus, cls: 'small primary' }),
        button('Mix this color', () => openMixing(selected!.rgb), { icon: icons.sparkle, cls: 'small' }),
      ),
    );
    renderDetails();
  }

  function removePicked(id: number): void {
    picked = picked.filter((p) => p.id !== id);
    if (selected?.pickedId === id) selected.pickedId = null;
    renderPicked();
    renderSelected();
    refreshMarkers();
  }

  function renderPicked(): void {
    if (!picked.length) {
      pickedEl.replaceChildren(h('p', { class: 'hint' }, 'No picked colors yet. Select a color, then click "Add to picked colors".'));
      return;
    }
    pickedEl.replaceChildren(
      h(
        'div',
        { class: 'picked-grid', role: 'list' },
        ...picked.map((p, i) => {
          const b = h(
            'button',
            { type: 'button', class: 'picked-swatch', role: 'listitem', style: `--c:${css(p.rgb)}`, 'aria-pressed': String(selected?.pickedId === p.id), title: `${i + 1}. ${nameOf(p)}` },
            h('span', {}, String(i + 1)),
          );
          b.addEventListener('click', () => select(p.rgb, p.x, p.y, p.id));
          b.addEventListener('dblclick', () => {
            if (p.x >= 0) ctx.viewer.centerOn(p.x, p.y);
          });
          return b;
        }),
      ),
      h(
        'div',
        { class: 'row' },
        button(
          'Remove all',
          () => {
            if (!confirm('Remove all picked colors?')) return;
            picked = [];
            if (selected) selected.pickedId = null;
            renderPicked();
            renderSelected();
            refreshMarkers();
          },
          { icon: icons.trash, cls: 'small quiet' },
        ),
      ),
    );
  }

  // ---------- Find colors automatically ----------

  const foundEl = h('div', { class: 'palette' });
  async function findColors(): Promise<void> {
    if (!ctx.working()) return;
    found = await ctx.engine.extract(cp.extractCount, cp.extractMode);
    foundEl.replaceChildren(...swatchButtons(found));
  }
  function swatchButtons(list: (Swatch & { x?: number; y?: number })[]): HTMLElement[] {
    return list.map((s) => {
      const rgb: Rgb = [s.r, s.g, s.b];
      const d = colorDetails(rgb);
      const b = h(
        'button',
        { type: 'button', class: 'swatch-row swatch-button' },
        chip(rgb, true),
        h('span', {}, h('b', {}, d.name), h('br'), h('small', {}, `Value ${v(d.lightness)} · ${Math.round(s.share * 100)}% of the photo`)),
      );
      b.addEventListener('click', () => select(rgb, s.x ?? -1, s.y ?? -1, null));
      return b;
    });
  }

  // ---------- Details and compare ----------

  const detailsEl = h('div', { class: 'details' });
  function renderDetails(): void {
    if (!selected) {
      detailsEl.replaceChildren(h('p', { class: 'hint' }, 'Select a color to see its details.'));
      return;
    }
    const d = colorDetails(selected.rgb);
    const row = (k: string, val: Node | string) => h('tr', {}, h('th', {}, k), h('td', {}, val));
    const codes: ColorCode[] = ['hex', 'rgb', 'hsl', 'lab'];
    const compareSelect = h('select', { 'aria-label': 'Compare with a picked color' }, h('option', { value: '' }, 'Select a picked color'));
    picked.forEach((p, i) => compareSelect.append(h('option', { value: String(p.id), selected: compareWith === p.id }, `${i + 1}. ${nameOf(p)}`)));
    const compareOut = h('ul', { class: 'compare-list' });
    const showCompare = () => {
      const other = picked.find((p) => p.id === compareWith);
      compareOut.replaceChildren(
        ...(other && selected
          ? [h('li', {}, h('b', {}, `${nameOf(other)} compared with the selected color:`)), ...compareColors(selected.rgb, other.rgb).map((t) => h('li', {}, t))]
          : []),
      );
    };
    compareSelect.addEventListener('change', () => {
      compareWith = compareSelect.value ? Number(compareSelect.value) : null;
      showCompare();
    });
    showCompare();
    detailsEl.replaceChildren(
      h(
        'table',
        { class: 'keys details-table' },
        h(
          'tbody',
          {},
          row('Name', d.name),
          row('Value', v(d.lightness)),
          row('Hue', d.chroma < 5 ? 'None (gray)' : `${Math.round(d.hue)}°`),
          row('Saturation', `${Math.round(d.chroma)} (chroma) · ${d.chroma < 10 ? 'grayish' : d.chroma < 35 ? 'muted' : d.chroma < 65 ? 'clear' : 'strong'}`),
          row('Temperature', warmthWord(d.warmth)),
          row('Complement', h('span', { class: 'swatch-row' }, chip(d.complement, false, 'Complement'), formatCode(d.complement, cp.colorCode))),
          ...codes.map((c) => row(c.toUpperCase(), formatCode(selected!.rgb, c).replace(/^(RGB|HSL|LAB) /, ''))),
        ),
      ),
      h('div', { class: 'field' }, h('label', { class: 'field-label' }, 'Compare with'), compareSelect),
      compareOut,
    );
  }

  // ---------- Highlight similar colors ----------

  const matchInfo = h('p', { class: 'note' });
  const matchToggle = toggle('Highlight similar colors', !!prefs.render.matchColor, (on) => {
    if (on && !selected) {
      ctx.say('Select a color first.');
      matchToggle.set(false);
      return;
    }
    ctx.setRender({ matchColor: on && selected ? selected.rgb : null });
  });
  ctx.onSync(() => matchToggle.set(!!prefs.render.matchColor));

  // ---------- Build the tab ----------

  ctx.body.append(
    section(
      'Color view',
      'Select what the image shows.',
      ctx.bind(
        segmented<ColorMode>(
          'Color view',
          [
            { value: 'photo', label: 'Photo' },
            { value: 'simplify', label: 'Simple colors' },
            { value: 'temperature', label: 'Warm and cool' },
          ],
          prefs.render.colorMode,
          (m) => ctx.setRender({ colorMode: m, view: 'color' }),
        ),
        () => prefs.render.colorMode,
      ),
      simplifyGroup,
      tempGroup,
    ),
    section(
      'Pick colors',
      'Turn on the eyedropper. Then click the image or drag on it. Release to select the color.',
      eyeBtn,
      selectedEl,
      h('h4', { class: 'sub' }, 'Picked colors'),
      pickedEl,
      more(
        'Eyedropper and marker options',
        ctx.bind(
          segmented(
            'Sample size',
            [
              { value: '1', label: '1 pixel' },
              { value: '3', label: '3 × 3' },
              { value: '5', label: '5 × 5' },
              { value: '11', label: '11 × 11' },
            ],
            String(cp.sampleSize) as '3',
            (s) => {
              cp.sampleSize = Number(s);
              ctx.viewer.sampleSize = cp.sampleSize;
              ctx.persist();
            },
          ),
          () => String(cp.sampleSize) as '3',
        ),
        h('p', { class: 'hint' }, 'A larger sample gives the average color of an area. Use it for textured surfaces.'),
        ctx.bind(
          toggle('Magnifier', cp.loupe, (on) => {
            cp.loupe = on;
            ctx.viewer.loupeOn = on;
            ctx.persist();
          }),
          () => cp.loupe,
        ),
        ctx.bind(
          segmented(
            'Magnifier zoom',
            [
              { value: '2', label: '2×' },
              { value: '3', label: '3×' },
              { value: '4', label: '4×' },
            ],
            String(cp.loupeZoom) as '3',
            (z) => {
              cp.loupeZoom = Number(z);
              ctx.viewer.loupeZoom = cp.loupeZoom;
              ctx.persist();
            },
          ),
          () => String(cp.loupeZoom) as '3',
        ),
        ctx.bind(
          toggle('Show markers on the image', cp.showMarkers, (on) => {
            cp.showMarkers = on;
            ctx.persist();
            refreshMarkers();
          }),
          () => cp.showMarkers,
        ),
        ctx.bind(
          toggle('Show numbers', cp.markerNumbers, (on) => {
            cp.markerNumbers = on;
            ctx.persist();
            refreshMarkers();
          }),
          () => cp.markerNumbers,
        ),
      ),
    ),
    section(
      'Find colors automatically',
      null,
      ctx.bind(
        segmented<ExtractMode>(
          'Type of colors',
          [
            { value: 'dominant', label: 'Dominant', hint: 'The most common colors.' },
            { value: 'range', label: 'Range', hint: 'Colors from the darkest to the lightest.' },
            { value: 'accents', label: 'Accents', hint: 'Colors that stand out.' },
          ],
          cp.extractMode,
          (m) => {
            cp.extractMode = m;
            ctx.persist();
            void findColors();
          },
        ),
        () => cp.extractMode,
      ),
      h('p', { class: 'hint' }, 'Dominant: the most common colors. Range: dark to light. Accents: colors that stand out.'),
      ctx.bind(
        slider({
          label: 'Number of colors',
          min: 2,
          max: 12,
          value: cp.extractCount,
          onInput: (n) => {
            cp.extractCount = n;
            ctx.persist();
          },
        }),
        () => cp.extractCount,
      ),
      h(
        'div',
        { class: 'row' },
        button('Find colors', () => void findColors(), { icon: icons.sparkle }),
        button(
          'Add all to picked colors',
          () => {
            if (!found.length) return ctx.say('Click "Find colors" first.');
            for (const s of found) picked.push({ id: nextId++, rgb: [s.r, s.g, s.b], x: s.x, y: s.y, name: '' });
            renderPicked();
            refreshMarkers();
            ctx.say(`Added ${found.length} colors to the picked colors.`);
          },
          { icon: icons.plus },
        ),
      ),
      foundEl,
    ),
    section('Color details', 'Value, hue, saturation, temperature and codes of the selected color.', detailsEl),
    section(
      'Highlight similar colors',
      'Shows all areas that are close to the selected color. Other areas become gray.',
      matchToggle.el,
      ctx.bind(
        slider({
          label: 'Tolerance (ΔE)',
          min: 2,
          max: 40,
          value: prefs.render.matchTolerance,
          hint: 'A larger number includes more colors.',
          onInput: (n) => ctx.setRender({ matchTolerance: n }),
        }),
        () => prefs.render.matchTolerance,
      ),
      ctx.bind(
        segmented(
          'Style',
          [
            { value: 'highlight', label: 'Highlight' },
            { value: 'outline', label: 'Outline' },
          ],
          prefs.render.matchStyle,
          (s) => ctx.setRender({ matchStyle: s }),
        ),
        () => prefs.render.matchStyle,
      ),
      matchInfo,
    ),
    section(
      'Paint mixing',
      'Get a recipe for a color from the paints that you have. The recipes are a good start, not an exact answer.',
      button('Open paint mixing', () => openMixing(selected?.rgb ?? null), { icon: icons.sparkle, cls: 'primary' }),
    ),
    section(
      'Export',
      null,
      ctx.bind(
        segmented(
          'Swatches on the color map',
          [
            { value: 'below', label: 'Below the image' },
            { value: 'none', label: 'None' },
          ],
          cp.mapSwatches,
          (s) => {
            cp.mapSwatches = s;
            ctx.persist();
          },
        ),
        () => cp.mapSwatches,
      ),
      button('Download color map (PNG)', () => void exportColorMap(), { icon: icons.download }),
      button('Download color list (CSV)', () => exportCsv(), { icon: icons.download }),
    ),
  );

  // ---------- Exports ----------

  async function exportColorMap(): Promise<void> {
    const view = ctx.viewer.canvas;
    if (!picked.length) return ctx.say('Pick 1 or more colors first.');
    const w = view.width;
    const scale = Math.max(1, w / 900);
    const rowH = Math.round(64 * scale);
    const perRow = Math.max(1, Math.floor(w / (240 * scale)));
    const rows = cp.mapSwatches === 'below' ? Math.ceil(picked.length / perRow) : 0;
    const c = newCanvas(w, view.height + rows * rowH);
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(view, 0, 0);
    g.font = `700 ${Math.round(14 * scale)}px system-ui, sans-serif`;
    g.textBaseline = 'middle';
    picked.forEach((p, i) => {
      if (p.x < 0 || p.y < 0) return;
      const r = 9 * scale;
      g.beginPath();
      g.arc(p.x, p.y, r + 3 * scale, 0, Math.PI * 2);
      g.fillStyle = '#fff';
      g.fill();
      g.strokeStyle = '#000';
      g.lineWidth = 1.5 * scale;
      g.stroke();
      g.beginPath();
      g.arc(p.x, p.y, r, 0, Math.PI * 2);
      g.fillStyle = css(p.rgb);
      g.fill();
      g.lineWidth = 3 * scale;
      g.strokeStyle = '#000';
      g.strokeText(String(i + 1), p.x + r + 4 * scale, p.y - r);
      g.fillStyle = '#fff';
      g.fillText(String(i + 1), p.x + r + 4 * scale, p.y - r);
    });
    if (rows) {
      const cellW = w / perRow;
      picked.forEach((p, i) => {
        const x = (i % perRow) * cellW + 8 * scale;
        const y = view.height + Math.floor(i / perRow) * rowH + 8 * scale;
        const s = rowH - 16 * scale;
        g.fillStyle = css(p.rgb);
        g.fillRect(x, y, s, s);
        g.strokeStyle = '#999';
        g.lineWidth = 1;
        g.strokeRect(x, y, s, s);
        const d = colorDetails(p.rgb);
        g.fillStyle = '#111';
        g.font = `700 ${Math.round(13 * scale)}px system-ui, sans-serif`;
        g.fillText(`${i + 1}. ${nameOf(p)}`, x + s + 8 * scale, y + s * 0.3);
        g.font = `${Math.round(12 * scale)}px system-ui, sans-serif`;
        g.fillText(`${formatCode(p.rgb, cp.colorCode)} · Value ${v(d.lightness)}`, x + s + 8 * scale, y + s * 0.75);
      });
    }
    downloadBlob(await canvasToBlob(c), 'sketsi-kaveri-color-map.png');
    ctx.say('The color map is downloaded.');
  }

  function exportCsv(): void {
    if (!picked.length) return ctx.say('Pick 1 or more colors first.');
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const lines = ['Number,Name,HEX,RGB,HSL,LAB,Value,Temperature,X,Y'];
    picked.forEach((p, i) => {
      const d = colorDetails(p.rgb);
      lines.push(
        [
          i + 1,
          esc(nameOf(p)),
          formatCode(p.rgb, 'hex'),
          esc(formatCode(p.rgb, 'rgb').replace('RGB ', '')),
          esc(formatCode(p.rgb, 'hsl').replace('HSL ', '')),
          esc(formatCode(p.rgb, 'lab').replace('LAB ', '')),
          v(d.lightness),
          warmthWord(d.warmth),
          Math.round(p.x),
          Math.round(p.y),
        ].join(','),
      );
    });
    downloadBlob(new Blob([lines.join('\n')], { type: 'text/csv' }), 'sketsi-kaveri-colors.csv');
    ctx.say('The color list is downloaded.');
  }

  // ---------- Paint mixing window ----------

  const dlg = document.getElementById('dlg-mixing') as HTMLDialogElement;
  let target: Rgb | null = null;
  let recipes: Recipe[] = [];
  let recipeIndex = 0;
  let mixTab: 'match' | 'mixer' | 'paints' | 'saved' = 'match';
  const mixer = new Map<string, number>();
  let showPercent = false;

  const palettePaints = (): Paint[] => cp.palette.map((id) => PAINT_BY_ID.get(id)).filter((p): p is Paint => !!p);

  function openMixing(rgb: Rgb | null, tab: 'match' | 'mixer' | 'paints' | 'saved' | null = null): void {
    if (rgb) {
      target = rgb;
      mixTab = 'match';
      computeRecipes();
    }
    if (tab) mixTab = tab;
    renderMixing();
    if (!dlg.open) dlg.showModal();
  }

  function computeRecipes(): void {
    recipes = target && cp.palette.length ? findRecipes(target, palettePaints(), cp.recipeOptions) : [];
    recipeIndex = 0;
  }

  function partsText(r: Recipe | { parts: { paint: Paint; amount: number }[] }): HTMLElement[] {
    const whole = wholeParts(r.parts.map((p) => p.amount));
    const sum = r.parts.reduce((a, p) => a + p.amount, 0);
    return r.parts.map((p, i) =>
      h(
        'li',
        {},
        chip(p.paint.rgb, false, p.paint.name),
        ' ',
        h('b', {}, showPercent ? `${Math.round((p.amount / sum) * 100)}%` : `${whole[i]} part${whole[i] === 1 ? '' : 's'}`),
        ` ${p.paint.name} `,
        h('small', {}, p.paint.pigment),
      ),
    );
  }

  function stackBar(r: Recipe): HTMLElement {
    const sum = r.parts.reduce((a, p) => a + p.amount, 0);
    return h(
      'div',
      { class: 'stack-bar', 'aria-hidden': 'true' },
      ...r.parts.map((p) => h('span', { style: `flex:${p.amount / sum};background:${css(p.paint.rgb)}`, title: p.paint.name })),
    );
  }

  function matchView(): HTMLElement {
    const pick = h('input', { type: 'color', value: target ? formatCode(target, 'hex').toLowerCase() : '#c89070', 'aria-label': 'Target color' });
    pick.addEventListener('change', () => {
      const hex = pick.value;
      target = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
      computeRecipes();
      renderMixing();
    });
    const head = h(
      'div',
      { class: 'field color' },
      h('label', {}, 'Target color'),
      pick,
    );
    if (!target) return h('div', {}, head, h('p', { class: 'hint' }, 'Select a color in the Color tab, or choose a target color here.'));
    if (!cp.palette.length) return h('div', {}, head, h('p', { class: 'note' }, 'Your palette is empty. Open "My paints" and add paints.'));
    const r = recipes[recipeIndex];
    if (!r) return h('div', {}, head, h('p', { class: 'note' }, 'No recipe was found.'));
    const label = recipeIndex === 0 ? `Best match · ${r.parts.length} paint${r.parts.length === 1 ? '' : 's'}` : `${r.parts.length} paint${r.parts.length === 1 ? '' : 's'} (simpler)`;
    const nav = h('div', { class: 'row recipe-nav' });
    if (recipes.length > 1) {
      nav.append(
        button('Closer match', () => {
          recipeIndex = Math.max(0, recipeIndex - 1);
          renderMixing();
        }, { icon: icons.prev, cls: 'small' }),
        h('span', { class: 'hint' }, `${recipeIndex + 1} of ${recipes.length}`),
        button('Fewer paints', () => {
          recipeIndex = Math.min(recipes.length - 1, recipeIndex + 1);
          renderMixing();
        }, { icon: icons.next, cls: 'small' }),
      );
      (nav.firstElementChild as HTMLButtonElement).disabled = recipeIndex === 0;
      (nav.lastElementChild as HTMLButtonElement).disabled = recipeIndex === recipes.length - 1;
    }
    const steps = more('Mixing steps', h('ol', { class: 'steps' }, ...mixingSteps(r).map((t) => h('li', {}, t))));
    const save = button('Save recipe', () => {
      const name = prompt('Name of the color:', colorDetails(target!).name);
      if (name === null) return;
      cp.savedRecipes.unshift({
        id: Date.now(),
        name: name.trim() || 'Untitled color',
        target: target!,
        parts: r.parts.map((p) => ({ paint: p.paint.id, amount: p.amount })),
        deltaE: r.deltaE,
        created: Date.now(),
      });
      ctx.persist();
      ctx.say('The recipe is saved. Open the "Saved" tab to see it.');
    }, { icon: icons.save, cls: 'small' });
    return h(
      'div',
      {},
      head,
      h(
        'div',
        { class: 'mix-compare' },
        h('div', {}, h('div', { class: 'mix-swatch', style: `background:${css(target)}` }), h('small', {}, 'Target')),
        h('div', {}, h('div', { class: 'mix-swatch', style: `background:${css(r.rgb)}` }), h('small', {}, 'Recipe mix')),
      ),
      h('p', {}, h('b', {}, label), ` · ΔE ${r.deltaE.toFixed(1)} (${describeDeltaE(r.deltaE).toLowerCase()})`),
      stackBar(r),
      h('ul', { class: 'recipe' }, ...partsText(r)),
      nav,
      h(
        'div',
        { class: 'row' },
        button(showPercent ? 'Show parts' : 'Show percent', () => {
          showPercent = !showPercent;
          renderMixing();
        }, { cls: 'small quiet' }),
        save,
      ),
      steps,
      checkMixView(r),
    );
  }

  function checkMixView(r: Recipe): HTMLElement {
    const out = h('div', { class: 'check-mix' });
    const fileIn = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true });
    const photoCanvas = h('canvas', { class: 'mix-photo', hidden: true, 'aria-label': 'Photo of your mix. Click the paint.' });
    const colorIn = h('input', { type: 'color', value: formatCode(r.rgb, 'hex').toLowerCase(), 'aria-label': 'Color of your mix' });
    const advice = h('div', {});
    const showAdvice = (mix: Rgb) => {
      const a = adjustAdvice(mix, target!, palettePaints());
      advice.replaceChildren(
        h('div', { class: 'mix-compare' }, h('div', {}, h('div', { class: 'mix-swatch', style: `background:${css(target!)}` }), h('small', {}, 'Target')), h('div', {}, h('div', { class: 'mix-swatch', style: `background:${css(mix)}` }), h('small', {}, 'Your mix'))),
        h('p', {}, h('b', {}, `ΔE ${a.deltaE.toFixed(1)}: ${describeDeltaE(a.deltaE)}.`)),
        h('ul', {}, ...a.differences.map((t) => h('li', {}, t))),
        a.add
          ? h('p', { class: 'tip' }, `To get closer: add a little ${a.add.paint.name}, ${amountText(a.add.amount)}. Then check again.`)
          : h('p', { class: 'tip' }, a.deltaE < 2 ? 'Your mix matches the target. Well done.' : 'No single paint makes the mix much closer. Mix the recipe again.'),
      );
    };
    colorIn.addEventListener('change', () => {
      const hex = colorIn.value;
      showAdvice([parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]);
    });
    fileIn.addEventListener('change', async () => {
      const f = fileIn.files?.[0];
      fileIn.value = '';
      if (!f) return;
      const img = await loadBlob(f);
      const s = Math.min(1, 480 / Math.max(img.width, img.height));
      photoCanvas.width = Math.round(img.width * s);
      photoCanvas.height = Math.round(img.height * s);
      photoCanvas.getContext('2d')!.drawImage(img, 0, 0, photoCanvas.width, photoCanvas.height);
      photoCanvas.hidden = false;
      ctx.say('Click the paint in the photo.');
    });
    photoCanvas.addEventListener('click', (e) => {
      const rect = photoCanvas.getBoundingClientRect();
      const x = Math.round(((e.clientX - rect.left) / rect.width) * photoCanvas.width);
      const y = Math.round(((e.clientY - rect.top) / rect.height) * photoCanvas.height);
      const d = photoCanvas.getContext('2d')!.getImageData(Math.max(0, x - 3), Math.max(0, y - 3), 7, 7).data;
      let rr = 0;
      let gg = 0;
      let bb = 0;
      for (let i = 0; i < d.length; i += 4) {
        rr += d[i];
        gg += d[i + 1];
        bb += d[i + 2];
      }
      const n = d.length / 4;
      showAdvice([Math.round(rr / n), Math.round(gg / n), Math.round(bb / n)]);
    });
    out.append(
      h('h4', { class: 'sub' }, 'Check my mix'),
      h(
        'ol',
        { class: 'steps' },
        h('li', {}, 'Mix the recipe. Put a thick, even spot of paint on white paper.'),
        h('li', {}, 'Take a photo of the paint in good, even light. Avoid glare and shadows.'),
        h('li', {}, 'Click the paint in the photo. Or set the color of your mix with the color box.'),
      ),
      h('div', { class: 'row' }, button('Photo of my mix', () => fileIn.click(), { icon: icons.camera, cls: 'small' }), h('label', { class: 'inline' }, 'Mix color ', colorIn)),
      fileIn,
      photoCanvas,
      advice,
      h('p', { class: 'hint small' }, 'Camera colors are not exact. Use the advice as a guide, and trust your eyes.'),
    );
    return out;
  }

  function mixerView(): HTMLElement {
    const paints = palettePaints();
    const parts = paints.map((p) => ({ paint: p, amount: mixer.get(p.id) ?? 0 })).filter((p) => p.amount > 0);
    const count = parts.reduce((a, p) => a + p.amount, 0);
    const mix = count ? mixPaints(parts) : null;
    const rows = paints.map((p) => {
      const n = mixer.get(p.id) ?? 0;
      const minus = button('', () => {
        mixer.set(p.id, Math.max(0, n - 1));
        renderMixing();
      }, { icon: icons.minus, cls: 'round small', title: `Remove 1 part of ${p.name}` });
      minus.setAttribute('aria-label', `Remove 1 part of ${p.name}`);
      minus.disabled = n === 0;
      const plus = button('', () => {
        mixer.set(p.id, n + 1);
        renderMixing();
      }, { icon: icons.plus, cls: 'round small', title: `Add 1 part of ${p.name}` });
      plus.setAttribute('aria-label', `Add 1 part of ${p.name}`);
      return h('li', { class: 'mixer-row' }, chip(p.rgb, true), h('span', { class: 'grow' }, p.name), minus, h('b', { class: 'count' }, String(n)), plus);
    });
    const dE = mix && target ? deltaE2000(rgbToLab(...mix), rgbToLab(...target)) : null;
    return h(
      'div',
      {},
      h('p', { class: 'hint' }, 'Add parts of your paints. See the color that they make. No paint is used.'),
      h(
        'div',
        { class: 'mix-compare' },
        target ? h('div', {}, h('div', { class: 'mix-swatch', style: `background:${css(target)}` }), h('small', {}, 'Target')) : null,
        h('div', {}, h('div', { class: 'mix-swatch', style: `background:${mix ? css(mix) : 'repeating-linear-gradient(45deg,#ddd 0 6px,#fff 6px 12px)'}` }), h('small', {}, `Mix (${count} part${count === 1 ? '' : 's'})`)),
      ),
      dE !== null ? h('p', {}, `ΔE to the target: ${dE.toFixed(1)} (${describeDeltaE(dE).toLowerCase()}).`) : null,
      h('ul', { class: 'mixer' }, ...rows),
      h(
        'div',
        { class: 'row' },
        button('Start from the recipe', () => {
          const r = recipes[recipeIndex];
          if (!r) return ctx.say('Get a recipe in the Match tab first.');
          mixer.clear();
          const whole = wholeParts(r.parts.map((p) => p.amount));
          r.parts.forEach((p, i) => mixer.set(p.paint.id, whole[i]));
          renderMixing();
        }, { cls: 'small' }),
        button('Empty the mix', () => {
          mixer.clear();
          renderMixing();
        }, { icon: icons.trash, cls: 'small quiet' }),
      ),
    );
  }

  function paintsView(): HTMLElement {
    const search = h('input', { type: 'text', placeholder: 'Search by name or pigment code (for example PB29)', 'aria-label': 'Search paints' });
    const list = h('ul', { class: 'paint-list' });
    const fill = () => {
      const q = search.value.trim().toLowerCase();
      list.replaceChildren(
        ...PAINTS.filter((p) => !q || p.name.toLowerCase().includes(q) || p.pigment.toLowerCase().includes(q)).map((p) => {
          const id = `paint-${p.id}`;
          const box = h('input', { type: 'checkbox', id, checked: cp.palette.includes(p.id) });
          box.addEventListener('change', () => {
            cp.palette = box.checked ? [...cp.palette, p.id] : cp.palette.filter((x) => x !== p.id);
            ctx.persist();
            computeRecipes();
          });
          return h('li', {}, box, h('label', { for: id }, chip(p.rgb), ` ${p.name} `, h('small', {}, p.pigment)));
        }),
      );
    };
    search.addEventListener('input', fill);
    fill();
    const presets = h('select', { 'aria-label': 'Load a ready-made palette' }, h('option', { value: '' }, 'Load a ready-made palette…'), ...PALETTE_PRESETS.map((p) => h('option', { value: p.id }, p.name)));
    presets.addEventListener('change', () => {
      const p = PALETTE_PRESETS.find((x) => x.id === presets.value);
      if (!p) return;
      cp.palette = p.paints.slice();
      ctx.persist();
      computeRecipes();
      renderMixing();
      ctx.say(`Loaded the ${p.name} palette.`);
    });
    return h(
      'div',
      {},
      h('p', { class: 'hint' }, `Your palette has ${cp.palette.length} paints. Recipes use only these paints.`),
      h('div', { class: 'field' }, presets),
      segmented(
        'Paints per recipe',
        [
          { value: 'all', label: 'As needed' },
          { value: 'fewer', label: 'Fewer' },
          { value: 'fewest', label: 'Fewest' },
        ],
        cp.recipeOptions.paintsPerRecipe,
        (v2) => {
          cp.recipeOptions.paintsPerRecipe = v2;
          ctx.persist();
          computeRecipes();
        },
      ).el,
      h('p', { class: 'hint' }, 'As needed: the closest match. Fewer: drops a paint if you cannot see the difference. Fewest: the simplest recipe that looks right.'),
      segmented(
        'Simpler recipes',
        [
          { value: 'none', label: 'None' },
          { value: 'close', label: 'Close' },
          { value: 'wider', label: 'Wider' },
        ],
        cp.recipeOptions.alternatives,
        (v2) => {
          cp.recipeOptions.alternatives = v2;
          ctx.persist();
          computeRecipes();
        },
      ).el,
      h('p', { class: 'hint' }, 'Close: simpler recipes with a small difference. Wider: also recipes with a larger difference.'),
      search,
      list,
      h('p', { class: 'hint small' }, 'The paint colors are typical colors. Real paints differ by brand and by medium.'),
    );
  }

  function savedView(): HTMLElement {
    if (!cp.savedRecipes.length) return h('p', { class: 'hint' }, 'No saved recipes yet. Click "Save recipe" in the Match tab.');
    const items = cp.savedRecipes.map((s) => {
      const paints = s.parts.map((p) => ({ paint: PAINT_BY_ID.get(p.paint)!, amount: p.amount })).filter((p) => p.paint);
      const del = button('', () => {
        if (!confirm(`Delete the recipe "${s.name}"?`)) return;
        cp.savedRecipes = cp.savedRecipes.filter((x) => x.id !== s.id);
        ctx.persist();
        renderMixing();
      }, { icon: icons.trash, cls: 'small quiet icon-only', title: 'Delete' });
      del.setAttribute('aria-label', `Delete ${s.name}`);
      const open = button('Open', () => {
        target = s.target;
        mixTab = 'match';
        computeRecipes();
        renderMixing();
      }, { cls: 'small' });
      return h(
        'li',
        { class: 'saved-recipe' },
        chip(s.target, true, 'Target'),
        h('div', { class: 'grow' }, h('b', {}, s.name), h('ul', { class: 'recipe small' }, ...partsText({ parts: paints }))),
        open,
        del,
      );
    });
    return h(
      'div',
      {},
      h('ul', { class: 'saved-list' }, ...items),
      h(
        'div',
        { class: 'row' },
        button('Download recipe cards (PDF)', () => void recipesPdf(), { icon: icons.print, cls: 'small' }),
        button('Download recipes (CSV)', () => recipesCsv(), { icon: icons.download, cls: 'small' }),
      ),
    );
  }

  function recipesCsv(): void {
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const lines = ['Name,Target HEX,Recipe,Delta E'];
    for (const s of cp.savedRecipes) {
      const whole = wholeParts(s.parts.map((p) => p.amount));
      const text = s.parts.map((p, i) => `${whole[i]} ${PAINT_BY_ID.get(p.paint)?.name ?? p.paint}`).join(' + ');
      lines.push([esc(s.name), formatCode(s.target, 'hex'), esc(text), s.deltaE.toFixed(1)].join(','));
    }
    downloadBlob(new Blob([lines.join('\n')], { type: 'text/csv' }), 'sketsi-kaveri-recipes.csv');
  }

  async function recipesPdf(): Promise<void> {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const m = 14;
    let y = m + 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('Paint recipes', m, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Made with Sketsi-kaveri · ${new Date().toLocaleDateString()} · Recipes are estimates. Real paints differ by brand.`, m, y + 6);
    y += 14;
    for (const s of cp.savedRecipes) {
      if (y > 270) {
        doc.addPage();
        y = m;
      }
      doc.setFillColor(...s.target);
      doc.rect(m, y, 18, 18, 'F');
      const mix = mixPaints(s.parts.map((p) => ({ paint: PAINT_BY_ID.get(p.paint)!, amount: p.amount })).filter((p) => p.paint));
      doc.setFillColor(...mix);
      doc.rect(m + 19, y, 18, 18, 'F');
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text(s.name, m + 42, y + 5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      const whole = wholeParts(s.parts.map((p) => p.amount));
      doc.text(s.parts.map((p, i) => `${whole[i]} ${PAINT_BY_ID.get(p.paint)?.name ?? p.paint}`).join(' + '), m + 42, y + 11, { maxWidth: 150 });
      doc.text(`Target ${formatCode(s.target, 'hex')} · ΔE ${s.deltaE.toFixed(1)}`, m + 42, y + 16);
      y += 24;
    }
    doc.save('sketsi-kaveri-recipes.pdf');
  }

  function renderMixing(): void {
    const tabs: { id: typeof mixTab; label: string }[] = [
      { id: 'match', label: 'Match' },
      { id: 'mixer', label: 'Mixer' },
      { id: 'paints', label: 'My paints' },
      { id: 'saved', label: 'Saved' },
    ];
    const close = h('button', { type: 'button', class: 'btn icon-only', 'aria-label': 'Close' });
    close.innerHTML = icons.close;
    close.addEventListener('click', () => dlg.close());
    const tabRow = h('div', { class: 'segmented mix-tabs', role: 'tablist' });
    for (const t of tabs) {
      const b = h('button', { type: 'button', role: 'tab', class: 'seg', 'aria-selected': String(t.id === mixTab), 'aria-checked': String(t.id === mixTab) }, t.label);
      b.addEventListener('click', () => {
        mixTab = t.id;
        renderMixing();
      });
      tabRow.append(b);
    }
    const body = mixTab === 'match' ? matchView() : mixTab === 'mixer' ? mixerView() : mixTab === 'paints' ? paintsView() : savedView();
    dlg.replaceChildren(
      h('div', { class: 'dialog-head' }, h('h2', { id: 'dlg-mixing-title' }, 'Paint mixing'), close),
      h('div', { class: 'dialog-body' }, tabRow, body),
    );
  }
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });

  // ---------- Updates from the app ----------

  renderSelected();
  renderPicked();
  updateModeGroups();

  return {
    /** The eyedropper picked a point. */
    onPick(rgb: Rgb, x: number, y: number): void {
      select(rgb, x, y, null);
    },
    onRender(result: RenderResult): void {
      colorsList.replaceChildren(...(result.colors ? swatchButtons(result.colors.slice(0, 16)) : []));
      tempInfo.textContent = result.temperature
        ? `Warmer: ${Math.round(result.temperature.warm * 100)}% of the image. Cooler: ${Math.round(result.temperature.cool * 100)}%. The photo as a whole is ${warmthWord(result.temperature.middle).toLowerCase()}.`
        : '';
      tempInfo.hidden = !result.temperature;
      matchInfo.textContent = result.matchShare !== null ? `${Math.round(result.matchShare * 100)}% of the image is close to the selected color.` : '';
      matchInfo.hidden = result.matchShare === null;
      refreshMarkers();
      updateEyeBtn();
    },
    eyedropperChanged(): void {
      updateEyeBtn();
    },
    /** A new photo: markers belong to the old photo, so remove them. */
    reset(list: PickedColor[] = []): void {
      picked = list.map((p) => ({ ...p }));
      nextId = Math.max(1, ...picked.map((p) => p.id + 1));
      selected = null;
      found = [];
      foundEl.replaceChildren();
      if (prefs.render.matchColor) ctx.setRender({ matchColor: null });
      renderPicked();
      renderSelected();
      refreshMarkers();
    },
    /** Crop, rotate or flip: the old marker places are wrong now. Keep the colors, remove the markers. */
    imageChanged(): void {
      if (!picked.some((p) => p.x >= 0)) return;
      picked = picked.map((p) => ({ ...p, x: -1, y: -1 }));
      if (selected) {
        selected.x = -1;
        selected.y = -1;
      }
      refreshMarkers();
      ctx.say('The photo changed shape, so the markers are removed. The picked colors stay in the list.');
    },
    getPicked: (): PickedColor[] => picked.map((p) => ({ ...p })),
    refreshMarkers,
    refreshText(): void {
      renderSelected();
      renderPicked();
    },
    openMixing,
  };
}

export type ColorUi = ReturnType<typeof createColorUi>;
