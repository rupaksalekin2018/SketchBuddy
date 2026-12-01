/**
 * Portrait tutorial: from the first line to the finished portrait.
 *
 * The method comes from 2 drawing lessons:
 * draw shapes and tones (not features), and work from big shapes to small details.
 *
 * Writing rules (docs/WRITING-RULES.md): one instruction per sentence,
 * 20 words or fewer per instruction, active voice.
 * Text between ** and ** shows in bold.
 */
import type { GuideSettings, RenderSettings } from '../settings';

export interface TutorialSetup {
  render?: Partial<RenderSettings>;
  guides?: Partial<GuideSettings>;
  /** Turn on the Measure tool. */
  measure?: boolean;
}

export interface TutorialStep {
  id: string;
  title: string;
  /** Minutes for this step. */
  minutes: number;
  /** One sentence: what you do in this step. */
  goal: string;
  /** What the app shows after "Set up this step". */
  app: string;
  setup: TutorialSetup;
  /** Numbered instructions. */
  steps: string[];
  /** Check your drawing before you go to the next step. */
  check: string[];
  /** A common mistake and how to stop it. */
  mistake?: string;
  tip?: string;
}

export const TUTORIAL_TITLE = 'Portrait tutorial';

export const TUTORIAL_SUMMARY = [
  'This tutorial takes you from a blank page to a finished portrait in 13 steps.',
  'You draw shapes and tones, not eyes, noses and mouths.',
  'You work from big shapes to small details.',
  'Each step has a button that sets up Sketch Buddy for that step.',
  'The full portrait takes about 2 hours. You can stop after any step.',
];

export const MATERIALS = [
  'Paper: 1 sheet of drawing paper or printer paper (A4 or Letter).',
  'An **HB** pencil for light lines.',
  'A **2B** pencil for middle tones.',
  'A **4B** or **6B** pencil for the darkest darks.',
  'A kneaded eraser. An eraser pen is also good for small highlights.',
  'A clean tissue for soft blending.',
  'The photo on a second screen, or a print of it.',
];

/** Beginner mistakes, and what to do instead. */
export const MISTAKES: { mistake: string; fix: string }[] = [
  {
    mistake: 'You draw detailed outlines first, for example each strand of hair.',
    fix: 'Draw the big shapes first. Add details only at the end.',
  },
  {
    mistake: 'You draw eyes, nose and mouth as you think they look.',
    fix: 'Copy the shapes of light and dark that you see in the photo.',
  },
  {
    mistake: 'You add shading at random to make the face look round.',
    fix: 'Copy the shadow shapes of the photo. They show where the light comes from.',
  },
  {
    mistake: 'You press hard from the start.',
    fix: 'Draw light lines first. Light lines are easy to erase and correct.',
  },
];

export const TUTORIAL: TutorialStep[] = [
  {
    id: 'ready',
    title: 'Get ready',
    minutes: 5,
    goal: 'Get your materials and open the photo.',
    app: 'The app shows the photo in color.',
    setup: { render: { view: 'photo', color: true, squint: 0, outlines: false, simpleColors: false } },
    steps: [
      'Put your paper on a flat table. Use good light from one side.',
      'Put the screen or the printed photo next to your paper.',
      'Click **Open photo**. Choose a photo of a face.',
      'Use a photo with one clear light. One side of the face must be darker than the other side.',
      'To print the photo, open the **Save** tab. Click **Download print sheet (PDF)**.',
    ],
    check: ['I have paper, 3 pencils, an eraser and a tissue.', 'I can see the photo and my paper at the same time.'],
    tip: 'A photo with strong light and shadow is much easier to draw than a flat photo.',
  },
  {
    id: 'photo',
    title: 'Test and prepare the photo',
    minutes: 5,
    goal: 'Make sure that the photo has clear big shapes of light and dark.',
    app: 'The app shows the photo in 2 tones (Notan): black and white.',
    setup: { render: { view: 'values', notan: true, split: 50, simplify: 60, outlines: false, highlight: -1, squint: 0 } },
    steps: [
      'Click **Set up this step**.',
      'Look at the black shapes. Count the big ones.',
      'If you see 2 to 5 big, clear black shapes, the photo is good.',
      'If the image is almost all black or all white, move the **Split** slider in the **Values** tab.',
      'If the photo is flat, open the **Photo** tab and turn on **Auto levels**.',
      'To crop the photo to the head and shoulders, click the **crop** button in the toolbar.',
    ],
    check: ['The 2-tone image shows clear big shapes.', 'The face fills most of the image.'],
    mistake: 'A photo with many small light and dark spots is hard. Choose a simpler photo for your first portrait.',
  },
  {
    id: 'frame',
    title: 'Draw the frame',
    minutes: 3,
    goal: 'Draw a rectangle on your paper with the same shape as the image.',
    app: 'The Measure tool is on. The image shows in color.',
    setup: { render: { view: 'photo', color: true, notan: false, outlines: false }, measure: true },
    steps: [
      'Click **Set up this step**. The Measure tool turns on.',
      'Drag a line from the top edge of the image to the bottom edge.',
      'Read the label. For example, "133% of the width" means the height is 1.33 times the width.',
      'Choose a width for your drawing. For example, 15 cm.',
      'Multiply the width by the number. For example, 15 cm × 1.33 = 20 cm.',
      'Draw the rectangle with the **HB** pencil. Use light lines.',
      'Click **Done** in the measure bar.',
    ],
    check: ['My rectangle has the same shape as the image.', 'My lines are light.'],
    tip: 'Video lessons often draw the frame the same size as the printed photo. Then you can compare sizes directly.',
  },
  {
    id: 'silhouette',
    title: 'Block in the silhouette',
    minutes: 10,
    goal: 'Draw the outside shape of the head, hair and neck with straight lines.',
    app: 'Blue outlines show the big shapes on the real photo. A 3 × 3 grid shows on the image.',
    setup: {
      render: { view: 'photo', color: true, outlines: true, outlineColor: 'blue', levels: 2, notan: false, simplify: 80, squint: 20 },
      guides: { grid: true, rows: 3, cols: 3, square: false },
    },
    steps: [
      'Click **Set up this step**. Blue lines show the big shapes. A grid shows on the image.',
      'If you cannot see the lines clearly, change the **Outline color** in the **Photo** tab.',
      'Draw the same 3 × 3 grid very lightly on your paper.',
      'Find the outside edge of the head, the hair and the neck.',
      'Copy this edge with straight lines only. Use 8 to 15 lines.',
      'For each line, copy the angle and the length. Use the grid to place the ends of each line.',
      'Look at the background shapes between the head and the frame. Copy those shapes too.',
      'To check an angle, press **K** and drag a line on the image. Read the angle.',
    ],
    check: [
      'I used only straight lines.',
      'I did not draw eyes, a nose or a mouth.',
      'The silhouette touches the grid lines at the same places as in the image.',
    ],
    mistake: 'Do not draw curls or strands of hair now. They come at the end.',
    tip: 'The background shapes (negative space) are often easier to see than the head.',
  },
  {
    id: 'big-shapes',
    title: 'Map the big dark shapes',
    minutes: 15,
    goal: 'Draw the edges of the biggest dark shapes inside the silhouette.',
    app: 'The image shows 2 tones with red outlines around each shape.',
    setup: {
      render: { view: 'values', notan: true, split: 50, simplify: 60, outlines: true, outlineColor: 'red', highlight: -1, squint: 0 },
      guides: { grid: true, rows: 3, cols: 3 },
    },
    steps: [
      'Click **Set up this step**. The image shows black and white shapes.',
      'Find the biggest black shape on the face. It is usually the shadow side.',
      'Copy its edge with straight lines. Use the silhouette and the grid to place it.',
      'Copy the next biggest black shape. Then copy the next one.',
      'Stop when the shapes become small.',
      'Erase and correct a shape if it is not correct. This is normal.',
    ],
    check: [
      'My dark shapes have the same size and place as in the image.',
      'I drew shapes, not features.',
      'I corrected the shapes that were wrong.',
    ],
    mistake: 'Do not hurry this step. Everything after this step stands on these shapes.',
    tip: 'Erase and redraw many times here. Even good artists do this.',
  },
  {
    id: 'check-shapes',
    title: 'Check the shapes',
    minutes: 5,
    goal: 'Find and fix the biggest mistakes before you shade.',
    app: 'The image shows 2 tones, without outlines.',
    setup: { render: { view: 'values', notan: true, outlines: false, squint: 0 }, guides: { grid: false } },
    steps: [
      'Take a photo of your drawing. Hold the camera straight above the paper.',
      'Open the **Practice** tab. Click **Open my drawing**.',
      'Move the **Opacity** slider. Use **Size** and **Move** until the frames match.',
      'Select **Difference**. Bright areas show where the shapes do not match.',
      'Fix the biggest difference first. Then fix the next one.',
      'Click **Remove my drawing** when you finish.',
    ],
    check: ['The big shapes match the image.', 'I fixed the biggest differences.'],
    tip: 'Press **F** to flip the image. Hold your drawing up to a mirror. Mistakes are easier to see when the image is flipped.',
  },
  {
    id: 'fill',
    title: 'Fill the dark shapes',
    minutes: 10,
    goal: 'Fill all dark shapes with one flat, even tone.',
    app: 'The image shows 2 tones, without outlines.',
    setup: { render: { view: 'values', notan: true, outlines: false, highlight: -1 } },
    steps: [
      'Use the **2B** pencil.',
      'Fill each dark shape with lines in one direction (hatching).',
      'Press with the same force in all dark shapes.',
      'Leave the light shapes white. Do not shade them.',
      'Step back 2 meters, or squint. Compare your drawing with the image.',
    ],
    check: ['My drawing shows 2 clear tones: dark and white.', 'All dark shapes have the same tone.'],
    mistake: 'Do not shade the face to make it round. The shapes do this for you later.',
    tip: 'When you squint at your drawing now, it already looks like a face. That is the goal.',
  },
  {
    id: 'middle-tone',
    title: 'Add the middle tone',
    minutes: 15,
    goal: 'Add a third tone between the darkest dark and the white paper.',
    app: 'The image shows 3 tones. The middle tone shows in blue.',
    setup: { render: { view: 'values', notan: false, levels: 3, simplify: 30, outlines: false, highlight: 1, dimOthers: false, method: 'smart' } },
    steps: [
      'Click **Set up this step**. The middle tone shows in blue.',
      'Find the blue areas inside your dark shapes. Lighten them a little with the kneaded eraser.',
      'Find the blue areas in your white shapes. Shade them lightly with the **2B** pencil.',
      'Find the black areas. Make them darker with the **4B** pencil.',
      'Click the black tone in the **Value Selector**. Check that you darkened all black areas.',
      'Click the tone again to stop the blue highlight.',
    ],
    check: ['My drawing has 3 tones: dark, middle and white.', 'The middle tone is in the same places as in the image.'],
    tip: 'Carve into a dark shape with the eraser. This is often faster than to draw around a light shape.',
  },
  {
    id: 'small-shapes',
    title: 'Add smaller shapes',
    minutes: 15,
    goal: 'Use the big shapes as a map to place smaller shapes.',
    app: 'The image shows 5 tones with smaller shapes.',
    setup: { render: { view: 'values', notan: false, levels: 5, simplify: 15, outlines: false, highlight: -1 } },
    steps: [
      'Click **Set up this step**. The image shows 5 tones.',
      'Find the small shapes around the eyes, the nose and the mouth.',
      'Place each small shape with the big shapes around it.',
      'Copy the shape, not the feature. For example, copy "a dark triangle", not "a nostril".',
      'Click a tone in the **Value Selector** to see all areas of that tone.',
      'Press **I** for the eyedropper. Click a point to read its value.',
    ],
    check: ['The small shapes sit in the correct places in the big shapes.', 'I still think in shapes and tones.'],
    mistake: 'Do not draw an outline around the eyes or the lips. Copy their light and dark shapes.',
  },
  {
    id: 'squint',
    title: 'Squint and compare',
    minutes: 5,
    goal: 'Find the biggest differences between your drawing and the photo.',
    app: 'The image shows the photo in gray, with a blur like squinting.',
    setup: { render: { view: 'photo', color: false, squint: 40, outlines: false, simpleColors: false } },
    steps: [
      'Click **Set up this step**. The image is gray and blurred.',
      'Step back 2 meters from your drawing. Or squint your eyes.',
      'Compare your drawing with the blurred image.',
      'Find the 1 to 3 biggest differences. For example, an area that is too dark.',
      'Fix these big differences first.',
    ],
    check: ['From far away, my drawing looks like the blurred image.', 'I fixed the biggest differences.'],
    tip: 'Details only look correct when the big shapes and tones under them are correct.',
  },
  {
    id: 'details',
    title: 'Add details',
    minutes: 20,
    goal: 'Use the original photo to add details and smooth tones.',
    app: 'The image shows the original photo in gray, without blur.',
    setup: { render: { view: 'photo', color: false, squint: 0, outlines: false } },
    steps: [
      'Click **Set up this step**. The image shows the full photo in gray.',
      'Make the change between 2 tones smooth where the photo is smooth.',
      'Blend a soft area lightly with the tissue. Or use light hatching.',
      'Keep the edges sharp where the photo has sharp edges.',
      'Add the small shapes in the eyes, the nose and the mouth.',
      'Add the small, soft tones. For example, a light shadow on the neck.',
      'Zoom in on the image to see small details.',
    ],
    check: ['Soft areas are smooth.', 'Sharp edges are sharp.', 'The details sit on the big shapes.'],
    mistake: 'Do not make every edge sharp. Soft edges make the face look round and real.',
  },
  {
    id: 'highlights',
    title: 'Highlights and darkest darks',
    minutes: 5,
    goal: 'Add the brightest highlights and the darkest darks.',
    app: 'The image shows 5 tones. The lightest tone shows in blue.',
    setup: { render: { view: 'values', notan: false, levels: 5, simplify: 15, highlight: 4, dimOthers: true, outlines: false } },
    steps: [
      'Click **Set up this step**. The lightest areas show in blue.',
      'Rub the tissue gently over the light areas of your drawing. This makes them soft and even.',
      'Erase the brightest highlights with the eraser pen or the edge of the kneaded eraser.',
      'Make the darkest points darker with the **4B** or **6B** pencil.',
      'Stop when your drawing has the same lightest and darkest points as the image.',
    ],
    check: ['The highlights are in the same places as in the image.', 'Only a few small points are the darkest dark.'],
    mistake: 'Do not add too many highlights. A few small highlights look brighter than many.',
  },
  {
    id: 'finish',
    title: 'Finish and review',
    minutes: 5,
    goal: 'Compare your drawing one last time, and save your study.',
    app: 'The image shows the photo in color.',
    setup: { render: { view: 'photo', color: true, squint: 0, highlight: -1, dimOthers: false, outlines: false }, guides: { grid: false } },
    steps: [
      'Click **Set up this step**.',
      'Take a photo of your drawing. Compare it with **Open my drawing** in the **Practice** tab.',
      'Fix only the 1 or 2 most important differences. Then stop.',
      'Write the date on your drawing.',
      'Open the **Save** tab. Click **Save to Gallery**.',
      'Write down 1 thing that went well. Write down 1 thing to do better next time.',
    ],
    check: ['I saved my study.', 'I know 1 thing to do better next time.'],
    tip: 'Do many portraits with this method. Each one teaches your eye to see shapes and tones.',
  },
];

export const TOTAL_MINUTES = TUTORIAL.reduce((sum, s) => sum + s.minutes, 0);

/** Text with **bold** marks to safe HTML. */
export function boldHtml(text: string): string {
  const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return escaped.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
}
