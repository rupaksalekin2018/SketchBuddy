import './style.css';
import { LESSONS } from './content/learn';
import { boldHtml, MATERIALS, MISTAKES, TUTORIAL, TUTORIAL_SUMMARY, TUTORIAL_TITLE, type TutorialStep } from './content/tutorial';
import { AiEngine, Engine } from './engine';
import { composeView, downloadPng, downloadPrintSheet } from './export';
import { createColorUi, DEFAULT_COLOR_PREFS, type ColorPrefs, type PickedColor } from './color-ui';
import type { PathPractice, Worksheet } from './content/path';
import { createPathView } from './path-ui';
import { lightnessToGray } from './filters/color';
import { valueKey } from './filters/quantize';
import { formatValue, VALUE_SCALE_NAMES, type ColorCode, type Rgb, type ValueScale } from './filters/colorinfo';
import type { Swatch } from './filters/palette';
import {
  aiInput,
  canvasToBlob,
  combineCrop,
  flipCropH,
  flipCropV,
  imageData,
  loadBlob,
  makeWorking,
  newCanvas,
  NO_EDITS,
  rotateEdits,
  sampleImage,
  type Edits,
} from './image/source';
import type { RenderResult } from './pipeline';
import {
  DEFAULT_GUIDES,
  DEFAULT_RENDER,
  MAX_LEVELS,
  MIN_LEVELS,
  type GuideSettings,
  type OutlineColor,
  type RenderSettings,
  type SketchMode,
  type View,
} from './settings';
import { gallery, loadPrefs, savePrefs, type Study } from './storage';
import { beep, Timer } from './timer';
import { $, button, h, more, section, segmented, slider, toggle, type Control } from './ui/dom';
import { icons } from './ui/icons';
import { lineAngle, lineLength, Viewer, type DrawingOverlay, type Line } from './ui/viewer';

// ---------- State ----------

type TabId = 'photo' | 'values' | 'color' | 'sketch' | 'guides' | 'practice' | 'save';

interface Prefs {
  render: RenderSettings;
  guides: GuideSettings;
  tab: TabId;
  aiQuality: number;
  sound: boolean;
  exportGuides: boolean;
  timerSeconds: number;
  /** Go to the next photo of the photo set when the timer ends. */
  autoNext: boolean;
  theme: 'auto' | 'light' | 'dark';
  textSize: 'normal' | 'large';
  /** Show the grey help text under the controls. */
  hints: boolean;
  /** The welcome window was shown. */
  welcomed: boolean;
  /** The current step of the portrait tutorial. -1 means "not started". */
  tutorialStep: number;
  /** Ticked items of "Check your drawing", for each tutorial step. */
  tutorialChecks: Record<string, boolean[]>;
  /** Color tab settings, paint palette and saved recipes. */
  color: ColorPrefs;
  /** Add a line with the settings at the bottom of exported images. */
  exportDetails: boolean;
  /** 12-month path: the current stage, the ticks and the worksheets. */
  pathStage: number;
  pathDone: Record<string, boolean>;
  worksheets: Worksheet[];
  /** The Learn window shows the lessons or the 12-month path. */
  learnMode: 'lessons' | 'path';
}

const DEFAULT_PREFS: Prefs = {
  render: DEFAULT_RENDER,
  guides: DEFAULT_GUIDES,
  tab: 'values',
  aiQuality: 768,
  sound: true,
  exportGuides: true,
  timerSeconds: 60,
  autoNext: true,
  theme: 'auto',
  textSize: 'normal',
  hints: true,
  welcomed: false,
  tutorialStep: -1,
  tutorialChecks: {},
  color: DEFAULT_COLOR_PREFS,
  exportDetails: true,
  pathStage: 0,
  pathDone: {},
  worksheets: [],
  learnMode: 'lessons',
};

const prefs: Prefs = loadPrefs(structuredClone(DEFAULT_PREFS));
prefs.render.highlight = -1;
prefs.render.matchColor = null;

/** A value (lightness 0–1) on the value scale that the user selected. */
const fmtValue = (l: number) => formatValue(l, prefs.color.valueScale);

let original: HTMLCanvasElement | null = null;
let working: HTMLCanvasElement | null = null;
let edits: Edits = structuredClone(NO_EDITS);
let photoName = 'Sample still life';
let last: RenderResult | null = null;
let imageVersion = 0;
let aiVersion = -1;
let aiRunning = false;
let drawing: DrawingOverlay | null = null;

const syncers: (() => void)[] = [];
const onSync = (fn: () => void) => syncers.push(fn);
const syncAll = () => syncers.forEach((fn) => fn());

// ---------- Status messages ----------

const statusMsg = $('#status-msg');
let statusTimer = 0;
function say(message: string, keep = false): void {
  statusMsg.textContent = message;
  window.clearTimeout(statusTimer);
  if (!keep) statusTimer = window.setTimeout(() => (statusMsg.textContent = ''), 6000);
}

// ---------- Viewer and engine ----------

const viewerEl = $('#viewer');
const viewer = new Viewer(viewerEl);
const busy = $('#busy');
let busyTimer = 0;

viewer.onZoom = (scale) => ($('#status-zoom').textContent = `Zoom ${Math.round(scale * 100)}%`);
viewer.onCompare = (p) => compareSlider.set(Math.round(p));

/**
 * The render is done: hide "Working…".
 * data-state on #busy is "working" from the request to the newest result. The smoke test waits for it.
 */
function renderDone(): void {
  if (engine.hasQueued) return;
  window.clearTimeout(busyTimer);
  busy.hidden = true;
  busy.dataset.state = 'idle';
}

const engine = new Engine(
  (result) => {
    renderDone();
    last = result;
    viewer.showResult(result.rgba, result.w, result.h);
    updateValueViews();
    updateAiNote();
    colorUi.onRender(result);
  },
  (message) => {
    renderDone();
    say(`Error: ${message}`);
  },
);
const ai = new AiEngine();

function render(): void {
  if (!working) return;
  window.clearTimeout(busyTimer);
  busyTimer = window.setTimeout(() => (busy.hidden = false), 200);
  busy.dataset.state = 'working';
  engine.render({ ...prefs.render });
}

let saveTimer = 0;
function persist(): void {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => savePrefs(prefs), 300);
}

// ---------- Undo and redo ----------

type Snapshot = { render: RenderSettings; guides: GuideSettings };
const past: Snapshot[] = [];
const future: Snapshot[] = [];
let lastRecord = 0;
const snapshot = (): Snapshot => structuredClone({ render: prefs.render, guides: prefs.guides });

/** Saves the settings before a change. Fast changes (a slider drag) become one step. */
function record(): void {
  const now = performance.now();
  if (now - lastRecord > 800) {
    past.push(snapshot());
    if (past.length > 100) past.shift();
    future.length = 0;
    updateUndoButtons();
  }
  lastRecord = now;
}

function restore(s: Snapshot): void {
  Object.assign(prefs.render, s.render);
  Object.assign(prefs.guides, s.guides);
  viewer.setGuides(prefs.guides);
  persist();
  syncAll();
  render();
  updateUndoButtons();
}

function undo(): void {
  const s = past.pop();
  if (!s) return say('There is nothing to undo.');
  future.push(snapshot());
  lastRecord = 0;
  restore(s);
  say('Undo.');
}

function redo(): void {
  const s = future.pop();
  if (!s) return say('There is nothing to redo.');
  past.push(snapshot());
  lastRecord = 0;
  restore(s);
  say('Redo.');
}

function setRender(patch: Partial<RenderSettings>, track = true): void {
  if (track) record();
  Object.assign(prefs.render, patch);
  persist();
  syncAll();
  render();
}

function setGuides(patch: Partial<GuideSettings>): void {
  record();
  Object.assign(prefs.guides, patch);
  persist();
  viewer.setGuides(prefs.guides);
  syncAll();
}

async function useOriginal(canvas: HTMLCanvasElement, name: string): Promise<void> {
  original = canvas;
  photoName = name;
  edits = structuredClone(NO_EDITS);
  setRender({ highlight: -1 }, false);
  colorUi.reset();
  await rebuild(true);
  say(`Opened: ${name}`);
}

async function rebuild(refit: boolean, geometryChanged = false): Promise<void> {
  if (geometryChanged) colorUi.imageChanged();
  if (!original) return;
  working = makeWorking(original, edits);
  imageVersion++;
  viewer.setImageSize(working.width, working.height, refit);
  viewer.setOriginal(working);
  viewer.setGuides(prefs.guides);
  if (drawing) viewer.setDrawing(drawing);
  $('#status-size').textContent = `${working.width} × ${working.height} px`;
  await engine.setImage(imageData(working));
  render();
}

async function openFile(file: File | Blob | null | undefined, name?: string): Promise<void> {
  if (!file) return;
  if (file.type && !file.type.startsWith('image/')) {
    say('This file is not an image. Choose a JPG, PNG, WebP or HEIC photo.');
    return;
  }
  try {
    busy.hidden = false;
    const canvas = await loadBlob(file);
    await useOriginal(canvas, name ?? ('name' in file ? (file as File).name : 'Pasted image'));
  } catch (e) {
    busy.hidden = true;
    say(e instanceof Error ? e.message : 'Could not open this image.');
  }
}

// ---------- Photo set (many photos) ----------

let photoSet: File[] = [];
let photoIndex = 0;
const setNav = $('#set-nav');
const setCount = h('span', { class: 'set-count', 'aria-live': 'polite' });

/** Opens one photo, or a photo set if there are 2 or more photos. */
async function openFiles(list: FileList | File[] | null | undefined): Promise<void> {
  const files = [...(list ?? [])].filter((f) => !f.type || f.type.startsWith('image/'));
  if (!files.length) {
    if (list && list.length) say('These files are not images. Choose JPG, PNG, WebP or HEIC photos.');
    return;
  }
  photoSet = files.length > 1 ? files : [];
  photoIndex = 0;
  updateSetNav();
  await openFile(files[0]);
  if (photoSet.length) say(`Opened ${photoSet.length} photos. Use the arrows (or the ← and → keys) to change the photo.`);
}

async function goPhoto(delta: number): Promise<void> {
  if (photoSet.length < 2) return;
  photoIndex = (photoIndex + delta + photoSet.length) % photoSet.length;
  updateSetNav();
  await openFile(photoSet[photoIndex]);
}

function updateSetNav(): void {
  setNav.hidden = photoSet.length < 2;
  setCount.textContent = `${photoIndex + 1} / ${photoSet.length}`;
}

// ---------- Top bar ----------

$('#logo').innerHTML = icons.logo;
function labelButton(id: string, icon: string, label: string, onClick: () => void): void {
  const b = $(id);
  b.innerHTML = `${icon}<span class="label">${label}</span>`;
  b.setAttribute('aria-label', label);
  b.addEventListener('click', onClick);
}
const filePhoto = $('#file-photo') as HTMLInputElement;
const fileCamera = $('#file-camera') as HTMLInputElement;
const fileDrawing = $('#file-drawing') as HTMLInputElement;
filePhoto.addEventListener('change', () => {
  const files = [...(filePhoto.files ?? [])];
  filePhoto.value = '';
  void openFiles(files);
});
fileCamera.addEventListener('change', () => {
  photoSet = [];
  updateSetNav();
  void openFile(fileCamera.files?.[0], 'Camera photo');
  fileCamera.value = '';
});
labelButton('#btn-open', icons.open, 'Open photo', () => filePhoto.click());
labelButton('#btn-camera', icons.camera, 'Camera', () => fileCamera.click());
labelButton('#btn-gallery', icons.gallery, 'Gallery', () => void openGallery());
labelButton('#btn-learn', icons.learn, 'Learn', () => openLearn());
labelButton('#btn-help', icons.help, 'Help and settings', () => openHelp());
labelButton('#btn-focus', icons.focus, 'Focus mode', () => setFocus(true));

function setFocus(on: boolean): void {
  document.body.classList.toggle('focus', on);
  $('#focus-exit').hidden = !on;
  if (on) say('Focus mode. Press Esc to show the controls again.');
  requestAnimationFrame(() => viewer.fit());
}
const focusExit = $('#focus-exit');
focusExit.append(button('Show controls', () => setFocus(false), { icon: icons.close, cls: 'small' }));

// ---------- Image toolbar ----------

const toolbar = $('#toolbar');
const viewSwitch = segmented<View>(
  'View',
  [
    { value: 'photo', label: 'Photo', hint: 'The photo (key 1)' },
    { value: 'values', label: 'Values', hint: 'Tone groups (key 2)' },
    { value: 'color', label: 'Color', hint: 'Colors, warm and cool (key 4)' },
    { value: 'sketch', label: 'Sketch', hint: 'Drawing guide (key 3)' },
  ],
  prefs.render.view,
  (v) => setView(v),
  'view-switch',
);
onSync(() => viewSwitch.set(prefs.render.view));

function toolButton(icon: string, label: string, onClick: () => void, key?: string): HTMLButtonElement {
  const b = h('button', { type: 'button', class: 'tool', title: key ? `${label} (${key})` : label, 'aria-label': label });
  b.innerHTML = icon;
  b.addEventListener('click', onClick);
  return b;
}
/** Buttons that are hidden on phones. The same action is in a panel tab, or you can pinch to zoom. */
function wideOnly(b: HTMLButtonElement): HTMLButtonElement {
  b.classList.add('wide-only');
  return b;
}
const eyedropperBtn = toolButton(icons.eyedropper, 'Eyedropper: click the image to read a value', () => setEyedropper(viewer.tool !== 'eyedropper'), 'I');
function setEyedropper(on: boolean): void {
  if (viewer.tool === 'crop') return;
  if (on) setMeasure(false);
  viewer.setTool(on ? 'eyedropper' : 'move');
  eyedropperBtn.setAttribute('aria-pressed', String(on));
  if (on) say('Eyedropper is on. Click the image, or drag on it and release, to read a value.');
  else {
    probeEl.hidden = true;
    $('#status-value').textContent = '';
  }
  colorUi.eyedropperChanged();
}
eyedropperBtn.setAttribute('aria-pressed', 'false');

const measureBtn = toolButton(icons.ruler, 'Measure: drag on the image to measure an angle and a length', () => setMeasure(viewer.tool !== 'measure'), 'K');
measureBtn.setAttribute('aria-pressed', 'false');
const undoBtn = toolButton(icons.undo, 'Undo', () => undo(), 'Ctrl+Z');
const redoBtn = toolButton(icons.redo, 'Redo', () => redo(), 'Ctrl+Y');
function updateUndoButtons(): void {
  undoBtn.disabled = past.length === 0;
  redoBtn.disabled = future.length === 0;
}

toolbar.append(
  viewSwitch.el,
  h('span', { class: 'sep' }),
  eyedropperBtn,
  measureBtn,
  wideOnly(toolButton(icons.zoomOut, 'Zoom out', () => viewer.zoomBy(1 / 1.25), '−')),
  wideOnly(toolButton(icons.fit, 'Fit to screen', () => viewer.fit(), '0')),
  wideOnly(toolButton(icons.zoomIn, 'Zoom in', () => viewer.zoomBy(1.25), '+')),
  h('span', { class: 'sep' }),
  wideOnly(toolButton(icons.flipH, 'Flip left to right', () => void flip('h'), 'F')),
  wideOnly(toolButton(icons.rotate, 'Rotate 90°', () => void rotate(), 'R')),
  wideOnly(toolButton(icons.crop, 'Crop', () => startCrop())),
  h('span', { class: 'sep' }),
  undoBtn,
  redoBtn,
);
updateUndoButtons();

{
  const prev = toolButton(icons.prev, 'Previous photo', () => void goPhoto(-1), '←');
  const next = toolButton(icons.next, 'Next photo', () => void goPhoto(1), '→');
  setNav.append(prev, setCount, next);
}

// ---------- Measure ----------

const measureBar = $('#measure-bar');
const measureInfo = h('span', { class: 'measure-info' }, 'Drag on the image to measure.');
let unitLength = 0;

function describeLine(l: Line): string {
  const angle = lineAngle(l);
  const len = lineLength(l);
  const size = unitLength > 0 ? `${(len / unitLength).toFixed(2)} units` : `${((len / Math.max(1, viewer.w)) * 100).toFixed(1)}% of the width`;
  const near = (a: number) => Math.abs(angle - a) < 1.5;
  const dir = near(0) || near(180) ? ' (horizontal)' : near(90) ? ' (vertical)' : '';
  return `${Math.round(angle)}°${dir} · ${size}`;
}
viewer.measureText = describeLine;
viewer.onMeasure = (l) => {
  measureInfo.textContent = describeLine(l);
  say(`Angle ${Math.round(lineAngle(l))}°. Length ${describeLine(l).split(' · ')[1]}.`);
};

measureBar.append(
  measureInfo,
  button(
    'Use as unit',
    () => {
      if (!viewer.measureLine) return say('Draw a line first. Then click "Use as unit".');
      viewer.unitLine = viewer.measureLine;
      unitLength = lineLength(viewer.measureLine);
      viewer.measureLine = null;
      viewer.drawMeasure();
      measureInfo.textContent = 'Unit is set. Measure other lengths now.';
      say('The unit is set. Other lengths show as a number of units.');
    },
    { cls: 'small', title: 'Use this length as 1 unit. For example, the height of the head.' },
  ),
  button(
    'Clear',
    () => {
      unitLength = 0;
      viewer.clearMeasure(true);
      measureInfo.textContent = 'Drag on the image to measure.';
    },
    { icon: icons.trash, cls: 'small' },
  ),
  button('Done', () => setMeasure(false), { icon: icons.check, cls: 'small primary' }),
);

function setMeasure(on: boolean): void {
  if (viewer.tool === 'crop') return;
  if (on && viewer.tool === 'eyedropper') setEyedropper(false);
  viewer.setTool(on ? 'measure' : 'move');
  measureBtn.setAttribute('aria-pressed', String(on));
  const wasOn = !measureBar.hidden;
  measureBar.hidden = !on;
  // Fit again only when the bar opens or closes. Then the zoom does not change without a reason.
  if (wasOn !== on) fitAboveBar(on ? measureBar : null);
  if (on) say('Measure is on. Drag on the image to draw a line.');
  else {
    // "Done" removes all lines and the unit.
    unitLength = 0;
    viewer.clearMeasure(true);
    measureInfo.textContent = 'Drag on the image to measure.';
  }
}

// ---------- Live value under the mouse ----------

let hoverBusy = false;
let hoverNext: { x: number; y: number } | null = null;
viewer.onHover = (x, y) => {
  hoverNext = { x, y };
  if (hoverBusy) return;
  hoverBusy = true;
  void (async () => {
    while (hoverNext) {
      const p = hoverNext;
      hoverNext = null;
      const probe = await engine.probe(p.x, p.y, prefs.color.sampleSize);
      if (probe && viewer.tool === 'eyedropper') {
        const n = last?.values.n ?? 0;
        $('#status-value').textContent = `Value ${fmtValue(probe.lightness)}${n && probe.band >= 0 ? ` · Tone ${probe.band + 1} of ${n}` : ''}`;
      }
    }
    hoverBusy = false;
  })();
};

function setView(v: View): void {
  setRender({ view: v });
  if (v === 'sketch' && prefs.render.sketchMode === 'ai') maybeAutoAi();
}

async function flip(axis: 'h' | 'v'): Promise<void> {
  if (!original) return;
  if (axis === 'h') edits = { ...edits, flipH: !edits.flipH, crop: flipCropH(edits.crop) };
  else edits = { ...edits, flipV: !edits.flipV, crop: flipCropV(edits.crop) };
  await rebuild(false, true);
  say(axis === 'h' ? 'Flipped left to right.' : 'Flipped top to bottom.');
}

async function rotate(): Promise<void> {
  if (!original) return;
  edits = rotateEdits(edits);
  await rebuild(true, true);
  say('Rotated 90°.');
}

const cropBar = $('#crop-bar');

/** Fits the image above a bar at the bottom of the image area (or uses the full area). */
function fitAboveBar(bar: HTMLElement | null): void {
  viewer.bottomInset = bar ? bar.offsetHeight + 24 : 0;
  viewer.fit();
}
/** Crop shapes. The value is width / height in portrait. */
const CROP_SHAPES: [string, number][] = [
  ['Free', 0],
  ['Square (1:1)', 1],
  ['8 × 10 in (4:5)', 0.8],
  ['9 × 12 in (3:4)', 0.75],
  ['11 × 14 in', 11 / 14],
  ['12 × 16 in (3:4)', 0.75],
  ['16 × 20 in (4:5)', 0.8],
  ['18 × 24 in (3:4)', 0.75],
  ['2:3 (photo)', 2 / 3],
  ['A4, A3, A5 paper', 1 / Math.SQRT2],
  ['30 × 40 cm (3:4)', 0.75],
  ['50 × 70 cm', 5 / 7],
];
const cropShape = h('select', { 'aria-label': 'Crop shape' }, ...CROP_SHAPES.map(([name], i) => h('option', { value: String(i) }, name)));
const cropTurn = h('select', { 'aria-label': 'Orientation' }, h('option', { value: 'portrait' }, 'Portrait'), h('option', { value: 'landscape' }, 'Landscape'));
function cropRatio(): number | null {
  const r = CROP_SHAPES[Number(cropShape.value)][1];
  if (!r) return null;
  return cropTurn.value === 'landscape' ? 1 / r : r;
}
cropShape.addEventListener('change', () => viewer.setCropRatio(cropRatio()));
cropTurn.addEventListener('change', () => viewer.setCropRatio(cropRatio()));
cropBar.append(
  h('span', {}, 'Drag the box or its corners.'),
  cropShape,
  cropTurn,
  button('Apply crop', () => void applyCrop(), { icon: icons.check, cls: 'primary small' }),
  button('Cancel', () => cancelCrop(), { icon: icons.close, cls: 'small' }),
);
function startCrop(): void {
  if (!working) return;
  setEyedropper(false);
  cropBar.hidden = false;
  fitAboveBar(cropBar);
  viewer.startCrop(cropRatio());
}
async function applyCrop(): Promise<void> {
  const c = viewer.endCrop();
  cropBar.hidden = true;
  fitAboveBar(null);
  if (!c) return;
  edits = { ...edits, crop: combineCrop(edits.crop, c) };
  await rebuild(true, true);
  say('Cropped. Use "Reset photo" in the Photo tab to undo.');
}
function cancelCrop(): void {
  viewer.endCrop();
  cropBar.hidden = true;
  fitAboveBar(null);
}
async function resetPhoto(): Promise<void> {
  edits = structuredClone(NO_EDITS);
  await rebuild(true, true);
  say('Photo reset. Crop, rotate and flip are removed.');
}

// ---------- Eyedropper ----------

const probeEl = $('#probe');
viewer.onPick = async (x, y, cx, cy) => {
  const p = await engine.probe(x, y, prefs.color.sampleSize);
  if (!p) {
    probeEl.hidden = true;
    return;
  }
  const gray = lightnessToGray(p.lightness);
  const n = last?.values.n ?? 0;
  probeEl.replaceChildren(
    h('span', { class: 'chip', style: `background: rgb(${p.r},${p.g},${p.b})`, title: 'Color' }),
    h('span', { class: 'chip', style: `background: rgb(${gray},${gray},${gray})`, title: 'Value' }),
    h('span', {}, h('b', {}, `Value ${fmtValue(p.lightness)}`), n && p.band >= 0 ? h('small', {}, ` · Tone ${p.band + 1} of ${n}`) : null),
  );
  const r = viewerEl.getBoundingClientRect();
  probeEl.style.left = `${Math.min(r.width - 220, Math.max(8, cx - r.left + 14))}px`;
  probeEl.style.top = `${Math.min(r.height - 60, Math.max(8, cy - r.top + 14))}px`;
  probeEl.hidden = false;
  say(`Value ${fmtValue(p.lightness)}. ${VALUE_SCALE_NAMES[prefs.color.valueScale]}.`);
  colorUi.onPick([p.r, p.g, p.b] as Rgb, x, y);
  if (prefs.render.view === 'values' && p.band >= 0) setRender({ highlight: p.band });
};

// ---------- Drag, drop and paste ----------

const dropHint = $('#drop-hint');
let dragDepth = 0;
window.addEventListener('dragenter', (e) => {
  if (!e.dataTransfer?.types.includes('Files')) return;
  dragDepth++;
  dropHint.hidden = false;
});
window.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) dropHint.hidden = true;
});
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dragDepth = 0;
  dropHint.hidden = true;
  void openFiles(e.dataTransfer?.files);
});
window.addEventListener('paste', (e) => {
  const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
  if (item) {
    photoSet = [];
    updateSetNav();
    void openFile(item.getAsFile(), 'Pasted image');
  }
});

// ---------- Panel tabs ----------

const TABS: { id: TabId; label: string; view?: View }[] = [
  { id: 'photo', label: 'Photo', view: 'photo' },
  { id: 'values', label: 'Values', view: 'values' },
  { id: 'color', label: 'Color', view: 'color' },
  { id: 'sketch', label: 'Sketch', view: 'sketch' },
  { id: 'guides', label: 'Guides' },
  { id: 'practice', label: 'Practice' },
  { id: 'save', label: 'Save' },
];
const tabsEl = $('#tabs');
const bodiesEl = $('#tab-bodies');
const tabButtons = new Map<TabId, HTMLButtonElement>();
const tabBodies = new Map<TabId, HTMLElement>();

function selectTab(id: TabId, focus = false): void {
  prefs.tab = id;
  persist();
  for (const [k, b] of tabButtons) {
    b.setAttribute('aria-selected', String(k === id));
    b.tabIndex = k === id ? 0 : -1;
    tabBodies.get(k)!.hidden = k !== id;
  }
  if (focus) tabButtons.get(id)?.focus();
  const view = TABS.find((t) => t.id === id)?.view;
  if (view && view !== prefs.render.view) setView(view);
}

for (const t of TABS) {
  const b = h('button', { type: 'button', role: 'tab', id: `tab-${t.id}`, 'aria-controls': `body-${t.id}` }, t.label);
  b.addEventListener('click', () => selectTab(t.id));
  b.addEventListener('keydown', (e) => {
    const i = TABS.findIndex((x) => x.id === t.id);
    if (e.key === 'ArrowRight') selectTab(TABS[(i + 1) % TABS.length].id, true);
    else if (e.key === 'ArrowLeft') selectTab(TABS[(i + TABS.length - 1) % TABS.length].id, true);
  });
  tabButtons.set(t.id, b);
  tabsEl.append(b);
  const body = h('div', { role: 'tabpanel', id: `body-${t.id}`, 'aria-labelledby': `tab-${t.id}`, class: 'tab-body', hidden: true });
  tabBodies.set(t.id, body);
  bodiesEl.append(body);
}

/** Registers a control so it updates when settings change in another place. */
function bind<T>(control: Control<T>, read: () => T): HTMLElement {
  onSync(() => control.set(read()));
  return control.el;
}

const pct = (v: number) => `${v}%`;

// ---------- Photo tab ----------

/** Outline color. There is one control in the Photo tab and one in the Values tab. */
function outlineColorControl(): Control<OutlineColor> {
  return segmented<OutlineColor>(
    'Outline color',
    [
      { value: 'red', label: 'Red' },
      { value: 'blue', label: 'Blue' },
      { value: 'black', label: 'Black' },
      { value: 'white', label: 'White' },
    ],
    prefs.render.outlineColor,
    (v) => setRender({ outlineColor: v, outlines: true }),
  );
}

const compareSlider = slider({
  label: 'Original on the left',
  min: 0,
  max: 100,
  value: 0,
  format: (v) => (v === 0 ? 'Off' : `${v}%`),
  hint: 'Move right to show the original photo. You can also drag the line on the image.',
  onInput: (v) => viewer.setCompare(v),
});

/** A list of colors. Each row shows the color, its value as gray, and its area. */
function swatchRows(swatches: Swatch[]): HTMLElement[] {
  return swatches.map((s) => {
    const g = lightnessToGray(s.lightness);
    return h(
      'div',
      { class: 'swatch-row' },
      h('span', { class: 'chip big', style: `background:${s.hex}`, title: s.hex }),
      h('span', { class: 'chip big', style: `background: rgb(${g},${g},${g})`, title: 'Value of this color' }),
      h('span', {}, h('b', {}, `Value ${fmtValue(s.lightness)}`), h('small', {}, ` · ${Math.round(s.share * 100)}% of the photo`)),
    );
  });
}

const paletteEl = h('div', { class: 'palette' });
async function findColors(): Promise<void> {
  if (!working) return;
  paletteEl.replaceChildren(...swatchRows(await engine.palette(6)));
}



tabBodies.get('photo')!.append(
  section('Color', null, bind(toggle('Show color', prefs.render.color, (v) => setRender({ color: v }), 'Turn off to see only light and dark (key C).'), () => prefs.render.color)),
  section(
    'Outlines on the photo',
    'Shows the tone shapes on the real photo. Use it before you draw the tones.',
    bind(toggle('Outlines', prefs.render.outlines, (v) => setRender({ outlines: v }), 'The same switch is in the Values tab (key L).'), () => prefs.render.outlines),
    bind(
      slider({ label: 'Number of tones', min: MIN_LEVELS, max: MAX_LEVELS, value: prefs.render.levels, hint: 'More tones give more outlines.', onInput: (v) => setRender({ levels: v, notan: false, outlines: true }) }),
      () => prefs.render.levels,
    ),
    bind(outlineColorControl(), () => prefs.render.outlineColor),
  ),
  section(
    'Adjust photo',
    'Use these when the photo is too dark, too light or flat. They change every view.',
    bind(
      toggle('Auto levels', prefs.render.autoLevels, (v) => setRender({ autoLevels: v }), 'Makes the darkest part black and the lightest part white.'),
      () => prefs.render.autoLevels,
    ),
    bind(
      slider({ label: 'Exposure', min: -50, max: 50, value: prefs.render.exposure, format: (v) => (v > 0 ? `+${v}` : String(v)), hint: 'Makes the photo lighter or darker.', onInput: (v) => setRender({ exposure: v }) }),
      () => prefs.render.exposure,
    ),
    bind(
      slider({ label: 'Contrast', min: -50, max: 50, value: prefs.render.contrast, format: (v) => (v > 0 ? `+${v}` : String(v)), hint: 'More contrast makes the values easier to see.', onInput: (v) => setRender({ contrast: v }) }),
      () => prefs.render.contrast,
    ),
    more(
      'Color and tone',
      ...(
        [
          ['warmth', 'Warmth', 'Makes the colors cooler (blue) or warmer (orange).'],
          ['saturation', 'Saturation', 'Makes the colors grayer or stronger.'],
          ['shadows', 'Shadows', 'Makes the dark areas lighter or darker.'],
          ['highlights', 'Highlights', 'Makes the light areas lighter or darker.'],
        ] as const
      ).map(([key, label, hint]) =>
        bind(
          slider({ label, min: -50, max: 50, value: prefs.render[key], format: (v) => (v > 0 ? `+${v}` : String(v)), hint, onInput: (v) => setRender({ [key]: v }) }),
          () => prefs.render[key],
        ),
      ),
    ),
    button('Reset adjustments', () => setRender({ exposure: 0, contrast: 0, autoLevels: false, warmth: 0, saturation: 0, shadows: 0, highlights: 0 }), { icon: icons.reset, cls: 'quiet' }),
  ),
  section(
    'Squint',
    'Blurs small details, so you see the big shapes. It works in every view.',
    bind(slider({ label: 'Squint', min: 0, max: 100, value: prefs.render.squint, format: pct, onInput: (v) => setRender({ squint: v }) }), () => prefs.render.squint),
  ),
  section(
    'Turn, flip and crop',
    'A flipped image helps you find mistakes in your drawing.',
    h(
      'div',
      { class: 'button-grid' },
      button('Flip left–right', () => void flip('h'), { icon: icons.flipH }),
      button('Flip top–bottom', () => void flip('v'), { icon: icons.flipV }),
      button('Rotate 90°', () => void rotate(), { icon: icons.rotate }),
      button('Crop', () => startCrop(), { icon: icons.crop }),
    ),
    button('Reset photo', () => void resetPhoto(), { icon: icons.reset, cls: 'quiet' }),
  ),
  section('Compare', null, compareSlider.el),
  section('Main colors', 'Shows the main colors and the value of each color.', button('Find main colors', () => void findColors(), { icon: icons.sparkle }), paletteEl),
);

// ---------- Values tab ----------

const levelLabel = h('span', { class: 'level-count', 'aria-live': 'polite' });
const scaleEl = h('div', { class: 'value-scale', role: 'group', 'aria-label': 'Value scale. Click a tone to highlight it.' });
const histCanvas = h('canvas', { class: 'histogram', 'aria-label': 'Histogram of values', role: 'img' });
const rangeEl = h('p', { class: 'note' });
let rangePart = 95;

/** The darkest and lightest values that hold the selected part of the pixels. */
function updateRange(): void {
  if (!last) return;
  const hist = last.hist;
  let total = 0;
  for (const c of hist) total += c;
  const cut = ((100 - rangePart) / 200) * total;
  let acc = 0;
  let lo = 0;
  for (; lo < hist.length - 1 && acc + hist[lo] <= cut; lo++) acc += hist[lo];
  acc = 0;
  let hi = hist.length - 1;
  for (; hi > 0 && acc + hist[hi] <= cut; hi--) acc += hist[hi];
  const k = valueKey(hist);
  const keyText = k.key === 'high' ? 'High key (mostly light values)' : k.key === 'low' ? 'Low key (mostly dark values)' : 'Middle key (mostly middle values)';
  rangeEl.textContent = `Value range (${rangePart}% of the pixels): from ${fmtValue(lo / hist.length)} to ${fmtValue((hi + 1) / hist.length)}. Value key: ${keyText}. Light: ${Math.round(k.light * 100)}%. Dark: ${Math.round(k.dark * 100)}%.`;
}

/** The middle value of the photo (half of the pixels are darker). */
function medianSplit(): number {
  if (!last) return 50;
  const hist = last.hist;
  let total = 0;
  for (const c of hist) total += c;
  let acc = 0;
  for (let i = 0; i < hist.length; i++) {
    acc += hist[i];
    if (acc >= total / 2) return Math.max(1, Math.min(99, Math.round(((i + 0.5) / hist.length) * 100)));
  }
  return 50;
}

// Drag a split line on the histogram to set custom splits.
{
  let drag = -1;
  const cutsNow = () => (last ? last.values.cuts.slice() : []);
  const xToValue = (e: PointerEvent) => {
    const r = histCanvas.getBoundingClientRect();
    return Math.max(0.01, Math.min(0.99, (e.clientX - r.left) / r.width));
  };
  histCanvas.addEventListener('pointerdown', (e) => {
    if (prefs.render.notan || !last) return;
    const x = xToValue(e);
    const cuts = cutsNow();
    let best = -1;
    let dist = 0.04;
    cuts.forEach((c, i) => {
      if (Math.abs(c - x) < dist) {
        dist = Math.abs(c - x);
        best = i;
      }
    });
    if (best < 0) return;
    drag = best;
    histCanvas.setPointerCapture(e.pointerId);
  });
  histCanvas.addEventListener('pointermove', (e) => {
    if (drag < 0) return;
    const cuts = cutsNow();
    const lo = drag > 0 ? cuts[drag - 1] + 0.01 : 0.01;
    const hi = drag < cuts.length - 1 ? cuts[drag + 1] - 0.01 : 0.99;
    cuts[drag] = Math.max(lo, Math.min(hi, xToValue(e)));
    setRender({ method: 'custom', customCuts: cuts, view: 'values' });
  });
  histCanvas.addEventListener('pointerup', () => (drag = -1));
  histCanvas.style.touchAction = 'none';
}
const stepText = h('span', { class: 'step-text' });

function changeLevels(delta: number): void {
  const n = Math.max(MIN_LEVELS, Math.min(MAX_LEVELS, prefs.render.levels + delta));
  setRender({ levels: n, notan: false, highlight: -1 });
  if (prefs.render.view !== 'values') setView('values');
}

const minusBtn = button('', () => changeLevels(-1), { icon: icons.minus, cls: 'round', title: 'Fewer tones ([)' });
const plusBtn = button('', () => changeLevels(1), { icon: icons.plus, cls: 'round', title: 'More tones (])' });
minusBtn.setAttribute('aria-label', 'Fewer tones');
plusBtn.setAttribute('aria-label', 'More tones');

function updateValueViews(): void {
  const v = last?.values;
  const n = prefs.render.notan ? 2 : prefs.render.levels;
  levelLabel.textContent = prefs.render.notan ? 'Notan: 2 tones' : `${n} tones`;
  minusBtn.disabled = prefs.render.notan || n <= MIN_LEVELS;
  plusBtn.disabled = prefs.render.notan || n >= MAX_LEVELS;
  stepText.textContent = `Step ${Math.max(1, n - 1)} of ${MAX_LEVELS - 1}`;
  if (!v) return;
  scaleEl.replaceChildren(
    ...v.display.map((lv, k) => {
      const g = lightnessToGray(lv);
      const selected = prefs.render.highlight === k;
      const b = h(
        'button',
        {
          type: 'button',
          class: 'tone',
          style: `--tone: rgb(${g},${g},${g}); --ink: ${lv > 0.55 ? '#111' : '#fff'}`,
          'aria-pressed': String(selected),
          title: `Tone ${k + 1}: real value about ${fmtValue(v.means[k])}, ${Math.round(v.shares[k] * 100)}% of the image`,
        },
        h('span', { class: 'tone-val' }, fmtValue(Number.isFinite(v.means[k]) ? v.means[k] : lv)),
        h('span', { class: 'tone-share' }, `${Math.round(v.shares[k] * 100)}%`),
      );
      b.addEventListener('click', () => {
        setRender({ highlight: selected ? -1 : k, view: 'values' });
      });
      return b;
    }),
  );
  drawHistogram(last!.hist, v.cuts);
  updateRange();
}

function drawHistogram(hist: Uint32Array, cuts: number[]): void {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(200, histCanvas.clientWidth || 280);
  const hh = 90;
  histCanvas.width = Math.round(w * dpr);
  histCanvas.height = Math.round(hh * dpr);
  const ctx = histCanvas.getContext('2d')!;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, hh);
  const max = Math.max(1, ...hist);
  const bars = hh - 14;
  // Gradient strip from black to white
  for (let x = 0; x < w; x++) {
    const g = lightnessToGray(x / (w - 1));
    ctx.fillStyle = `rgb(${g},${g},${g})`;
    ctx.fillRect(x, hh - 10, 1, 10);
  }
  const style = getComputedStyle(document.body);
  ctx.fillStyle = style.getPropertyValue('--text-muted').trim() || '#aaa';
  const bw = w / hist.length;
  for (let i = 0; i < hist.length; i++) {
    const bh = Math.sqrt(hist[i] / max) * bars;
    ctx.fillRect(i * bw, bars - bh, Math.max(1, bw - 0.5), bh);
  }
  ctx.strokeStyle = style.getPropertyValue('--accent').trim() || '#4c9aff';
  ctx.lineWidth = 2;
  for (const c of cuts) {
    ctx.beginPath();
    ctx.moveTo(c * w, 0);
    ctx.lineTo(c * w, hh);
    ctx.stroke();
  }
  histCanvas.setAttribute('aria-label', `Histogram. Splits at ${cuts.map((c) => `${Math.round(c * 100)}%`).join(', ')}.`);
}

tabBodies.get('values')!.append(
  section(
    'Value Selector',
    'Click a tone to see where it is. Click it again to stop. Use − and + to change the number of tones.',
    h('div', { class: 'level-row' }, minusBtn, levelLabel, plusBtn),
    scaleEl,
    h('p', { class: 'hint small' }, 'Top number: value (0% black, 100% white). Bottom number: part of the image.'),
    bind(toggle('Dim other tones', prefs.render.dimOthers, (v) => setRender({ dimOthers: v })), () => prefs.render.dimOthers),
  ),
  section(
    'Step by step',
    'Start with 2 tones. Add one tone at each step.',
    h(
      'div',
      { class: 'row' },
      button('Start at 2 tones', () => setRender({ levels: 2, notan: false, highlight: -1, view: 'values' }), { icon: icons.reset }),
      button('Next step', () => changeLevels(1), { icon: icons.next, cls: 'primary' }),
    ),
    stepText,
  ),
  section(
    'Histogram',
    'Shows how much of each value the image has. Blue lines show where the tones split. Drag a blue line to move a split.',
    histCanvas,
    rangeEl,
    bind(
      segmented(
        'Value range of',
        [
          { value: '90', label: '90%' },
          { value: '95', label: '95%' },
          { value: '99', label: '99%' },
        ],
        String(rangePart) as '95',
        (v) => {
          rangePart = Number(v);
          updateRange();
        },
      ),
      () => String(rangePart) as '95',
    ),
  ),
  section(
    'Colorize',
    'Adds color to the tones. This can make the tones easier to tell apart.',
    bind(
      segmented(
        'Colorize',
        [
          { value: 'off', label: 'Gray' },
          { value: 'hue', label: 'Hue of the photo' },
          { value: 'false', label: 'False color' },
        ],
        prefs.render.colorize,
        (v) => setRender({ colorize: v, view: 'values' }),
      ),
      () => prefs.render.colorize,
    ),
    h('p', { class: 'hint' }, 'Hue of the photo: each tone keeps the color of the photo. False color: each tone gets a different color.'),
  ),
  section(
    'Shapes',
    null,
    bind(
      slider({ label: 'Simplify shapes', min: 0, max: 100, value: prefs.render.simplify, format: pct, hint: 'Removes small spots. Gives big, clean shapes.', onInput: (v) => setRender({ simplify: v }) }),
      () => prefs.render.simplify,
    ),
    bind(toggle('Outlines', prefs.render.outlines, (v) => setRender({ outlines: v }), 'Draws a line around each tone shape (key L). It also works on the photo.'), () => prefs.render.outlines),
    bind(outlineColorControl(), () => prefs.render.outlineColor),
  ),
  section(
    'Notan',
    'Only light and dark. Move the split to change which areas are dark.',
    bind(toggle('Notan (2 tones)', prefs.render.notan, (v) => setRender({ notan: v, highlight: -1 }), undefined), () => prefs.render.notan),
    bind(slider({ label: 'Split', min: 1, max: 99, value: prefs.render.split, format: pct, onInput: (v) => setRender({ split: v, notan: true }) }), () => prefs.render.split),
    h(
      'div',
      { class: 'row' },
      button('Auto split', () => setRender({ split: medianSplit(), notan: true, view: 'values' }), { icon: icons.sparkle, cls: 'small', title: 'Puts the split at the middle value of the photo' }),
    ),
    bind(toggle('Invert (swap black and white)', prefs.render.notanInvert, (v) => setRender({ notanInvert: v, notan: true })), () => prefs.render.notanInvert),
  ),
  more(
    'More options',
    bind(
      segmented(
        'How to split the tones',
        [
          { value: 'smart', label: 'Smart', hint: 'Follows the natural light and dark areas.' },
          { value: 'even', label: 'Even', hint: 'Equal value steps from black to white.' },
          { value: 'balanced', label: 'Balanced', hint: 'Each tone covers about the same area.' },
          { value: 'custom', label: 'Custom', hint: 'Drag the blue lines on the histogram.' },
        ],
        prefs.render.method,
        (v) => setRender(v === 'custom' && last ? { method: v, customCuts: last.values.cuts.slice() } : { method: v }),
      ),
      () => prefs.render.method,
    ),
    h('p', { class: 'hint' }, 'Smart: follows the natural areas. Even: equal steps. Balanced: equal areas. Custom: you drag the splits.'),
    bind(
      segmented(
        'Tone colors',
        [
          { value: 'scale', label: 'Black to white' },
          { value: 'true', label: 'Real values' },
        ],
        prefs.render.toneStyle,
        (v) => setRender({ toneStyle: v }),
      ),
      () => prefs.render.toneStyle,
    ),
    h('p', { class: 'hint' }, 'Black to white: clear steps. Real values: the average value of each area.'),
  ),
);

// ---------- Hold to see the original ----------

{
  const hold = $('#hold-original');
  let before = 0;
  const down = (e: Event) => {
    e.preventDefault();
    before = viewer.comparePercent;
    viewer.setCompare(100);
    hold.classList.add('active');
  };
  const up = () => {
    if (!hold.classList.contains('active')) return;
    viewer.setCompare(before);
    hold.classList.remove('active');
  };
  hold.addEventListener('pointerdown', down);
  hold.addEventListener('pointerup', up);
  hold.addEventListener('pointerleave', up);
  hold.addEventListener('pointercancel', up);
  hold.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !hold.classList.contains('active')) down(e);
  });
  hold.addEventListener('keyup', up);
}

// ---------- Color tab ----------

const colorUi = createColorUi({
  prefs,
  setRender: (patch) => setRender(patch),
  persist,
  say,
  engine,
  viewer,
  body: tabBodies.get('color')!,
  last: () => last,
  working: () => working,
  bind,
  onSync,
  setEyedropper,
  eyedropperOn: () => viewer.tool === 'eyedropper',
});
viewer.sampleSize = prefs.color.sampleSize;
viewer.loupeOn = prefs.color.loupe;
viewer.loupeZoom = prefs.color.loupeZoom;

// ---------- Sketch tab ----------

const aiProgress = h('progress', { max: 100, value: 0, hidden: true });
const aiNote = h('p', { class: 'note' });
const aiButton = button('Make AI line art', () => void runAi(), { icon: icons.sparkle, cls: 'primary' });

function updateAiNote(): void {
  const isAi = prefs.render.sketchMode === 'ai';
  aiSection.hidden = !isAi;
  if (!isAi) return;
  if (aiRunning) return;
  if (last?.needsAi) aiNote.textContent = 'Click "Make AI line art". The first time, the app downloads about 32 MB. Then it works offline.';
  else aiNote.textContent = 'Done. Change the line weight and clean up below. Click the button again after you change the quality.';
}

async function runAi(): Promise<void> {
  if (!working || aiRunning) return;
  aiRunning = true;
  aiButton.disabled = true;
  aiProgress.hidden = false;
  aiProgress.value = 0;
  const version = imageVersion;
  try {
    const input = aiInput(working, prefs.aiQuality);
    const result = await ai.run(input, (stage, percent) => {
      if (stage === 'download') {
        aiProgress.value = percent;
        aiNote.textContent = `Downloading the AI model: ${percent}%`;
      } else if (stage === 'start') {
        aiProgress.removeAttribute('value');
        aiNote.textContent = 'Starting the AI…';
      } else {
        aiProgress.removeAttribute('value');
        aiNote.textContent = 'The AI is drawing. This can take 5 to 60 seconds.';
      }
    });
    if (version !== imageVersion) {
      aiNote.textContent = 'The photo changed. Click the button again.';
      return;
    }
    await engine.setAi(result.data, result.w, result.h);
    aiVersion = imageVersion;
    say('AI line art is ready.');
    render();
  } catch (e) {
    aiNote.textContent = `The AI could not run: ${e instanceof Error ? e.message : String(e)}. Try "Fast" quality, or use "Line art".`;
  } finally {
    aiRunning = false;
    aiButton.disabled = false;
    aiProgress.hidden = true;
  }
}

/** Runs the AI by itself only after the model is on this device. */
function maybeAutoAi(): void {
  if (aiVersion !== imageVersion && aiSeen && !aiRunning) void runAi();
}
let aiSeen = false;

const aiSection = section(
  'AI line art',
  'An AI model draws lines like an artist. It runs on your device. Your photo is not uploaded.',
  bind(
    segmented(
      'Quality',
      [
        { value: '512', label: 'Fast' },
        { value: '768', label: 'Normal' },
        { value: '1024', label: 'Best' },
      ],
      String(prefs.aiQuality) as '512' | '768' | '1024',
      (v) => {
        prefs.aiQuality = Number(v);
        persist();
      },
    ),
    () => String(prefs.aiQuality) as '512' | '768' | '1024',
  ),
  aiButton,
  aiProgress,
  aiNote,
);

const sketchControls: { el: HTMLElement; modes: SketchMode[] }[] = [];
function forModes(el: HTMLElement, modes: SketchMode[]): HTMLElement {
  sketchControls.push({ el, modes });
  return el;
}
function updateSketchControls(): void {
  for (const c of sketchControls) c.el.hidden = !c.modes.includes(prefs.render.sketchMode);
  updateAiNote();
}
onSync(updateSketchControls);

tabBodies.get('sketch')!.append(
  section(
    'Sketch type',
    'Changes the photo into a drawing guide.',
    bind(
      segmented<SketchMode>(
        'Sketch type',
        [
          { value: 'lines', label: 'Line art', hint: 'Clean outlines.' },
          { value: 'shading', label: 'Value sketch', hint: 'Soft pencil shading.' },
          { value: 'linesValues', label: 'Lines + values', hint: 'Outlines and 3 flat tones.' },
          { value: 'shapes', label: 'Big shapes', hint: 'Simple blocks. Draw these first.' },
          { value: 'ai', label: 'AI line art', hint: 'Lines like an artist.' },
        ],
        prefs.render.sketchMode,
        (v) => {
          setRender({ sketchMode: v, view: 'sketch' });
          if (v === 'ai') maybeAutoAi();
        },
        'cards',
      ),
      () => prefs.render.sketchMode,
    ),
  ),
  aiSection,
  section(
    'Adjust',
    null,
    forModes(
      bind(slider({ label: 'Detail', min: 0, max: 100, value: prefs.render.detail, format: pct, hint: 'More detail gives more lines.', onInput: (v) => setRender({ detail: v }) }), () => prefs.render.detail),
      ['lines', 'linesValues', 'shading'],
    ),
    forModes(
      bind(slider({ label: 'Line weight', min: 0, max: 100, value: prefs.render.weight, format: pct, hint: 'Thin or thick lines.', onInput: (v) => setRender({ weight: v }) }), () => prefs.render.weight),
      ['lines', 'linesValues', 'shapes', 'ai'],
    ),
    forModes(
      bind(slider({ label: 'Clean up', min: 0, max: 100, value: prefs.render.cleanup, format: pct, hint: 'Removes small dots and short lines.', onInput: (v) => setRender({ cleanup: v }) }), () => prefs.render.cleanup),
      ['lines', 'linesValues', 'ai'],
    ),
    forModes(
      bind(slider({ label: 'Softness', min: 0, max: 100, value: prefs.render.softness, format: pct, hint: 'Hard or soft edges between tones.', onInput: (v) => setRender({ softness: v }) }), () => prefs.render.softness),
      ['shading', 'linesValues', 'shapes'],
    ),
    forModes(
      bind(slider({ label: 'Line darkness', min: 10, max: 100, value: prefs.render.lineDarkness, format: pct, hint: 'Light gray lines or full black lines.', onInput: (v) => setRender({ lineDarkness: v }) }), () => prefs.render.lineDarkness),
      ['lines', 'linesValues', 'ai'],
    ),
    bind(toggle('Invert (white lines on black)', prefs.render.sketchInvert, (v) => setRender({ sketchInvert: v })), () => prefs.render.sketchInvert),
    bind(
      segmented(
        'Paper',
        [
          { value: 'white', label: 'White' },
          { value: 'toned', label: 'Toned' },
        ],
        prefs.render.paper,
        (v) => setRender({ paper: v }),
      ),
      () => prefs.render.paper,
    ),
  ),
);

// ---------- Guides tab ----------

tabBodies.get('guides')!.append(
  section(
    'Grid',
    'Draw the same grid on your paper. Then copy one cell at a time.',
    bind(toggle('Grid', prefs.guides.grid, (v) => setGuides({ grid: v }), 'Key G.'), () => prefs.guides.grid),
    bind(slider({ label: 'Rows', min: 1, max: 20, value: prefs.guides.rows, onInput: (v) => setGuides({ rows: v, grid: true }) }), () => prefs.guides.rows),
    bind(slider({ label: 'Columns', min: 1, max: 20, value: prefs.guides.cols, hint: 'Columns work in the "Free" cell shape.', onInput: (v) => setGuides({ cols: v, grid: true, cellMode: 'free' }) }), () => prefs.guides.cols),
    bind(
      segmented(
        'Cell shape',
        [
          { value: 'free', label: 'Free' },
          { value: 'fill', label: 'Fill' },
          { value: 'square', label: 'Square' },
        ],
        prefs.guides.cellMode,
        (v) => setGuides({ cellMode: v, grid: true }),
      ),
      () => prefs.guides.cellMode,
    ),
    h('p', { class: 'hint' }, 'Free: you set the rows and the columns. Fill: the columns follow the rows. Square: square cells.'),
    bind(
      segmented(
        'Subdivisions',
        [
          { value: '1', label: 'Off' },
          { value: '2', label: '2' },
          { value: '3', label: '3' },
          { value: '4', label: '4' },
        ],
        String(prefs.guides.subdivisions) as '1',
        (v) => setGuides({ subdivisions: Number(v), grid: true }),
      ),
      () => String(prefs.guides.subdivisions) as '1',
    ),
    h('p', { class: 'hint' }, 'Subdivisions divide each cell with faint lines.'),
  ),
  section(
    'More lines',
    null,
    bind(toggle('Diagonals', prefs.guides.diagonals, (v) => setGuides({ diagonals: v }), 'Lines from corner to corner. Use them to check angles.'), () => prefs.guides.diagonals),
    bind(toggle('Thirds', prefs.guides.thirds, (v) => setGuides({ thirds: v }), 'Rule-of-thirds lines for composition.'), () => prefs.guides.thirds),
    bind(toggle('Center lines', prefs.guides.center, (v) => setGuides({ center: v })), () => prefs.guides.center),
  ),
  section(
    'Line style',
    null,
    (() => {
      const input = h('input', { type: 'color', value: prefs.guides.color, id: 'guide-color' });
      input.addEventListener('input', () => setGuides({ color: input.value }));
      onSync(() => (input.value = prefs.guides.color));
      return h('div', { class: 'field color' }, h('label', { for: 'guide-color' }, 'Color'), input);
    })(),
    bind(
      segmented(
        'Line type',
        [
          { value: 'solid', label: 'Solid' },
          { value: 'dashed', label: 'Dashed' },
          { value: 'dotted', label: 'Dotted' },
        ],
        prefs.guides.lineStyle,
        (v) => setGuides({ lineStyle: v }),
      ),
      () => prefs.guides.lineStyle,
    ),
    bind(slider({ label: 'Line width', min: 0.5, max: 6, step: 0.5, value: prefs.guides.width, format: (v) => `${v} px`, onInput: (v) => setGuides({ width: v }) }), () => prefs.guides.width),
    bind(slider({ label: 'Opacity', min: 10, max: 100, value: prefs.guides.opacity, format: pct, onInput: (v) => setGuides({ opacity: v }) }), () => prefs.guides.opacity),
  ),
);

// ---------- Practice tab ----------

// Portrait tutorial: one step at a time. Each step sets up the app for that step.

const tutorialEl = h('div', { class: 'tutorial', 'aria-live': 'polite' });

function tutorialChecks(id: string): boolean[] {
  return prefs.tutorialChecks[id] ?? [];
}

function applyTutorialSetup(step: TutorialStep): void {
  const s = step.setup;
  setEyedropper(false);
  if (s.render) setRender({ highlight: -1, ...s.render });
  if (s.guides) setGuides(s.guides);
  setMeasure(!!s.measure);
}

function goTutorial(index: number): void {
  prefs.tutorialStep = Math.max(0, Math.min(TUTORIAL.length - 1, index));
  persist();
  const step = TUTORIAL[prefs.tutorialStep];
  applyTutorialSetup(step);
  renderTutorial();
  tutorialEl.scrollIntoView({ block: 'start' });
  say(`Step ${prefs.tutorialStep + 1} of ${TUTORIAL.length}: ${step.title}. The app is set up for this step.`);
}

function renderTutorial(): void {
  const i = prefs.tutorialStep;
  if (i < 0) {
    tutorialEl.replaceChildren(
      h('ul', { class: 'tutorial-summary' }, ...TUTORIAL_SUMMARY.map((t) => h('li', {}, t))),
      more('Materials', h('ul', {}, ...MATERIALS.map((t) => h('li', { html: boldHtml(t) })))),
      more(
        'Beginner mistakes',
        h('ul', { class: 'mistakes' }, ...MISTAKES.map((m) => h('li', {}, h('b', {}, m.mistake), ' ', m.fix))),
      ),
      button('Start the tutorial', () => goTutorial(0), { icon: icons.play, cls: 'primary' }),
    );
    return;
  }
  const step = TUTORIAL[i];
  const checks = tutorialChecks(step.id);
  const checkList = h(
    'ul',
    { class: 'tutorial-checks' },
    ...step.check.map((c, k) => {
      const id = `tut-${step.id}-${k}`;
      const box = h('input', { type: 'checkbox', id, checked: !!checks[k] });
      box.addEventListener('change', () => {
        const list = tutorialChecks(step.id).slice();
        list[k] = box.checked;
        prefs.tutorialChecks[step.id] = list;
        persist();
      });
      return h('li', {}, box, h('label', { for: id }, c));
    }),
  );
  const progress = h('progress', { max: TUTORIAL.length, value: i + 1, 'aria-label': `Step ${i + 1} of ${TUTORIAL.length}` });
  const last = i === TUTORIAL.length - 1;
  const parts: (HTMLElement | null)[] = [
    h('div', { class: 'tutorial-head' }, h('span', {}, `Step ${i + 1} of ${TUTORIAL.length}`), h('span', {}, `⏱ ${step.minutes} min`)),
    progress,
    h('h4', {}, step.title),
    h('p', { class: 'tutorial-goal' }, h('b', {}, 'Goal: '), step.goal),
    button('Set up this step', () => {
      applyTutorialSetup(step);
      say('The app is set up for this step.');
    }, { icon: icons.reset, cls: 'small', title: 'Shows the correct view for this step again' }),
    h('p', { class: 'hint' }, h('b', {}, 'On the screen: '), step.app),
    h('h5', {}, 'Do this'),
    h('ol', { class: 'steps' }, ...step.steps.map((t) => h('li', { html: boldHtml(t) }))),
    h('h5', {}, 'Check your drawing'),
    checkList,
    step.mistake ? h('p', { class: 'tutorial-note mistake' }, h('b', {}, 'Common mistake: '), step.mistake) : null,
    step.tip ? h('p', { class: 'tutorial-note', html: `<b>Tip:</b> ${boldHtml(step.tip)}` }) : null,
    h(
      'div',
      { class: 'row' },
      button('Back', () => goTutorial(i - 1), { icon: icons.prev, cls: i === 0 ? 'quiet' : '' }),
      last
        ? button('Finish', () => {
            prefs.tutorialStep = -1;
            persist();
            renderTutorial();
            say('Well done. You finished the portrait tutorial.');
          }, { icon: icons.check, cls: 'primary' })
        : button('Next', () => goTutorial(i + 1), { icon: icons.next, cls: 'primary' }),
    ),
    more(
      'All steps',
      h(
        'ol',
        { class: 'guided-steps' },
        ...TUTORIAL.map((s, k) => {
          const b = h('button', { type: 'button', class: 'step', 'aria-current': k === i ? 'step' : null }, h('b', {}, `${k + 1}. ${s.title}`), h('span', {}, s.goal));
          b.addEventListener('click', () => goTutorial(k));
          return h('li', {}, b);
        }),
      ),
      button('Stop the tutorial', () => {
        prefs.tutorialStep = -1;
        persist();
        renderTutorial();
      }, { icon: icons.close, cls: 'quiet small' }),
    ),
  ];
  tutorialEl.replaceChildren(...parts.filter((p): p is HTMLElement => p !== null));
  (tutorialEl.querySelector('.row .btn:first-child') as HTMLButtonElement).disabled = i === 0;
}
renderTutorial();

/** Opens the Practice tab and the tutorial (from the welcome window, for example). */
function openTutorial(): void {
  selectTab('practice');
  if (prefs.tutorialStep < 0) goTutorial(0);
  else goTutorial(prefs.tutorialStep);
}

const timerDisplay = h('div', { class: 'timer-display', 'aria-live': 'off' }, Timer.format(prefs.timerSeconds));
const timerChip = $('#timer-chip');
const startBtn = button('Start', () => (timer.running ? timer.pause() : timer.start()), { icon: icons.play, cls: 'primary' });
const timer = new Timer(
  (t) => {
    const text = Timer.format(t.left);
    timerDisplay.textContent = text;
    timerChip.textContent = text;
    timerChip.hidden = !t.running && t.left === t.total;
    timerChip.classList.toggle('done', t.left <= 0);
    startBtn.innerHTML = `${t.running ? icons.pause : icons.play}<span>${t.running ? 'Pause' : 'Start'}</span>`;
  },
  () => {
    if (prefs.sound) beep();
    document.body.classList.add('flash');
    setTimeout(() => document.body.classList.remove('flash'), 900);
    if (prefs.autoNext && photoSet.length > 1) {
      say('Time is up. Here is the next photo.');
      void goPhoto(1).then(() => timer.start());
    } else {
      say('Time is up. Put down your pencil.');
    }
  },
);
timer.set(prefs.timerSeconds);

const overlayControls = h('div', { class: 'overlay-controls', hidden: true });
fileDrawing.addEventListener('change', async () => {
  const f = fileDrawing.files?.[0];
  fileDrawing.value = '';
  if (!f) return;
  try {
    const canvas = await loadBlob(f);
    drawing = { canvas, opacity: 50, blend: 'normal', scale: 100, dx: 0, dy: 0 };
    viewer.setDrawing(drawing);
    overlayControls.hidden = false;
    syncAll();
    say('Your drawing is on top. Change the opacity to compare.');
  } catch {
    say('Could not open your drawing.');
  }
});
function setDrawing(patch: Partial<DrawingOverlay>): void {
  if (!drawing) return;
  Object.assign(drawing, patch);
  viewer.setDrawing(drawing);
}
overlayControls.append(
  bind(slider({ label: 'Opacity', min: 0, max: 100, value: 50, format: pct, onInput: (v) => setDrawing({ opacity: v }) }), () => drawing?.opacity ?? 50),
  bind(
    segmented(
      'Mode',
      [
        { value: 'normal', label: 'Normal' },
        { value: 'difference', label: 'Difference' },
      ],
      'normal',
      (v) => setDrawing({ blend: v }),
    ),
    () => drawing?.blend ?? 'normal',
  ),
  h('p', { class: 'hint' }, 'Difference: areas that match become dark. Bright areas show mistakes.'),
  bind(slider({ label: 'Size', min: 50, max: 150, value: 100, format: pct, onInput: (v) => setDrawing({ scale: v }) }), () => drawing?.scale ?? 100),
  bind(slider({ label: 'Move left / right', min: -50, max: 50, value: 0, format: pct, onInput: (v) => setDrawing({ dx: v }) }), () => drawing?.dx ?? 0),
  bind(slider({ label: 'Move up / down', min: -50, max: 50, value: 0, format: pct, onInput: (v) => setDrawing({ dy: v }) }), () => drawing?.dy ?? 0),
  button(
    'Remove my drawing',
    () => {
      drawing = null;
      viewer.setDrawing(null);
      overlayControls.hidden = true;
    },
    { icon: icons.trash, cls: 'quiet' },
  ),
);

tabBodies.get('practice')!.append(
  section(TUTORIAL_TITLE, 'Draw a portrait from the first line to the last, one step at a time.', tutorialEl),
  section(
    'Timer',
    'Timed drawing helps you work fast and see the big shapes.',
    bind(
      segmented(
        'Time',
        [
          { value: '30', label: '30 s' },
          { value: '60', label: '1 min' },
          { value: '120', label: '2 min' },
          { value: '300', label: '5 min' },
          { value: '600', label: '10 min' },
        ],
        String(prefs.timerSeconds) as '60',
        (v) => {
          prefs.timerSeconds = Number(v);
          persist();
          timer.set(Number(v));
        },
      ),
      () => String(prefs.timerSeconds) as '60',
    ),
    timerDisplay,
    h('div', { class: 'row' }, startBtn, button('Reset', () => timer.reset(), { icon: icons.reset })),
    bind(
      toggle('Sound at the end', prefs.sound, (v) => {
        prefs.sound = v;
        persist();
      }),
      () => prefs.sound,
    ),
    bind(
      toggle(
        'Next photo when the time ends',
        prefs.autoNext,
        (v) => {
          prefs.autoNext = v;
          persist();
        },
        'Open 2 or more photos first. This is good for gesture practice.',
      ),
      () => prefs.autoNext,
    ),
    button('Open photos for practice', () => filePhoto.click(), { icon: icons.open, title: 'Choose 2 or more photos' }),
  ),
  section('Check my drawing', 'Put a photo of your drawing over the reference. Then find the differences.', button('Open my drawing', () => fileDrawing.click(), { icon: icons.open }), overlayControls),
  section('Focus mode', 'Hides all buttons. Shows only the image.', button('Start focus mode', () => setFocus(true), { icon: icons.focus })),
);

// ---------- Save tab ----------

const VIEW_NAMES: Record<View, string> = { photo: 'Photo', values: 'Value study', color: 'Color study', sketch: 'Sketch' };

/** A short line with the settings of the current view, for the bottom of exported images. */
function exportFooter(): { text: string; swatches: string[] } | null {
  if (!prefs.exportDetails) return null;
  const r = prefs.render;
  const parts: string[] = [VIEW_NAMES[r.view]];
  let swatches: string[] = [];
  if (r.view === 'values') {
    parts.push(r.notan ? 'Notan' : `${r.levels} tones`, r.notan ? `split ${r.split}%` : r.method, `simplify ${r.simplify}%`);
    if (r.colorize !== 'off') parts.push(r.colorize === 'hue' ? 'hue of the photo' : 'false color');
    swatches = last ? last.values.display.map((v) => { const g = lightnessToGray(v); return `rgb(${g},${g},${g})`; }) : [];
  } else if (r.view === 'color') {
    if (r.colorMode === 'simplify') parts.push(`${r.simplifyMethod}`, `${r.colorCount} colors`, `simplify ${r.colorSimplify}%`);
    else if (r.colorMode === 'temperature') parts.push('warm and cool', `balance ${r.tempBalance}`);
  } else if (r.view === 'sketch') {
    parts.push(r.sketchMode, `detail ${r.detail}%`, `line weight ${r.weight}%`);
  }
  if (r.squint) parts.push(`squint ${r.squint}%`);
  parts.push('Sketsi-kaveri');
  return { text: parts.join(' · '), swatches };
}
const nameInput = h('input', { type: 'text', id: 'study-name', placeholder: 'Study name', maxlength: 80 });

function studyTitle(): string {
  return nameInput.value.trim() || photoName.replace(/\.[a-z0-9]+$/i, '') || 'My study';
}

async function saveToGallery(): Promise<void> {
  if (!working) return;
  try {
    const thumbCanvas = newCanvas(Math.round((320 * working.width) / Math.max(working.width, working.height)), Math.round((320 * working.height) / Math.max(working.width, working.height)));
    thumbCanvas.getContext('2d')!.drawImage(viewer.canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
    const study: Study = {
      id: Date.now(),
      name: studyTitle(),
      created: Date.now(),
      thumb: await canvasToBlob(thumbCanvas, 'image/jpeg', 0.85),
      image: await canvasToBlob(working, 'image/jpeg', 0.92),
      render: { ...prefs.render, highlight: -1 },
      guides: { ...prefs.guides },
      picked: colorUi.getPicked(),
    };
    await gallery.save(study);
    say(`Saved "${study.name}" to the Gallery.`);
  } catch (e) {
    say(`Could not save: ${e instanceof Error ? e.message : String(e)}`);
  }
}

tabBodies.get('save')!.append(
  section(
    'Gallery',
    'Saves the photo and the settings on this device.',
    h('div', { class: 'field' }, h('label', { for: 'study-name', class: 'field-label' }, 'Name'), nameInput),
    button('Save to Gallery', () => void saveToGallery(), { icon: icons.save, cls: 'primary' }),
    button('Open Gallery', () => void openGallery(), { icon: icons.gallery }),
  ),
  section(
    'Image file',
    'Downloads the current view as a PNG file.',
    bind(
      toggle('Include guides', prefs.exportGuides, (v) => {
        prefs.exportGuides = v;
        persist();
      }),
      () => prefs.exportGuides,
    ),
    button(
      'Download image',
      () => {
        if (!working) return;
        const name = `sketsi-kaveri-${prefs.render.view}${prefs.render.view === 'sketch' ? '-' + prefs.render.sketchMode : ''}.png`;
        void downloadPng(composeView(viewer.canvas, prefs.exportGuides ? prefs.guides : null, exportFooter()), name);
      },
      { icon: icons.download },
    ),
  ),
  section(
    'Print sheet',
    'A one-page PDF with the study, the original photo, and the value scale.',
    button(
      'Download print sheet (PDF)',
      async () => {
        if (!working || !last) return;
        say('Making the PDF…');
        try {
          await downloadPrintSheet({
            study: composeView(viewer.canvas, prefs.exportGuides ? prefs.guides : null, null),
            original: working,
            values: last.values,
            title: studyTitle(),
            viewName: VIEW_NAMES[prefs.render.view],
          });
          say('The PDF is ready.');
        } catch (e) {
          say(`Could not make the PDF: ${e instanceof Error ? e.message : String(e)}`);
        }
      },
      { icon: icons.print },
    ),
  ),
  section(
    'Reset',
    'Puts all settings back to the start values.',
    button(
      'Reset all settings',
      () => {
        Object.assign(prefs.render, structuredClone(DEFAULT_RENDER));
        Object.assign(prefs.guides, structuredClone(DEFAULT_GUIDES));
        viewer.setGuides(prefs.guides);
        persist();
        syncAll();
        render();
        say('All settings are reset.');
      },
      { icon: icons.reset, cls: 'quiet' },
    ),
  ),
);

// ---------- Dialogs ----------

function dialogShell(dlg: HTMLDialogElement, title: string, id: string, ...body: (Node | string)[]): void {
  const close = h('button', { type: 'button', class: 'btn icon-only', 'aria-label': 'Close' });
  close.innerHTML = icons.close;
  close.addEventListener('click', () => dlg.close());
  dlg.replaceChildren(h('div', { class: 'dialog-head' }, h('h2', { id }, title), close), h('div', { class: 'dialog-body' }, ...body));
}
for (const dlg of document.querySelectorAll('dialog')) {
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
}

async function openGallery(): Promise<void> {
  const dlg = $('#dlg-gallery') as HTMLDialogElement;
  const grid = h('div', { class: 'gallery-grid' });
  dialogShell(dlg, 'Gallery', 'dlg-gallery-title', h('p', { class: 'hint' }, 'Your saved studies. They stay on this device.'), grid);
  dlg.showModal();
  let items: Study[] = [];
  try {
    items = await gallery.list();
  } catch {
    grid.append(h('p', {}, 'The Gallery is not available in this browser window (for example, in private mode).'));
    return;
  }
  if (!items.length) {
    grid.append(h('p', { class: 'empty' }, 'No studies yet. Open the Save tab and click "Save to Gallery".'));
    return;
  }
  if (items.length > 1) {
    grid.before(
      button(
        'Use all as a photo set',
        () => {
          dlg.close();
          void openFiles(items.map((s) => new File([s.image], s.name, { type: s.image.type || 'image/jpeg' })));
        },
        { icon: icons.gallery, cls: 'small', title: 'Use the timer to go from photo to photo' },
      ),
    );
  }
  for (const s of items) {
    const url = URL.createObjectURL(s.thumb);
    const card = h(
      'article',
      { class: 'card' },
      h('img', { src: url, alt: s.name, loading: 'lazy' }),
      h('div', { class: 'card-text' }, h('b', {}, s.name), h('small', {}, new Date(s.created).toLocaleString())),
    );
    const actions = h('div', { class: 'row' });
    actions.append(
      button(
        'Open',
        async () => {
          dlg.close();
          Object.assign(prefs.render, s.render, { highlight: -1 });
          Object.assign(prefs.guides, s.guides);
          nameInput.value = s.name;
          syncAll();
          await useOriginal(await loadBlob(s.image), s.name);
          colorUi.reset((s.picked ?? []) as PickedColor[]);
        },
        { icon: icons.open, cls: 'primary small' },
      ),
      button(
        'Delete',
        async () => {
          if (!confirm(`Delete "${s.name}"? You cannot undo this.`)) return;
          await gallery.remove(s.id);
          card.remove();
          URL.revokeObjectURL(url);
        },
        { icon: icons.trash, cls: 'small quiet' },
      ),
    );
    card.append(actions);
    grid.append(card);
  }
}

/** The view (tab) that shows the controls for a view. */
const TAB_OF_VIEW: Record<View, TabId> = { photo: 'photo', values: 'values', color: 'color', sketch: 'sketch' };

/** "Set up Sketsi-kaveri" for a practice of the 12-month path. */
async function setUpPractice(p: PathPractice): Promise<void> {
  const s = p.setup;
  if (!s) return;
  ($('#dlg-learn') as HTMLDialogElement).close();
  if (s.sample) await useOriginal(sampleImage(), 'Sample still life');
  setEyedropper(false);
  if (s.render) setRender({ highlight: -1, ...s.render });
  if (s.guides) setGuides(s.guides);
  setMeasure(!!s.measure);
  if (s.timer) {
    prefs.timerSeconds = s.timer;
    persist();
    timer.set(s.timer);
    syncAll();
    selectTab('practice');
  } else if (s.render?.view) {
    selectTab(TAB_OF_VIEW[s.render.view]);
  }
  if (s.mixer) colorUi.openMixing(null, 'mixer');
  say(`Sketsi-kaveri is set up for "${p.title}".`);
}

const pathView = createPathView({ prefs, persist, say, setUp: (p) => void setUpPractice(p) });

function openLearn(lessonId = 'start', mode: 'lessons' | 'path' = prefs.learnMode): void {
  const dlg = $('#dlg-learn') as HTMLDialogElement;
  if (mode === 'path') {
    prefs.learnMode = 'path';
    persist();
    pathView.render();
    dialogShell(dlg, 'Learn', 'dlg-learn-title', learnSwitch('path', dlg), pathView.element);
    if (!dlg.open) dlg.showModal();
    return;
  }
  prefs.learnMode = 'lessons';
  persist();
  const list = h('nav', { class: 'lesson-list', 'aria-label': 'Lessons' });
  const article = h('article', { class: 'lesson' });
  const show = (id: string) => {
    const l = LESSONS.find((x) => x.id === id) ?? LESSONS[0];
    for (const b of list.querySelectorAll('button')) b.setAttribute('aria-current', String(b.dataset.id === l.id));
    article.innerHTML = '';
    article.append(h('h3', {}, l.title), h('p', { class: 'summary' }, h('b', {}, l.summary), h('span', { class: 'minutes' }, ` ⏱ ${l.minutes} min`)), h('div', { html: l.body }));
    article.scrollTop = 0;
  };
  for (const l of LESSONS) {
    const b = h('button', { type: 'button', 'data-id': l.id }, l.title);
    b.addEventListener('click', () => show(l.id));
    list.append(b);
  }
  dialogShell(dlg, 'Learn', 'dlg-learn-title', learnSwitch('lessons', dlg), h('div', { class: 'learn' }, list, article));
  show(lessonId);
  if (!dlg.open) dlg.showModal();
}

/** The switch at the top of the Learn window: short lessons, or the 12-month path. */
function learnSwitch(mode: 'lessons' | 'path', _dlg: HTMLDialogElement): HTMLElement {
  return segmented(
    'Learn',
    [
      { value: 'lessons', label: 'Lessons' },
      { value: 'path', label: '12-month path' },
    ],
    mode,
    (v) => openLearn('start', v),
    'learn-switch',
  ).el;
}

const KEYS: [string, string][] = [
  ['O', 'Open a photo'],
  ['1 / 2 / 3 / 4', 'Photo / Values / Color / Sketch view'],
  ['[ and ]', 'Fewer or more tones'],
  ['C', 'Color on or off'],
  ['F', 'Flip left to right'],
  ['R', 'Rotate 90°'],
  ['G', 'Grid on or off'],
  ['L', 'Outlines on or off'],
  ['N', 'Notan on or off'],
  ['I', 'Eyedropper on or off'],
  ['K', 'Measure on or off'],
  ['← and →', 'Previous or next photo (photo set)'],
  ['Ctrl + Z', 'Undo (⌘ + Z on a Mac)'],
  ['Ctrl + Y', 'Redo (⌘ + Shift + Z on a Mac)'],
  ['+ and −', 'Zoom in or out'],
  ['0', 'Fit the image to the screen'],
  ['T', 'Start or pause the timer'],
  ['M', 'Focus mode'],
  ['Esc', 'Close, cancel, or leave focus mode'],
  ['?', 'This help'],
];

// ---------- Look and settings ----------

function applyLook(): void {
  const root = document.documentElement;
  if (prefs.theme === 'auto') delete root.dataset.theme;
  else root.dataset.theme = prefs.theme;
  root.dataset.text = prefs.textSize;
  document.body.classList.toggle('no-hints', !prefs.hints);
}

let installPrompt: (Event & { prompt: () => Promise<void> }) | null = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e as Event & { prompt: () => Promise<void> };
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  say('Sketsi-kaveri is installed.');
});

function settingsSection(): HTMLElement {
  const install = installPrompt
    ? button(
        'Install the app',
        async () => {
          await installPrompt?.prompt();
          installPrompt = null;
        },
        { icon: icons.download, cls: 'primary' },
      )
    : h('p', { class: 'hint' }, 'To install: use the install button of your browser, or "Add to Home Screen" on a phone.');
  return h(
    'div',
    { class: 'settings' },
    segmented(
      'Theme',
      [
        { value: 'auto', label: 'Auto' },
        { value: 'light', label: 'Light' },
        { value: 'dark', label: 'Dark' },
      ],
      prefs.theme,
      (v) => {
        prefs.theme = v;
        persist();
        applyLook();
      },
    ).el,
    segmented(
      'Text size',
      [
        { value: 'normal', label: 'Normal' },
        { value: 'large', label: 'Large' },
      ],
      prefs.textSize,
      (v) => {
        prefs.textSize = v;
        persist();
        applyLook();
      },
    ).el,
    segmented<ColorCode>(
      'Color code',
      [
        { value: 'hex', label: 'HEX' },
        { value: 'rgb', label: 'RGB' },
        { value: 'hsl', label: 'HSL' },
        { value: 'lab', label: 'LAB' },
      ],
      prefs.color.colorCode,
      (v) => {
        prefs.color.colorCode = v;
        persist();
        colorUi.refreshText();
      },
    ).el,
    (() => {
      const sel = h('select', { id: 'value-scale' }, ...(Object.keys(VALUE_SCALE_NAMES) as ValueScale[]).map((k) => h('option', { value: k, selected: prefs.color.valueScale === k }, VALUE_SCALE_NAMES[k])));
      sel.addEventListener('change', () => {
        prefs.color.valueScale = sel.value as ValueScale;
        persist();
        updateValueViews();
        colorUi.refreshText();
      });
      return h('div', { class: 'field' }, h('label', { class: 'field-label', for: 'value-scale' }, 'Value scale'), sel);
    })(),
    toggle('Add the settings to exported images', prefs.exportDetails, (v) => {
      prefs.exportDetails = v;
      persist();
    }).el,
    toggle('Show help text under the controls', prefs.hints, (v) => {
      prefs.hints = v;
      persist();
      applyLook();
    }).el,
    install,
  );
}

function openWelcome(): void {
  const dlg = $('#dlg-welcome') as HTMLDialogElement;
  const done = () => {
    prefs.welcomed = true;
    persist();
    dlg.close();
  };
  dialogShell(
    dlg,
    'Welcome to Sketsi-kaveri',
    'dlg-welcome-title',
    h('p', { class: 'summary' }, h('b', {}, 'Sketsi-kaveri helps you see light, dark and shapes in any photo. Then you can draw it.')),
    h(
      'ol',
      { class: 'steps big-steps' },
      h('li', {}, h('b', {}, 'Open a photo. '), 'Or use the sample image.'),
      h('li', {}, h('b', {}, 'Look at the values. '), 'Start with 2 or 3 tones.'),
      h('li', {}, h('b', {}, 'Draw on paper. '), 'Use the grid and the steps to check your drawing.'),
    ),
    h('p', { class: 'hint' }, 'Your photos stay on this device. Press ? at any time to see the help.'),
    h(
      'div',
      { class: 'row' },
      button(
        'Open a photo',
        () => {
          done();
          filePhoto.click();
        },
        { icon: icons.open, cls: 'primary' },
      ),
      button('Use the sample', () => done(), { icon: icons.next }),
    ),
    h('p', { class: 'hint' }, 'New to drawing? The portrait tutorial guides you from the first line to the last.'),
    h(
      'div',
      { class: 'row' },
      button(
        'Start the portrait tutorial',
        () => {
          done();
          openTutorial();
        },
        { icon: icons.learn },
      ),
    ),
  );
  dlg.addEventListener('close', () => {
    prefs.welcomed = true;
    persist();
  });
  dlg.showModal();
}

function openHelp(): void {
  const dlg = $('#dlg-help') as HTMLDialogElement;
  dialogShell(
    dlg,
    'Help and settings',
    'dlg-help-title',
    h('h3', {}, 'Settings'),
    settingsSection(),
    h('h3', {}, 'Start in 3 steps'),
    h(
      'ol',
      { class: 'steps' },
      h('li', {}, 'Click ', h('b', {}, 'Open photo'), '. Or drag a photo onto the page. Or paste a photo.'),
      h('li', {}, 'Choose ', h('b', {}, 'Values'), ' to see light and dark. Choose ', h('b', {}, 'Sketch'), ' to see a drawing guide.'),
      h('li', {}, 'Draw on paper. Use ', h('b', {}, 'Guides'), ' and ', h('b', {}, 'Practice'), ' to check your drawing.'),
    ),
    h(
      'div',
      { class: 'row' },
      button('Open the lessons', () => {
        dlg.close();
        openLearn('start', 'lessons');
      }, { icon: icons.learn }),
      button('Open the 12-month path', () => {
        dlg.close();
        openLearn('start', 'path');
      }, { icon: icons.next }),
      button('Open the portrait tutorial', () => {
        dlg.close();
        openTutorial();
      }, { icon: icons.play }),
    ),
    h('h3', {}, 'Keyboard keys'),
    h('table', { class: 'keys' }, h('tbody', {}, ...KEYS.map(([k, v]) => h('tr', {}, h('th', {}, h('kbd', {}, k)), h('td', {}, v))))),
    h('h3', {}, 'Mouse and touch'),
    h(
      'ul',
      {},
      h('li', {}, 'Drag to move the image.'),
      h('li', {}, 'Use the mouse wheel or two fingers to zoom.'),
      h('li', {}, 'Double-click to fit the image.'),
      h('li', {}, 'Open 2 or more photos to make a photo set. Use the arrows to change the photo.'),
    ),
    h('h3', {}, 'Privacy'),
    h('p', {}, 'All work happens on your device. The app does not upload your photos. The app has no ads and no tracking.'),
    h('h3', {}, 'Credits'),
    h(
      'p',
      { class: 'small' },
      'AI line art model: "Informative Drawings" by Caroline Chan (MIT license). ONNX version by Joseph Rocca. Runtime: ONNX Runtime Web (MIT license). PDF: jsPDF (MIT license).',
    ),
  );
  dlg.showModal();
}

// ---------- Keyboard ----------

window.addEventListener('keydown', (e) => {
  const target = e.target as HTMLElement;
  const typing = target.closest('input[type="text"], textarea, select');
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !typing && !document.querySelector('dialog[open]')) {
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) {
      e.preventDefault();
      undo();
      return;
    }
    if (k === 'y' || (k === 'z' && e.shiftKey)) {
      e.preventDefault();
      redo();
      return;
    }
  }
  if (e.key === 'Escape') {
    if (document.querySelector('dialog[open]')) return;
    if (viewer.tool === 'crop') cancelCrop();
    else if (viewer.tool === 'measure') setMeasure(false);
    else if (document.body.classList.contains('focus')) setFocus(false);
    else if (!probeEl.hidden) probeEl.hidden = true;
    else if (viewer.tool === 'eyedropper') setEyedropper(false);
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (target.closest('input, textarea, select, dialog[open]') && !(target instanceof HTMLInputElement && (target.type === 'range' || target.type === 'checkbox')))
    return;
  if (target instanceof HTMLInputElement && target.type === 'range' && e.key.startsWith('Arrow')) return;
  const actions: Record<string, () => void> = {
    o: () => filePhoto.click(),
    '1': () => selectTab('photo'),
    '2': () => selectTab('values'),
    '3': () => selectTab('color'),
    '4': () => selectTab('sketch'),
    '[': () => changeLevels(-1),
    ']': () => changeLevels(1),
    c: () => setRender({ color: !prefs.render.color, view: 'photo' }),
    f: () => void flip('h'),
    r: () => void rotate(),
    g: () => setGuides({ grid: !prefs.guides.grid }),
    // Outlines work in the Photo and Values views. In the Sketch view, go to the Values view.
    l: () => setRender({ outlines: !prefs.render.outlines, view: prefs.render.view === 'sketch' ? 'values' : prefs.render.view }),
    n: () => setRender({ notan: !prefs.render.notan, view: 'values', highlight: -1 }),
    i: () => setEyedropper(viewer.tool !== 'eyedropper'),
    k: () => setMeasure(viewer.tool !== 'measure'),
    '+': () => viewer.zoomBy(1.25),
    '=': () => viewer.zoomBy(1.25),
    '-': () => viewer.zoomBy(1 / 1.25),
    '0': () => viewer.fit(),
    t: () => (timer.running ? timer.pause() : timer.start()),
    m: () => setFocus(!document.body.classList.contains('focus')),
    '?': () => openHelp(),
  };
  // Arrow keys change the photo only when no control has the focus.
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && (target === document.body || target.closest('#viewer')) && photoSet.length > 1) {
    e.preventDefault();
    void goPhoto(e.key === 'ArrowLeft' ? -1 : 1);
    return;
  }
  const action = actions[e.key.toLowerCase()];
  if (action) {
    e.preventDefault();
    action();
  }
});

// ---------- Start ----------

// The AI runs by itself only if the model is already saved on this device.
if ('caches' in window) {
  caches
    .open('sb-large-files')
    .then((c) => c.keys())
    .then((keys) => (aiSeen = keys.some((k) => k.url.endsWith('.onnx'))))
    .catch(() => undefined);
}

window.addEventListener('resize', () => last && updateValueViews());
// Safety: if the browser scrolls the page (for example to show a focused control), put it back.
for (const el of [document.documentElement, document.body]) {
  el.addEventListener('scroll', () => {
    if (el.scrollTop || el.scrollLeft) el.scrollTo(0, 0);
  });
}
window.addEventListener('scroll', () => {
  if (window.scrollY || window.scrollX) window.scrollTo(0, 0);
});
applyLook();
syncAll();
selectTab(prefs.tab);
updateSketchControls();
viewer.setGuides(prefs.guides);
void useOriginal(sampleImage(), 'Sample still life').then(() => say('This is a sample image. Click "Open photo" to use your own photo.'));
if (!prefs.welcomed) openWelcome();

// ---------- Offline use and updates ----------

const toastEl = $('#toast');
function toast(message: string, action?: { label: string; run: () => void }): void {
  toastEl.replaceChildren(h('span', {}, message));
  if (action) toastEl.append(button(action.label, action.run, { cls: 'primary small' }));
  const close = button('', () => (toastEl.hidden = true), { icon: icons.close, cls: 'small quiet', title: 'Close' });
  close.setAttribute('aria-label', 'Close');
  toastEl.append(close);
  toastEl.hidden = false;
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
    // A new version takes control. Tell the user, but do not reload without asking.
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController) toast('A new version of Sketsi-kaveri is ready.', { label: 'Reload', run: () => location.reload() });
    });
  });
}
