# Sketch Buddy — Build Plan

> **Short summary (read this first)**
>
> - Sketch Buddy is a free web app for people who learn to draw.
> - It runs in the browser. It is hosted on GitHub Pages.
> - It shows the light and dark areas (values) of a photo.
> - It changes a photo into a line drawing or a shaded sketch.
> - All work happens on your device. The app does not send photos to a server.
>
> **Status (1 December 2026):** Version 1.1 is built. All items with ☑ are done.

---

## 1. Writing rules for all docs

We use these rules in every document and in all text in the app.

**Plain English (ASD-STE100 style)**

- Write one instruction in one sentence.
- Keep instructions to 20 words or fewer.
- Keep descriptions to 25 words or fewer.
- Use active voice. Example: "Click **Open**." Do not write "The button should be clicked."
- Use the same word for the same thing every time.
- Do not use idioms or jokes.

**Easy to focus (ADHD friendly)**

- Start each page with a short summary.
- Use numbered steps for tasks.
- Use checklists (☑) for progress.
- Put one idea in each paragraph.
- Make important words **bold**.
- Put extra detail in a closed "More information" section.
- Show how long a task takes. Example: "⏱ 2 minutes".

---

## 2. What the app must do

### 2.1 Value Study features (match the original app)

Source: valuestudy.app/en/features (checked on 1 December 2026).

| Done | Feature | What it does |
|---|---------|--------------|
| ☑ | **Value Selector** | A value scale with + and − buttons. Click a tone to highlight the same tone on the photo. |
| ☑ | **Shape Simplification** | Groups the photo into 2, 3, 4, or more tones. |
| ☑ | **Histogram** | A chart that shows how much of each tone the photo has. |
| ☑ | **Grid Overlay** | Puts lines over the photo to help with proportions. |
| ☑ | **Toggle Outlines** | Shows or hides lines around each tone shape. |
| ☑ | **Eyedropper** | Tap the photo. The app shows the value as a percent. |
| ☑ | **Toggle Color** | Switches between color and grayscale. |
| ☑ | **Flip Image** | Mirrors the photo left to right. You see mistakes more clearly. |
| ☑ | **Gallery** | Saves your studies. You can open them again later. |
| ☑ | **Export** | Saves a study as an image file. |
| ☑ | **Languages** | The original has 14 languages. Sketch Buddy uses English only (your decision). |
| ☑ | **Privacy** | All work happens on the device. No ads. No uploads. |
| ☑ | **Learn pages** | Short lessons: values, Notan, glossary, beginner exercises. |

### 2.2 Extra features

**Look at the photo**

| Done | Feature | What it does |
|---|---------|--------------|
| ☑ | **Open photo** | Open a file, drag a file, paste, or use the camera. |
| ☑ | **Zoom and move** | Use the mouse, touch, or keys. |
| ☑ | **Crop, rotate, flip up/down** | Change the photo before you study it. |
| ☑ | **Step mode** | Starts with black and white. Adds one tone at a time. |
| ☑ | **Squint (blur)** | Blurs detail so you see the big shapes. |
| ☑ | **Notan** | Shows only 2 or 3 tones. Use a slider to set the split. |
| ☑ | **Compare slider** | Drag a line to see the original and the study. |
| ☑ | **Color tools** | Shows the main colors and their values. |

**Guides**

| Done | Feature | What it does |
|---|---------|--------------|
| ☑ | **Custom grid** | Set rows, columns, color, and line width. |
| ☑ | **Diagonal lines** | Adds lines from corner to corner. |
| ☑ | **Thirds** | Shows the rule-of-thirds lines. |

**Practice tools**

| Done | Feature | What it does |
|---|---------|--------------|
| ☑ | **Check my drawing** | Put a photo of your drawing over the reference. Change the opacity to find errors. |
| ☑ | **Timer** | Gesture practice: 30 s, 1 min, 2 min, 5 min. |
| ☑ | **Guided steps** | Shows the drawing order: big shapes → outline → values → details. |
| ☑ | **Focus mode** | Hides all buttons. Shows only the image. |

**Save and share**

| Done | Feature | What it does |
|---|---------|--------------|
| ☑ | **Export image** | Save any view as a PNG. |
| ☑ | **Print sheet** | Make a PDF page with the photo, the grid, and the value scale. |
| ☑ | **Works offline** | Install the app. Use it without the internet. |
| ☑ | **Remember settings** | The app keeps your last settings on your device. |

### 2.3 Main feature: Sketch Maker

The Sketch Maker changes any photo into a drawing guide. Your example image shows the 4 types of output.

| Done | Output | What it looks like |
|---|--------|--------------------|
| ☑ | **Line art** | Clean black outlines on white. Like the top-left and bottom-right of your example. |
| ☑ | **Value sketch** | Soft gray shading, like pencil. Like the top-right of your example. |
| ☑ | **Lines + values** | Outlines with 2 or 3 flat tones. Good for beginners. |
| ☑ | **Big shapes** | Simple blocks only. This is the first step of a drawing. |

**Controls**

- **Detail**: Fewer lines or more lines.
- **Line weight**: Thin or thick lines.
- **Clean up**: Removes small dots and short lines.
- **Shading softness**: Hard tones or soft tones.
- **Paper**: White paper or toned paper.

<details>
<summary>More information: how Sketch Maker works</summary>

1. The app changes the photo to lightness values (CIELAB L*). This matches how people see light.
2. The app smooths the photo but keeps the edges (bilateral filter).
3. **Line art** uses XDoG (Extended Difference of Gaussians). XDoG gives lines that look hand drawn.
4. The app removes small specks (connected-component filter).
5. **Value sketch** groups lightness into tones. It then adds a soft pencil texture.
6. **AI mode:** A line-drawing model runs in the browser with ONNX Runtime Web. The app downloads it only when you use it. The model has the MIT license.

</details>

---

## 3. Technology

| Part | Choice | Why |
|------|--------|-----|
| Build tool | **Vite** | Fast. Makes static files for GitHub Pages. |
| Language | **TypeScript** | Finds errors before the app runs. |
| UI | **Plain TypeScript** | Small and fast. No large framework. |
| Image work | **Canvas 2D + Web Workers** | Fast filters. The page does not freeze. |
| Offline | **Service worker (PWA)** | The app works without internet. |
| Tests | **Vitest** (logic) and **Playwright** (browser) | Catches errors in filters and buttons. |
| AI | **ONNX Runtime Web** + "Informative Drawings" model (MIT) | Runs on the device. Downloads once (about 32 MB). |
| Hosting | **GitHub Pages + GitHub Actions** | Free. Deploys on each push to `main`. |

**Privacy:** No server. No tracking. Photos stay on your device.

---

## 4. Build steps

Each phase ends with a working app that you can use.

### Phase 0 — Set up (⏱ about 1 session)

- ☑ Make the Vite + TypeScript project.
- ☑ Add the GitHub Action that deploys to GitHub Pages.
- ☑ Add `README.md` with a short summary and 3 quick-start steps.
- ☑ **Result:** An empty page is live on GitHub Pages.

### Phase 1 — Photo viewer (⏱ about 1 session)

- ☑ Open a photo (file, drag, paste, camera).
- ☑ Zoom, move, crop, rotate, mirror.
- ☑ Layout for phone, tablet, and a narrow side window.
- ☑ **Result:** You can open and look at a photo.

### Phase 2 — Value Study (⏱ about 2 sessions)

- ☑ Toggle Color and Flip Image.
- ☑ Shape Simplification (2 to 10 tones).
- ☑ Value Selector with + and − buttons.
- ☑ Eyedropper with value percent.
- ☑ Histogram.
- ☑ Toggle Outlines.
- ☑ Step mode, Squint, Notan, compare slider.
- ☑ **Result:** All main Value Study features work.

### Phase 3 — Guides (⏱ about 1 session)

- ☑ Custom grid, diagonals, thirds.
- ☑ **Result:** You can measure proportions.

### Phase 4 — Sketch Maker (⏱ about 2–3 sessions)

- ☑ Line art (XDoG).
- ☑ Value sketch.
- ☑ Lines + values.
- ☑ Big shapes.
- ☑ All controls.
- ☑ **Result:** Any photo becomes a drawing guide, like your example.

### Phase 5 — Practice tools (⏱ about 1 session)

- ☑ Check my drawing (overlay).
- ☑ Timer.
- ☑ Guided steps.
- ☑ Focus mode.

### Phase 6 — Save, offline, languages (⏱ about 1 session)

- ☑ Export PNG and print sheet (PDF).
- ☑ Gallery (saved on your device).
- ☑ Install as an app. Works offline.
- ☑ All text in English.
- ☑ Learn pages in plain English.

### Phase 7 — Quality (⏱ about 1 session)

- ☑ Tests for each filter.
- ☑ Keyboard use and screen reader labels.
- ☑ Check speed with large photos (12 MP or more).
- ☑ Write the user guide in plain English.

### Phase 8 — Version 1.1 (done)

- ☑ Adjust photo: exposure, contrast, auto levels.
- ☑ Simple colors (2 to 12 colors).
- ☑ Measure tool with angle, length and unit.
- ☑ Live value under the mouse.
- ☑ Undo and redo.
- ☑ Photo sets, and the timer opens the next photo.
- ☑ Welcome window, settings, install button, update message.
- ☑ README and guides follow ASD-STE100. A checker tests them.

### Phase 9 — Version 1.2 (done)

- ☑ Portrait tutorial in 13 steps, in the app and as a document.

### Phase 10 — Version 1.3 (done)

- ☑ Color tab: simple colors, warm and cool map, picked colors with markers, color details and compare.
- ☑ Find colors automatically, and highlight similar colors.
- ☑ Paint mixing: recipes, mixer, mix check, saved recipes.
- ☑ More photo adjustments, crop shapes, grid options, value scales and color codes.

### Phase 11 — Version 1.4 (done)

- ☑ 12-month learning path with set-up buttons, ticks and a master study worksheet.
- ☑ Value key under the histogram.

### Later (ideas)

- ☐ Faster AI with WebGPU on computers that have it.
- ☐ More languages (not planned now).

---

## 5. Folder layout

```text
sketchbuddy/
├─ docs/            Plans and user guide
├─ public/          Icons, app manifest, AI model
├─ src/
│  ├─ ui/           Buttons, panels, and layout
│  ├─ filters/      Grayscale, value levels, line art, sketch
│  ├─ workers/      Image work that runs in the background
│  ├─ content/      Lessons for the Learn window
│  └─ main.ts       Start point of the app
├─ tests/           Vitest unit tests
├─ scripts/         Playwright browser test
└─ .github/workflows/deploy.yml
```

---

## 6. Decisions

| Question | Decision |
|---|---|
| App name | **Sketch Buddy** |
| AI line-art mode | **Yes.** Included in version 1. |
| Languages | **English only.** |
