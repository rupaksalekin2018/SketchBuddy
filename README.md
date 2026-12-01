# Sketch Buddy

> **Summary**
>
> - Sketch Buddy is a free web app for people who learn to draw.
> - It shows the light and dark areas (values) of any photo.
> - It changes any photo into a line drawing or a shaded sketch.
> - It runs in your browser. Your photos stay on your device.
> - It works offline after the first visit.

**Open the app:** https://rupaksalekin2018.github.io/SketchBuddy/

---

## Start in 3 steps (⏱ 1 minute)

1. Click **Open photo**. Or drag a photo onto the page.
2. Click **Values** to see light and dark. Click **Sketch** to see a drawing guide.
3. Draw on paper. Use **Guides** and **Practice** to check your drawing.

Read the full guide: [docs/USER-GUIDE.md](docs/USER-GUIDE.md).

---

## What it can do

### Value study

| Feature | What it does |
|---|---|
| **Value Selector** | Shows a value scale. Click a tone to highlight it on the photo. Use − and + to change the number of tones. |
| **Shape Simplification** | Groups the photo into 2 to 10 tones. Removes small spots. |
| **Step by step** | Starts with 2 tones. Adds one tone at each step. |
| **Notan** | Shows only light and dark. You set the split. |
| **Histogram** | Shows how much of each value the photo has. |
| **Outlines** | Draws a line around each tone shape. |
| **Eyedropper** | Click the photo to read the value as a percent. |
| **Color on/off** | Switches between color and grayscale. |
| **Squint** | Blurs details, so you see the big shapes. |
| **Main colors** | Shows the main colors and the value of each color. |

### Sketch Maker

| Type | What it looks like |
|---|---|
| **Line art** | Clean black outlines on white paper. |
| **Value sketch** | Soft pencil shading. |
| **Lines + values** | Outlines with 3 flat tones. |
| **Big shapes** | Simple blocks. Draw these first. |
| **AI line art** | An AI model draws lines like an artist. It runs on your device. |

### Other tools

- **Flip, rotate, crop.** A flipped image shows mistakes in your drawing.
- **Compare slider.** Shows the original photo and the study side by side.
- **Guides.** Grid, square cells, diagonals, thirds, and center lines.
- **Check my drawing.** Put a photo of your drawing over the reference.
- **Timer.** For timed drawing practice.
- **Guided steps.** Shows the correct view for each drawing step.
- **Focus mode.** Shows only the image.
- **Gallery.** Saves your studies on your device.
- **Export.** Download a PNG, or a one-page PDF print sheet.
- **Learn.** Short lessons, exercises, and a glossary.
- **Install.** Add the app to your home screen or desktop.

---

## For developers

### Run the app on your computer (⏱ 5 minutes)

You need [Node.js](https://nodejs.org/) 20 or newer.

1. Get the code.

   ```bash
   git clone https://github.com/rupaksalekin2018/SketchBuddy.git
   ```

2. Go into the folder.

   ```bash
   cd SketchBuddy
   ```

3. Install the packages.

   ```bash
   npm install
   ```

4. Start the app.

   ```bash
   npm run dev
   ```

5. Open the address that the command shows (usually http://localhost:5173/).

### Test

- Run the unit tests:

  ```bash
  npm test
  ```

- Run the browser test. Start the app with `npm run build` and `npm run preview` first. Playwright must be installed.

  ```bash
  npm run smoke
  ```

### Put the app on GitHub Pages

The workflow file `.github/workflows/deploy.yml` builds and publishes the app.

1. Open the repository on GitHub.
2. Click **Settings**, then **Pages**.
3. Under **Source**, choose **GitHub Actions**.
4. Push to the `main` branch. The app goes live after about 2 minutes.

### Folder layout

```text
docs/           Plan and user guide
public/         Icons, app manifest, AI model
scripts/        Browser test
src/
  content/      Lessons for the Learn window
  filters/      Image filters (values, lines, blur, colors)
  image/        Open, crop, rotate, flip
  ui/           Viewer, buttons, icons
  workers/      Image work and AI that run in the background
  main.ts       Start point of the app
  pipeline.ts   Joins the filters for each view
tests/          Unit tests
```

### Writing rules

All text in the app and in the docs follows these rules:

- One instruction in one sentence.
- Instructions have 20 words or fewer.
- Active voice. Simple words. The same word for the same thing.
- A short summary at the top of each page.
- Numbered steps and checklists.

---

## Privacy

- The app has no server. All work happens in your browser.
- The app does not upload your photos.
- The app has no ads and no tracking.

## Credits and license

- Sketch Buddy: MIT license. See [LICENSE](LICENSE).
- AI line art model: "Informative Drawings" by Caroline Chan (MIT license). ONNX version by Joseph Rocca.
- Other parts: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
