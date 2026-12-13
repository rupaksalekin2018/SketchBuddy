# Sketch Buddy — Developer Guide

> **Summary**
>
> - Sketch Buddy is a static web app. It has no server.
> - It uses TypeScript, Vite and Web Workers. It uses no UI framework.
> - GitHub Actions tests the app, builds it and puts it on GitHub Pages.
> - All text must follow [WRITING-RULES.md](WRITING-RULES.md).

**Contents**

1. [Requirements](#1-requirements)
2. [Set up the project](#2-set-up-the-project)
3. [Commands](#3-commands)
4. [Folder layout](#4-folder-layout)
5. [How the app works](#5-how-the-app-works)
6. [Add a new setting](#6-add-a-new-setting)
7. [Tests](#7-tests)
8. [Deploy to GitHub Pages](#8-deploy-to-github-pages)
9. [Offline use and the service worker](#9-offline-use-and-the-service-worker)
10. [The AI model](#10-the-ai-model)
11. [Rules for changes](#11-rules-for-changes)

---

## 1. Requirements

| Tool | Version | Why |
|---|---|---|
| Node.js | 20 or newer | Runs the build tools and the tests. |
| npm | 10 or newer | Installs the packages. |
| Git | Any | Gets the code. |
| Playwright | Any | Runs the browser test. This is optional. |

---

## 2. Set up the project

⏱ 5 minutes

1. Get the code.

   ```bash
   git clone https://github.com/rupaksalekin2018/SketchBuddy.git
   ```

2. Go into the project folder.

   ```bash
   cd SketchBuddy
   ```

3. Install the packages.

   ```bash
   npm install
   ```

4. Start the development server.

   ```bash
   npm run dev
   ```

5. Open http://localhost:5173/ in your browser.

**Result:** The app opens. When you save a file, the page updates.

---

## 3. Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development server. |
| `npm test` | Runs the unit tests and the writing-rules checker. |
| `npm run check:docs` | Runs only the writing-rules checker. |
| `npm run build` | Checks the types. Then makes the files for the web in `dist`. |
| `npm run preview` | Shows the files from `dist` at http://localhost:4173/. |
| `npm run smoke` | Runs the browser test against the preview server. |

---

## 4. Folder layout

```text
.github/workflows/deploy.yml   Test, build and deploy to GitHub Pages
docs/                          Guides, plan and writing rules
docs/images/                   Screenshots for the README
public/                        Files that the build copies without change
public/models/line-art.onnx    The AI line art model (17 MB)
public/icons/                  App icons
scripts/smoke.mjs              Browser test (Playwright)
scripts/check-docs.mjs         Writing-rules checker
src/main.ts                    Start point. Makes the panels and connects all parts.
src/pipeline.ts                Joins the filters for each view
src/settings.ts                All settings and their start values
src/engine.ts                  Sends work to the workers
src/filters/                   Image filters (pure functions)
src/image/source.ts            Open, crop, rotate and flip a photo
src/ui/                        Viewer, controls and icons
src/workers/                   Image worker and AI worker
src/content/learn.ts           The Learn lessons
src/content/tutorial.ts        The portrait tutorial (text and app set-up for each step)
src/content/tutorial-md.ts     Makes docs/TUTORIAL-PORTRAIT.md from the tutorial
src/color-ui.ts                The Color tab and the Paint mixing window
src/content/path.ts            The 12-month learning path (text, set-up and worksheet)
src/content/path-md.ts         Makes docs/LEARNING-PATH.md from the path
src/content/path-art.ts        The pictures of the path (SVG, made in code)
src/path-ui.ts                 The 12-month path in the Learn window
src/storage.ts                 Gallery (IndexedDB) and settings (localStorage)
src/export.ts                  PNG and PDF export
src/sw-template.js             Service worker template
tests/                         Unit tests (Vitest)
```

---

## 5. How the app works

### 5.1 The parts

```text
main.ts (page)  ──settings──▶  process.worker.ts  ──▶  pipeline.ts  ──▶  filters/*
     ▲                                │
     └──────────── image ─────────────┘

main.ts (page)  ──photo──▶  ai.worker.ts  (ONNX Runtime Web + model)
```

1. `main.ts` keeps the settings. It makes the panels and the buttons.
2. When a setting changes, `main.ts` sends all settings to the image worker.
3. The image worker calls `Pipeline.render()`.
4. The pipeline runs the filters. It keeps recent results in a small cache.
5. The worker sends the new image back. The viewer shows it.

The image worker does the slow work. So the page does not stop.

### 5.2 Only the newest request runs

`Engine.render()` keeps only the newest settings. When the worker finishes, it starts the newest request. This keeps the sliders fast.

### 5.3 The working image

- The app makes very large photos smaller when it opens them. The long side is 3000 pixels or less.
- Crop, rotate and flip make the "working image". Its long side is 1600 pixels or less.
- All filters use the working image.

### 5.4 Values

- The filters use **lightness** (CIELAB L* divided by 100). It matches how people see light.
- 0 is black. 1 is white. The app shows lightness as a percent.

### 5.5 Main filters

| File | What it does |
|---|---|
| `color.ts` | Changes colors to lightness and back. |
| `adjust.ts` | Exposure, contrast and auto levels. |
| `blur.ts` | Gaussian blur and max filter. |
| `quantize.ts` | Puts each pixel in a tone. Has 3 ways to split the tones. |
| `regions.ts` | Finds connected areas. Removes small areas. Finds edges. |
| `lines.ts` | Line art (Difference of Gaussians). Cleans and thickens lines. |
| `palette.ts` | Finds the main colors (k-means in CIELAB). |
| `colorgroups.ts` | Puts each pixel in a color group (simple colors). |
| `resize.ts` | Changes the size of the AI drawing. |
| `colorinfo.ts` | Color codes, names, CIEDE2000 (ΔE), temperature, value scales and color extraction. |
| `temperature.ts` | The warm and cool map. It compares each area with the middle warmth of the photo. |
| `mixing.ts` | Paints, Kubelka-Munk mixing, recipes, mixing steps and mix advice. |

### 5.6 Paint mixing model

- Each paint has a typical masstone color (sRGB) and a tinting strength.
- The app changes each color channel to K/S (absorption divided by scattering). Then it mixes the K/S values by weight. This is the Kubelka-Munk model, used one time for each channel.
- The recipe search tries all groups of 1 to 3 paints (4 paints for small palettes). It uses a weight grid, then a small local search.
- The coarse search uses the fast CIE76 difference. The final result uses CIEDE2000.
- The model is an estimate. Real paints differ by brand, so the app says so in the window and in the docs.

---

## 6. Add a new setting

⏱ 15 minutes

1. Add the setting to `RenderSettings` in `src/settings.ts`.
2. Add its start value to `DEFAULT_RENDER`.
3. Use the setting in `src/pipeline.ts`. Add it to the cache key of each step that uses it.
4. Add a control in `src/main.ts`. Use `slider`, `toggle` or `segmented` from `src/ui/dom.ts`.
5. Wrap the control in `bind()`. Then undo, redo and reset update the control.
6. Add a unit test in `tests/filters.test.ts`.
7. Add the setting to `docs/USER-GUIDE.md`.
8. Run `npm test`.

**Result:** The setting works, and it is saved on the device.

---

## 7. Tests

### 7.1 Unit tests

- Run `npm test`.
- The tests are in the `tests` folder.
- They test the filters, the pipeline, the photo edits and the writing rules.

### 7.2 Browser test

⏱ 3 minutes

1. Build the app.

   ```bash
   npm run build
   ```

2. Start the preview server in a second terminal.

   ```bash
   npm run preview
   ```

3. Run the browser test.

   ```bash
   npm run smoke
   ```

**Result:** The terminal shows a ✓ for each check. The last line is "All checks passed."

You can set these options before the command:

| Option | What it does |
|---|---|
| `SMOKE_PHOTO=a.jpg,b.jpg` | Opens these photos. 2 or more photos make a photo set. |
| `SMOKE_SHOTS=folder` | Saves a screenshot of each step in the folder. |
| `SMOKE_AI=1` | Also tests the AI mode. This downloads the AI model. |
| `SMOKE_URL=address` | Tests another address. |

---

## 8. Deploy to GitHub Pages

### 8.1 Turn on GitHub Pages (one time)

1. Open the repository on GitHub.
2. Click **Settings**. Then click **Pages**.
3. Under **Source**, select **GitHub Actions**.

### 8.2 Deploy

1. Push to the `main` branch.
2. Open the **Actions** tab. Find the "Deploy to GitHub Pages" run.
3. Wait for the run to finish (about 2 minutes).

**Result:** The app is at `https://<user>.github.io/<repository>/`.

The workflow runs `npm test` before the build. If a test fails, GitHub does not deploy the app.

---

## 9. Offline use and the service worker

- The build makes `sw.js` from `src/sw-template.js`.
- The service worker saves all app files on the device at the first visit.
- It saves the AI files (`.onnx` and `.wasm`) only when the user uses the AI.
- Pages load from the network first. If there is no network, they load from the saved copy.
- Each build has a new version name. The service worker deletes old saved files.
- When a new version takes control, the app shows a message with a **Reload** button.

---

## 10. The AI model

| Item | Value |
|---|---|
| Model | "Informative Drawings" by Caroline Chan (MIT license) |
| File | `public/models/line-art.onnx` (17 MB) |
| ONNX version | By Joseph Rocca |
| Runtime | ONNX Runtime Web (WebAssembly, 1 thread) |
| Input | RGB image, values 0 to 1, shape [1, 3, height, width] |
| Output | Gray image, 0 is ink and 1 is paper, shape [1, 1, height, width] |

- The app changes the photo size to a multiple of 8. The long side is 512, 768 or 1024 pixels.
- GitHub Pages does not allow the headers for many threads. So the AI uses 1 thread.

---

## 11. Rules for changes

### Change the portrait tutorial

1. Change the text or the set-up in `src/content/tutorial.ts`.
2. Make the document again:

   ```bash
   UPDATE_DOCS=1 npx vitest run tests/tutorial.test.ts
   ```

3. If a screenshot must change, replace the file in `docs/images/tutorial`.
4. Run `npm test`. The test fails if the document is old or a sentence is too long.

### Change the 12-month learning path

1. Change the text or the set-up in `src/content/path.ts`.
   To change a picture, change `src/content/path-art.ts`. The key of a picture is a stage id or "stage id/practice id".
2. Make the document and the pictures in `docs/images/path` again:

   ```bash
   UPDATE_DOCS=1 npx vitest run tests/path.test.ts
   ```

3. Run `npm test`.

### General rules

1. Keep all image work in the workers or in `src/filters`.
2. Write filters as pure functions. Add a unit test for each filter.
3. Follow [WRITING-RULES.md](WRITING-RULES.md) for all text in the app and in the docs.
4. Run `npm test` and `npm run build` before you push.
5. Add a line to [CHANGELOG.md](../CHANGELOG.md) for each change that users can see.
6. Do not add tracking, ads or a server. The app must keep photos on the device.
