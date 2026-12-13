# Change Log

> **Summary:** This file lists the changes in each version of Sketch Buddy. The newest version is first.

## 1.5.1 — 13 December 2026

### Fixed

- The smoke test (`npm run smoke`) failed at the Color tab. It checked the colors before the render was done.
- The app now marks each render as "working" or "idle". The smoke test waits for "idle".
- "Working…" stays on until the newest render is done.

## 1.5.0 — 13 December 2026

### New

- **Pictures in the 12-month path.** Each practice has a picture. Some stages, the first page and the last page have a picture too.
- Pictures for drawing: the 5 basic forms, measuring, the 5 parts of light and value scales.
- Pictures for watercolor: water control, washes, complementary strips, the color wheel, a limited palette, warm and cool light, and glazing.
- Pictures for planning: the rule of thirds, thumbnails, crops, the eye path, value keys and a painting plan.
- The same pictures are in [docs/LEARNING-PATH.md](docs/LEARNING-PATH.md). They are in `docs/images/path`.
- All pictures are new drawings, made in code. A test keeps the picture files up to date.

## 1.4.0 — 13 December 2026

### New

- **12-month learning path** in the **Learn** window: 6 stages for sketching and watercolor.
- Each stage has a goal, a focus list, an ignore list, practices and a "ready for the next stage" checklist.
- Each practice with a **Set up Sketch Buddy** button sets up the correct view, timer or paint mixer.
- **Done** boxes. The app remembers your stage and your ticks.
- **Master study worksheet** with questions before and after you paint. The app saves it while you type. You can download it as a text file.
- **Value key** (high, middle or low key) under the histogram in the **Values** tab.
- New document: [docs/LEARNING-PATH.md](docs/LEARNING-PATH.md).
- The order of the stages follows the "12-Month Roadmap for Sketching & Watercolor" by Mallery Jane. The text is new, simplified text.

## 1.3.0 — 13 December 2026

### New

- **Color tab** with 3 views: **Photo**, **Simple colors** and **Warm and cool**.
- **Simple colors:** 2 methods (**Clusters** and **Poster**), up to 16 colors, simplify, and edges.
- **Warm and cool:** a map of the warmer and the cooler areas, with a balance and smoothing.
- **Pick colors:** numbered markers on the image (a color map), a magnifier, and 4 sample sizes.
- **Find colors automatically:** dominant colors, the range from dark to light, or accent colors.
- **Color details:** value, hue, saturation, temperature, complement, and HEX, RGB, HSL and LAB codes.
- **Compare 2 colors:** value, temperature, saturation, hue and color difference (ΔE).
- **Highlight similar colors**, with a tolerance and 2 styles.
- **Paint mixing:** recipes from your own paints, simpler recipes, mixing steps, a mixer, a mix check and saved recipes.
- **Exports:** color map (PNG), color list (CSV), recipe cards (PDF) and recipes (CSV).
- **Adjust photo:** warmth, saturation, shadows and highlights.
- **Crop shapes** for common paper and canvas sizes, in portrait or landscape.
- **Hold: original** button to see the original photo.
- **Values:** colorize (hue of the photo, or false color), value range, and splits that you drag on the histogram.
- **Notan:** auto split and invert.
- **Sketch:** line darkness and invert.
- **Grid:** cell shape (free, fill or square), subdivisions and line type.
- **Settings:** color code, value scale (percent, 1 to 10, 1 to 9, Munsell), and settings under exported images.
- **Learn:** 2 new lessons about warm and cool colors, and paint mixing.

### Changed

- **Simple colors** moved from the **Photo** tab to the new **Color** tab.
- With the eyedropper on, a drag moves the magnifier. It does not move the image.
- The tabs show in 2 rows of 4.
- The **4** key opens the **Sketch** view. The **3** key opens the **Color** view.

## 1.2.0 — 1 December 2026

### New

- **Portrait tutorial:** 13 steps from a blank page to a finished portrait. It is in the **Practice** tab.
- Each tutorial step sets up the app, shows numbered steps, and has a checklist.
- The app remembers the tutorial step and the ticks.
- The welcome window and the help window can open the tutorial.
- New document: [docs/TUTORIAL-PORTRAIT.md](docs/TUTORIAL-PORTRAIT.md), with a screenshot for each step.

### Changed

- The portrait tutorial replaces the 5 guided steps.
- "Fit to screen" keeps the image below the toolbar.
- When the crop bar or the measure bar shows, the image fits above it.
- Outlines are thicker, so they are easier to see on a photo.
- A drag on the image or the buttons does not select text.

## 1.1.1 — 1 December 2026

### New

- **Outlines on the photo:** The **Outlines** switch also works in the **Photo** view. It shows the tone shapes on the real photo.
- **Outline color:** Select red, blue, black or white.
- The **Photo** tab now has an **Outlines** switch and a **Number of tones** slider.

### Fixed

- After a click on a switch low in the panel, the whole page moved up. Then the top bar and the tabs were off the screen. Now the page cannot move.
- The **L** key does not change the view from **Photo** to **Values** any more.

## 1.1.0 — 1 December 2026

### New

- **Adjust photo:** Exposure, contrast and auto levels. They help with dark or flat photos.
- **Simple colors:** Shows only 2 to 12 main colors, with the value of each color.
- **Measure:** Shows the angle and the length of a line. You can set a unit, for example the head.
- **Live value:** With the eyedropper on, the value under the mouse shows at the bottom of the screen.
- **Undo and redo:** Use the toolbar arrows, or press **Ctrl + Z** and **Ctrl + Y**.
- **Photo set:** Open 2 or more photos. Use the arrows or the **←** and **→** keys to change the photo.
- **Timer:** The timer can open the next photo when the time ends. This is good for gesture practice.
- **Gallery:** Use all saved studies as a photo set.
- **Welcome window:** Shows 3 steps the first time that you open the app.
- **Settings:** Theme (light or dark), large text, and help text on or off.
- **Install button:** Shows in Settings when the browser can install the app.
- **Update message:** Tells you when a new version is ready.
- **Double-tap:** On a touch screen, a double-tap fits the image.
- **Learn:** 3 new lessons about measuring, gesture practice and simple colors.

### Changed

- The phone toolbar shows fewer buttons, so all of them fit.
- The README and all guides follow ASD-STE100 writing rules.
- A checker tests the writing rules. The unit tests run it.

## 1.0.0 — 1 December 2026

### New

- Value study: Value Selector, 2 to 10 tones, step by step, Notan, histogram, outlines, eyedropper, squint.
- Sketch Maker: line art, value sketch, lines and values, big shapes, AI line art.
- Photo tools: open, drag, paste, camera, crop, rotate, flip, compare, main colors.
- Guides: grid, square cells, diagonals, thirds, center lines.
- Practice: guided steps, timer, check my drawing, focus mode.
- Save: Gallery, PNG file, PDF print sheet.
- Learn: 11 lessons and a glossary.
- Offline use, and install as an app.
