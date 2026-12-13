/**
 * The 12-month learning path for sketching and watercolor.
 *
 * The order of the stages follows the "12-Month Roadmap for Sketching & Watercolor"
 * by Mallery Jane (malleryjane.com). All text here is new text in simple English,
 * written for Sketsi-kaveri. It does not copy the original text or images.
 *
 * Writing rules (docs/WRITING-RULES.md): one instruction per sentence,
 * 20 words or fewer per instruction, active voice. Text between ** and ** shows in bold.
 */
import type { TutorialSetup } from './tutorial';

export interface PathSetup extends TutorialSetup {
  /** Open the sample image (a ball and a box). */
  sample?: boolean;
  /** Set the timer to this number of seconds. */
  timer?: number;
  /** Open the Paint mixing window on the Mixer tab. */
  mixer?: boolean;
}

export interface PathPractice {
  id: string;
  title: string;
  minutes: number;
  /** Numbered instructions. */
  steps: string[];
  /** "Set up Sketsi-kaveri" applies this. */
  setup?: PathSetup;
  /** One sentence: what the set-up shows. */
  app?: string;
}

export interface PathStage {
  id: string;
  months: string;
  title: string;
  /** One sentence. */
  goal: string;
  /** Short paragraphs: why this stage matters. */
  why: string[];
  focus: string[];
  ignore: string[];
  practices: PathPractice[];
  /** You are ready for the next stage when you can tick all of these. */
  ready: string[];
  tip?: string;
}

export const PATH_TITLE = '12-month learning path';

export const PATH_SUMMARY = [
  'This path is a plan for 1 year of drawing and watercolor practice.',
  'It has 6 stages. Each stage takes about 2 months.',
  'Each stage tells you what to practice, and what to ignore for now.',
  'Sketsi-kaveri sets up the correct view for each practice.',
  'Go at your own speed. It is fine if a stage takes longer.',
];

export const PATH_CREDIT =
  'The order of the stages follows the "12-Month Roadmap for Sketching & Watercolor" by Mallery Jane. Her courses are at malleryjane.com. The text in Sketsi-kaveri is new, simplified text.';

export const PATH: PathStage[] = [
  {
    id: 'see',
    months: 'Months 1 and 2',
    title: 'Learn to see and draw basic forms',
    goal: 'Train your eye. You do not make finished art in this stage.',
    why: [
      'Your first drawings will look strange. This is normal.',
      'Your eyes learn faster than your hands. Practice closes the gap between them.',
    ],
    focus: ['Look closely at real objects.', 'Simple shapes.', 'Proportion: the size of one part compared to another part.', 'Basic sketching: light lines, straight lines and ellipses.'],
    ignore: ['Your style.', 'Color.', 'Pretty results. Your drawings teach you to see. They do not have to look good yet.'],
    practices: [
      {
        id: 'forms',
        title: 'Draw the 5 basic forms',
        minutes: 30,
        steps: [
          'Draw a sphere, a cube, a cylinder, a cone and a pyramid.',
          'Draw each form from 3 or 4 different angles.',
          'Fill a full page. Then fill another page on another day.',
          'Use light lines first. Make the correct lines darker at the end.',
          'If you want, add light and shadow. This is not necessary yet.',
        ],
        setup: { sample: true, render: { view: 'values', levels: 3, notan: false, outlines: true, outlineColor: 'red', highlight: -1 } },
        app: 'The sample image (a ball and a box) shows in 3 tones with outlines.',
      },
      {
        id: 'proportion',
        title: 'Measure proportions',
        minutes: 20,
        steps: [
          'Put a cup or a box on a table. Take a photo of it.',
          'Open the photo in Sketsi-kaveri.',
          'Click **Set up Sketsi-kaveri**. The Measure tool turns on.',
          'Drag a line over the width of the object. Click **Use as unit**.',
          'Drag a line over the height. Read how many units tall the object is.',
          'Draw the object. Measure your drawing with your pencil. Make the numbers the same.',
        ],
        setup: { render: { view: 'photo', color: true, outlines: false }, guides: { grid: true, rows: 3, cols: 3, cellMode: 'free' }, measure: true },
        app: 'The photo shows with a 3 × 3 grid. The Measure tool is on.',
      },
      {
        id: 'daily-forms',
        title: 'Short daily practice',
        minutes: 10,
        steps: ['Click **Set up Sketsi-kaveri**. The timer is set to 2 minutes.', 'Click **Start** in the **Practice** tab.', 'Draw 1 form before the time ends.', 'Do 5 forms each day.'],
        setup: { timer: 120 },
        app: 'The timer in the Practice tab is set to 2 minutes.',
      },
    ],
    ready: ['I can draw the 5 forms from memory.', 'My ellipses look round, not pointed.', 'I measure before I draw.'],
    tip: 'Draw what you see, not what you know. A plate seen from the side is an ellipse, not a circle.',
  },
  {
    id: 'value',
    months: 'Months 3 and 4',
    title: 'Value and first watercolor',
    goal: 'Learn light and dark. Learn to control water and paint.',
    why: ['Value makes a painting work. Watercolor becomes easier when you understand value.', 'Many people feel stuck here, because value is hard. Keep going. It takes time.'],
    focus: [
      'Light and dark.',
      'Form: highlight, middle tone, core shadow, reflected light and cast shadow.',
      'Water control: how much water and how much paint.',
      'Simple watercolor washes.',
    ],
    ignore: ['Many colors.', 'Advanced methods, for example glazing and underpainting.', 'Using color to fix a weak painting.'],
    practices: [
      {
        id: 'light-on-form',
        title: 'The 5 parts of light on a form',
        minutes: 30,
        steps: [
          'Click **Set up Sketsi-kaveri**. The sample ball shows in 5 tones.',
          'Find the highlight, the middle tone, the core shadow, the reflected light and the cast shadow.',
          'Click each tone in the **Value Selector** to see where it is.',
          'Draw a sphere. Add the 5 parts of light.',
          'Add the 5 parts of light to your other forms too.',
        ],
        setup: { sample: true, render: { view: 'values', levels: 5, notan: false, outlines: false, highlight: -1, colorize: 'off' } },
        app: 'The sample image shows in 5 tones.',
      },
      {
        id: 'value-scales',
        title: 'Value scales',
        minutes: 30,
        steps: [
          'Draw a row of 5 boxes. Fill them from white to black with the pencil.',
          'Paint the same scale with 1 watercolor. Use water to make the light steps.',
          'Then make a 9-step scale. This is harder.',
          'Take a photo of your scales. Open the photo in Sketsi-kaveri.',
          'Click **Set up Sketsi-kaveri**. Click each box with the eyedropper. The steps must be even.',
        ],
        setup: { render: { view: 'values', levels: 9, notan: false, colorize: 'false', highlight: -1 } },
        app: 'The image shows in 9 tones with false colors, so close tones are easy to tell apart.',
      },
      {
        id: 'water-control',
        title: 'Water control',
        minutes: 20,
        steps: [
          'Paint a row of 8 small squares with 1 color.',
          'Start with a lot of water and a little paint.',
          'In each square, use less water and more paint.',
          'Feel the difference on your brush and on the paper.',
          'Do the same row with each color of your palette.',
        ],
      },
      {
        id: 'washes',
        title: 'Simple washes',
        minutes: 20,
        steps: [
          'Paint a flat wash: 1 even color over a full rectangle.',
          'Paint a graded wash: from dark at the top to light at the bottom.',
          'Let each wash dry. Look at it again when it is dry. Watercolor dries lighter.',
        ],
      },
    ],
    ready: ['I can paint a 5-step value scale with even steps.', 'I can show the 5 parts of light on a sphere.', 'I can paint a flat wash with no hard lines.'],
  },
  {
    id: 'color',
    months: 'Months 5 and 6',
    title: 'Color and more watercolor',
    goal: 'Learn how colors work together. Paint with only a few colors.',
    why: ['Color becomes enjoyable now, because your value practice supports it.'],
    focus: [
      'Color relationships: analogous colors (neighbors on the color wheel) and complementary colors (opposites).',
      'A limited palette of 3 or 4 colors.',
      'Harmony is more important than exact colors.',
      'Glazing: thin layers of paint on dry paint.',
      'Underpainting: a first layer that sets the values or the temperature.',
    ],
    ignore: ['Finding your style. This takes years.', 'Comparing yourself with other artists.', 'Too many choices. Simplify.', 'A large palette.'],
    practices: [
      {
        id: 'complement-strips',
        title: 'Complementary color strips',
        minutes: 30,
        steps: [
          'Paint 3 strips: orange to blue, red to green, and yellow to purple.',
          'Start with 1 color on the left. Change slowly to its complement on the right.',
          'Look at the middle of each strip. The 2 colors make a neutral there.',
          'Compare the 3 neutrals. Is each one warm, cool or almost gray?',
          'To test mixes on the screen, click **Set up Sketsi-kaveri**. The paint mixer opens.',
        ],
        setup: { mixer: true },
        app: 'The Paint mixing window opens on the Mixer tab.',
      },
      {
        id: 'analogous-complementary',
        title: 'Analogous and complementary',
        minutes: 40,
        steps: [
          'Choose 1 simple object, for example a fruit.',
          'Paint it with analogous colors, for example red, red-orange and orange.',
          'Paint it again with complementary colors, for example orange and blue.',
          'Compare the 2 paintings. Which one is calm? Which one has more energy?',
        ],
      },
      {
        id: 'limited-palette',
        title: 'Find a limited palette',
        minutes: 20,
        steps: [
          'Open a photo that you want to paint.',
          'Click **Set up Sketsi-kaveri**. The photo shows with only 5 colors.',
          'Read the list of colors. Each color shows its value and its area.',
          'Choose 3 or 4 paints that can mix these colors.',
          'Select a color and click **Mix this color** to get a recipe.',
        ],
        setup: { render: { view: 'color', colorMode: 'simplify', simplifyMethod: 'clusters', colorCount: 5, colorSimplify: 40, colorEdges: 'off' } },
        app: 'The Color view shows the photo with 5 simple colors.',
      },
      {
        id: 'warm-cool',
        title: 'Warm light and cool shadow',
        minutes: 15,
        steps: [
          'Open a photo with sun and shadow.',
          'Click **Set up Sketsi-kaveri**. The warm and cool map shows.',
          'Check if the shadows are cooler than the lights.',
          'Paint a small study. Make the lights warm and the shadows cool.',
        ],
        setup: { render: { view: 'color', colorMode: 'temperature', tempBalance: 0 } },
        app: 'The Color view shows the warm and cool map.',
      },
      {
        id: 'glazing',
        title: 'Glazing and underpainting',
        minutes: 30,
        steps: [
          'Paint a light wash. Let it dry fully.',
          'Paint a second thin layer over part of it. Let it dry.',
          'Paint a third layer. See how the colors mix in layers.',
          'Next, paint a simple object with a first layer of shadow shapes only.',
          'When it is dry, paint the colors over it.',
        ],
      },
    ],
    ready: ['I can mix a neutral from 2 complements.', 'I can paint a study with only 3 or 4 colors.', 'I let a layer dry before I paint the next layer.'],
    tip: 'Sketsi-kaveri mixes like opaque paint. In watercolor, add water to make a color lighter. Do not add white.',
  },
  {
    id: 'composition',
    months: 'Months 7 and 8',
    title: 'Composition',
    goal: 'Decide what to paint, and what to leave out.',
    why: ['Composition makes your work look confident. It is not about filling the page. It is about choices.'],
    focus: [
      'Simplify the scene.',
      'Choose your subject.',
      'Crop the scene.',
      'Plan where the eye goes first.',
      'The rule of thirds.',
      'Framing, and the shapes of the empty areas (negative space).',
    ],
    ignore: ['Too much detail.', 'Painting everything that you see.'],
    practices: [
      {
        id: 'thumbnails',
        title: 'Thumbnail sketches',
        minutes: 40,
        steps: [
          'Choose 2 different scenes or photos.',
          'Click **Set up Sketsi-kaveri**. The image shows in 2 tones with thirds lines. The timer is set to 6 minutes.',
          'For each scene, draw 2 or 3 small thumbnails. Make each one about 5 × 7 cm.',
          'Use only a pencil. Draw only the big shapes of light and dark. Do not draw outlines or details.',
          'Try a different crop or a different value pattern in each thumbnail.',
          'Stop each thumbnail when the timer ends.',
        ],
        setup: {
          render: { view: 'values', notan: true, split: 50, simplify: 60, outlines: false, highlight: -1 },
          guides: { grid: false, thirds: true },
          timer: 360,
        },
        app: 'The image shows in 2 tones (Notan) with thirds lines. The timer is set to 6 minutes.',
      },
      {
        id: 'crop',
        title: 'Crop to find the picture',
        minutes: 15,
        steps: [
          'Open a busy photo.',
          'Click the **crop** button. Select the shape of your paper.',
          'Try 3 different crops. After each crop, look at the Notan.',
          'Keep the crop with the clearest big shapes.',
          'To go back to the full photo, click **Reset photo** in the **Photo** tab.',
        ],
        setup: { render: { view: 'values', notan: true, split: 50, simplify: 60 }, guides: { thirds: true } },
        app: 'The image shows in 2 tones with thirds lines.',
      },
      {
        id: 'check-thumbnails',
        title: 'Check your thumbnails',
        minutes: 10,
        steps: [
          'Hold your thumbnails at arm length.',
          'Ask: Which one is easy to read? Where does my eye go first?',
          'If you cannot answer, simplify the values or try another crop.',
          'Choose the best thumbnail of each scene. Use it as the plan for a full painting.',
        ],
      },
    ],
    ready: ['I draw thumbnails before each painting.', 'I can say where the eye goes first, and why.', 'I leave out details that do not help the picture.'],
  },
  {
    id: 'study',
    months: 'Months 9 and 10',
    title: 'Value keys and master studies',
    goal: 'Study good paintings to learn why they work.',
    why: ['This stage makes your understanding deeper, not faster.', 'You do not only practice now. You study.'],
    focus: ['Study other artists with a clear question.', 'Copy their values, not their style.', 'Ask why a painting works.'],
    ignore: ['Copying without understanding.', 'Comparing your progress with others.'],
    practices: [
      {
        id: 'value-keys',
        title: 'Value keys',
        minutes: 45,
        steps: [
          'Choose 1 simple subject.',
          'Paint it in a high key: mostly light values.',
          'Paint it again in a middle key: mostly middle values.',
          'Paint it again in a low key: mostly dark values.',
          'Open a photo of each painting. Click **Set up Sketsi-kaveri**. Read the value key under the histogram.',
        ],
        setup: { render: { view: 'values', notan: false, levels: 5, simplify: 30, highlight: -1, colorize: 'off' } },
        app: 'The image shows in 5 tones. The note under the histogram shows the value key.',
      },
      {
        id: 'master-study',
        title: 'Master study',
        minutes: 90,
        steps: [
          'Choose a painting by an artist that you admire. Museums share many old paintings for free.',
          'Open a photo of the painting in Sketsi-kaveri.',
          'Open the **Master study worksheet** in this window. Answer the "Before you paint" questions.',
          'Click **Set up Sketsi-kaveri**. Draw a small value thumbnail from the 3 tones.',
          'Paint the study. Copy the values, the shapes and the edges.',
          'Answer the "After you paint" questions in the worksheet.',
        ],
        setup: { render: { view: 'values', notan: false, levels: 3, simplify: 50, highlight: -1 } },
        app: 'The image shows in 3 tones, for the value thumbnail.',
      },
    ],
    ready: ['I can see the value key of a painting.', 'I fill in the worksheet before and after each master study.', 'I can name 1 thing that makes a painting work.'],
    tip: 'Choose 1 focus for each master study: values, color harmony, edges or composition.',
  },
  {
    id: 'return',
    months: 'Months 11 and 12',
    title: 'Sketching, value and composition again',
    goal: 'Go back to the basics with more skill and more confidence.',
    why: ['The basics are not behind you. You come back to them, and each time you see more.'],
    focus: ['Sketch often to make your ideas clear.', 'Make your value patterns stronger.', 'Choose your composition on purpose.', 'Simplify. Do not add.'],
    ignore: ['The idea that the basics are finished.', 'Making a strong idea complicated.'],
    practices: [
      {
        id: 'daily-sketch',
        title: 'Daily sketch habit',
        minutes: 15,
        steps: [
          'Sketch for 10 to 15 minutes each day.',
          'Open 5 to 10 photos at the same time to make a photo set.',
          'Click **Set up Sketsi-kaveri**. The timer is set to 2 minutes.',
          'Turn on **Next photo when the time ends** in the **Practice** tab. Click **Start**.',
        ],
        setup: { timer: 120 },
        app: 'The timer in the Practice tab is set to 2 minutes.',
      },
      {
        id: 'plan-painting',
        title: 'Plan each painting',
        minutes: 30,
        steps: [
          'Open the photo for your next painting.',
          'Click **Set up Sketsi-kaveri**. Check the Notan. Crop if necessary.',
          'Draw 2 thumbnails. Choose the best one.',
          'Change to 3 tones. Plan your light, middle and dark shapes.',
          'Then paint. Keep the plan simple.',
        ],
        setup: { render: { view: 'values', notan: true, split: 50, simplify: 60, highlight: -1 }, guides: { thirds: true } },
        app: 'The image shows in 2 tones (Notan) with thirds lines.',
      },
      {
        id: 'review',
        title: 'Review your year',
        minutes: 30,
        steps: [
          'Put your first drawing next to your newest drawing.',
          'Write down 3 things that are better now.',
          'Write down 1 skill for the next year.',
          'Save your best studies in the **Gallery**.',
          'Start the path again. You will see more each time.',
        ],
      },
    ],
    ready: ['I sketch most days.', 'I plan each painting with thumbnails and values.', 'I can see how my work changed this year.'],
  },
];

/** The last page: how improvement happens. */
export const PATH_CLOSING = {
  title: 'How you improve',
  formula: 'Practice with a purpose × Practice often × Time = Real progress',
  text: [
    'This path is not about finished pictures. It teaches you to practice in a way that adds up.',
    'You will come back to the same 3 skills again and again: sketching, value and composition.',
    'Each time, you see them more clearly. This is how strong paintings are made.',
  ],
};

// ---------- Master study worksheet ----------

export const WORKSHEET_FOCUS = ['Value structure', 'Color harmony', 'Edges', 'Composition'];

export const WORKSHEET_BEFORE = [
  'What is the value key: high, middle or low?',
  'Where does your eye go first? Why?',
  'Which colors does the artist use? Is the palette limited?',
  'Where are the hard edges? Where are the soft or lost edges?',
  'What did the artist leave out or simplify?',
];

export const WORKSHEET_AFTER = [
  'What did you notice while you painted? You did not see it before.',
  'Does your value thumbnail match your painting? If not, where is the difference?',
  'What do you want to do differently next time?',
  'Write the 1 thing that you take into your next painting.',
];

export interface Worksheet {
  id: number;
  created: number;
  artist: string;
  painting: string;
  focus: string[];
  before: string[];
  after: string[];
}

/** A worksheet as plain text (Markdown), for download. */
export function worksheetText(w: Worksheet): string {
  const lines = [`# Master study: ${w.painting || 'Untitled'}`, '', `- Artist: ${w.artist}`, `- Painting: ${w.painting}`, `- Focus: ${w.focus.join(', ') || 'None'}`, `- Date: ${new Date(w.created).toLocaleDateString()}`, '', '## Before you paint', ''];
  WORKSHEET_BEFORE.forEach((q, i) => lines.push(`**${q}**`, '', w.before[i] || '', ''));
  lines.push('## After you paint', '');
  WORKSHEET_AFTER.forEach((q, i) => lines.push(`**${q}**`, '', w.after[i] || '', ''));
  lines.push('Made with Sketsi-kaveri.');
  return lines.join('\n');
}

export const PATH_TOTAL_PRACTICES = PATH.reduce((n, s) => n + s.practices.length, 0);
