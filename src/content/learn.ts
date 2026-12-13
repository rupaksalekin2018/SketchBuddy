/**
 * Lessons for the Learn window.
 * Writing rules: short sentences, one instruction per sentence, active voice.
 */
export interface Lesson {
  id: string;
  title: string;
  /** One sentence. Shows at the top in bold. */
  summary: string;
  /** Simple HTML. */
  body: string;
  /** Minutes to read or do. */
  minutes: number;
}

export const LESSONS: Lesson[] = [
  {
    id: 'start',
    title: 'Quick start',
    summary: 'Open a photo, look at its values, then draw.',
    minutes: 2,
    body: `
<ol class="steps">
  <li>Click <b>Open photo</b>. Or drag a photo onto the page.</li>
  <li>Click the <b>Values</b> tab. The photo changes to 3 tones.</li>
  <li>Click <b>+</b> to add a tone. Click <b>−</b> to remove a tone.</li>
  <li>Click a tone in the scale. The app shows where that tone is.</li>
  <li>Click the <b>Sketch</b> tab. Choose <b>Line art</b> to see the outlines.</li>
  <li>Draw on paper. Use the guides to check your shapes.</li>
</ol>
<p class="tip">Tip: Start with 2 or 3 tones. Add more tones only when the big shapes are correct.</p>`,
  },
  {
    id: 'value',
    title: 'What is value?',
    summary: 'Value is how light or dark a color is.',
    minutes: 2,
    body: `
<p>Every color has a value. Yellow is usually light. Dark blue is usually dark.</p>
<p>Value is more important than color. If the values are correct, the drawing looks real.</p>
<p>In Sketsi-kaveri, values are percents:</p>
<ul>
  <li><b>0%</b> is black.</li>
  <li><b>50%</b> is middle gray.</li>
  <li><b>100%</b> is white.</li>
</ul>
<p>The app uses <b>perceived lightness</b> (CIELAB L*). This matches how your eyes see light.</p>
<h4>Try it</h4>
<ol class="steps">
  <li>Click the <b>eyedropper</b> button in the image toolbar.</li>
  <li>Click a part of the photo.</li>
  <li>Read the value percent.</li>
</ol>`,
  },
  {
    id: 'scale',
    title: 'The value scale',
    summary: 'A value scale is a row of tones from black to white.',
    minutes: 3,
    body: `
<p>Artists often use a scale with 3, 5 or 9 tones.</p>
<ul>
  <li><b>3 tones:</b> shadow, middle, light. Use this first.</li>
  <li><b>5 tones:</b> adds dark middle and light middle.</li>
  <li><b>9 tones:</b> for finished, detailed work.</li>
</ul>
<h4>Make your own scale</h4>
<ol class="steps">
  <li>Draw a row of 5 boxes on paper.</li>
  <li>Leave the right box white.</li>
  <li>Fill the left box as dark as you can.</li>
  <li>Fill the middle box with middle gray.</li>
  <li>Fill the other 2 boxes with the tones between.</li>
  <li>Take a photo of your scale. Open it in Sketsi-kaveri. Check the values with the eyedropper.</li>
</ol>`,
  },
  {
    id: 'notan',
    title: 'Notan (light and dark)',
    summary: 'Notan shows a picture with only 2 tones: light and dark.',
    minutes: 3,
    body: `
<p>Notan is a Japanese word. It means "light and dark".</p>
<p>A good picture has a clear and interesting Notan. The big dark shapes and the big light shapes make the design.</p>
<h4>Try it</h4>
<ol class="steps">
  <li>Open the <b>Values</b> tab.</li>
  <li>Turn on <b>Notan</b>.</li>
  <li>Move the <b>Split</b> slider. Find the split that shows the main shapes best.</li>
  <li>Draw the Notan in a small box (about 5 × 7 cm). Use a marker. Fill the dark shapes.</li>
</ol>
<p class="tip">Tip: A small study takes 5 minutes. Do one before each big drawing.</p>`,
  },
  {
    id: 'squint',
    title: 'Squint to see big shapes',
    summary: 'When you squint, small details go away and big shapes stay.',
    minutes: 2,
    body: `
<p>Artists squint (close their eyes a little) to see the main values.</p>
<p>The <b>Squint</b> slider does this for you. It blurs the photo.</p>
<ol class="steps">
  <li>Open the <b>Photo</b> tab.</li>
  <li>Move the <b>Squint</b> slider to the right.</li>
  <li>Look for the 3 to 5 biggest shapes.</li>
  <li>Draw those shapes first.</li>
</ol>`,
  },
  {
    id: 'order',
    title: 'Drawing order',
    summary: 'Draw from big to small: shapes, outline, values, details.',
    minutes: 3,
    body: `
<p>Beginners often start with details, such as eyes. Then the big proportions are wrong.</p>
<p>Use this order:</p>
<ol class="steps">
  <li><b>Big shapes.</b> Use light lines. Find the size and the angle of the main masses.</li>
  <li><b>Outline.</b> Make the contours more exact.</li>
  <li><b>Values.</b> Fill the shadows with one flat tone.</li>
  <li><b>More values.</b> Add the middle tones and the darkest darks.</li>
  <li><b>Details.</b> Add small details and sharp edges last.</li>
</ol>
<p>The <b>Practice</b> tab has a <b>Portrait tutorial</b>. It takes you through 13 steps. Each step sets up the correct view.</p>`,
  },
  {
    id: 'grid',
    title: 'Use a grid',
    summary: 'A grid helps you put shapes in the correct place.',
    minutes: 3,
    body: `
<ol class="steps">
  <li>Open the <b>Guides</b> tab.</li>
  <li>Turn on <b>Grid</b>. Set 3 or 4 rows.</li>
  <li>Draw the same grid lightly on your paper. Use the same proportions.</li>
  <li>Copy the shapes one cell at a time.</li>
  <li>Erase the grid when the drawing is correct.</li>
</ol>
<p><b>Diagonals</b> help you check angles. <b>Thirds</b> help you plan the composition.</p>
<p class="tip">Tip: Use fewer grid lines as you get better. Then your eyes learn to measure.</p>`,
  },
  {
    id: 'measure',
    title: 'Measure angles and sizes',
    summary: 'Compare one length to another length. Then your proportions are correct.',
    minutes: 4,
    body: `
<p>Artists measure with a pencil at arm length. The <b>Measure</b> tool does the same on the screen.</p>
<ol class="steps">
  <li>Click the <b>ruler</b> button in the image toolbar. Or press <kbd>K</kbd>.</li>
  <li>Drag a line over a part that you know. For example, drag from the top of the head to the chin.</li>
  <li>Click <b>Use as unit</b>. This length is now 1 unit.</li>
  <li>Drag a line over another part. For example, drag over the full body.</li>
  <li>Read the number. For example, "7.5 units" means that the body is 7.5 heads tall.</li>
  <li>Measure the same parts on your drawing. Make the numbers the same.</li>
</ol>
<p>The tool also shows the <b>angle</b> of each line. 0° is horizontal. 90° is vertical.</p>
<p class="tip">Tip: Measure the angle of a shoulder or an arm. Then copy that angle on your paper.</p>`,
  },
  {
    id: 'gesture',
    title: 'Gesture practice with a photo set',
    summary: 'Draw many fast drawings from many photos. This trains your eye and your hand.',
    minutes: 3,
    body: `
<ol class="steps">
  <li>Click <b>Open photo</b>. Choose 5 to 20 photos of people or animals.</li>
  <li>Open the <b>Practice</b> tab.</li>
  <li>Choose a short time, for example <b>1 min</b>.</li>
  <li>Turn on <b>Next photo when the time ends</b>.</li>
  <li>Click <b>Start</b>. Draw the big movement of each pose.</li>
  <li>When the time ends, the next photo opens. Start a new drawing.</li>
</ol>
<p class="tip">Tip: Do not draw details in gesture practice. Draw only the main lines of movement.</p>`,
  },
  {
    id: 'colors',
    title: 'Simple colors for painters',
    summary: 'Simple colors show the main color shapes of a photo.',
    minutes: 2,
    body: `
<ol class="steps">
  <li>Open the <b>Photo</b> tab.</li>
  <li>Turn on <b>Simple colors</b>.</li>
  <li>Set the <b>Number of colors</b>. Start with 4 to 6.</li>
  <li>Read the list. Each color shows its value and its area.</li>
  <li>Mix these colors first. Then paint the big color shapes.</li>
</ol>
<p class="tip">Tip: Turn off <b>Show color</b>. Now you see the value of each color shape.</p>`,
  },
  {
    id: 'temperature',
    title: 'Warm and cool colors',
    summary: 'Warm colors are near orange. Cool colors are near blue. Painters use them to show light and shadow.',
    minutes: 3,
    body: `
<p>Every color has a temperature. Reds, oranges and yellows are warm. Blues and blue-greens are cool. Grays are neutral.</p>
<p>Temperature is relative. A gray next to an orange looks cool. The same gray next to a blue looks warm.</p>
<h4>Try it</h4>
<ol class="steps">
  <li>Open the <b>Color</b> tab.</li>
  <li>Select <b>Warm and cool</b>.</li>
  <li>Look at the lights and the shadows. Are the shadows cooler than the lights?</li>
  <li>Move the <b>Balance</b> slider to see more warm areas or more cool areas.</li>
</ol>
<p class="tip">Tip: Warm light usually makes cool shadows. Cool light usually makes warm shadows. This rule makes a painting look real.</p>`,
  },
  {
    id: 'mixing',
    title: 'Mix paint colors',
    summary: 'Sketsi-kaveri tells you which of your paints to mix for a color, and how much of each paint.',
    minutes: 5,
    body: `
<ol class="steps">
  <li>Open the <b>Color</b> tab. Turn on the eyedropper. Click a color in the photo.</li>
  <li>Click <b>Mix this color</b>.</li>
  <li>The first time, open <b>My paints</b>. Tick the paints that you have.</li>
  <li>Open <b>Match</b>. Read the recipe, for example "8 parts Titanium White, 1 part Yellow Ochre".</li>
  <li>Open <b>Mixing steps</b>. Mix the paints in that order.</li>
  <li>Take a photo of your mix. Use <b>Check my mix</b>. Add what the app tells you.</li>
</ol>
<h4>Mixing rules</h4>
<ul>
  <li>Add dark paint to light paint in very small amounts. Dark paints are strong.</li>
  <li>Fewer paints give cleaner colors. Try <b>Fewer paints</b> first.</li>
  <li>Mix the value first. Then change the hue and the temperature.</li>
</ul>
<p class="tip">Tip: The recipes are estimates. Real paints differ by brand. Use the recipe as a start, and then trust your eyes.</p>`,
  },
  {
    id: 'lines',
    title: 'Lines and edges',
    summary: 'A line shows where one shape ends and the next shape starts.',
    minutes: 2,
    body: `
<p>Real objects do not have lines around them. We see edges between values.</p>
<ul>
  <li><b>Hard edge:</b> a sharp change in value. Draw a clear line.</li>
  <li><b>Soft edge:</b> a slow change in value. Blend the tones.</li>
  <li><b>Lost edge:</b> two areas have the same value. Do not draw a line.</li>
</ul>
<p>The <b>Line art</b> mode shows the hard edges. The <b>AI line art</b> mode draws lines like an artist.</p>`,
  },
  {
    id: 'check',
    title: 'Check your drawing',
    summary: 'Put a photo of your drawing over the reference to find mistakes.',
    minutes: 3,
    body: `
<ol class="steps">
  <li>Take a photo of your drawing. Hold the camera straight above the paper.</li>
  <li>Open the <b>Practice</b> tab.</li>
  <li>Click <b>Open my drawing</b>.</li>
  <li>Change the <b>Opacity</b>. Move and scale the drawing until it fits.</li>
  <li>Choose <b>Difference</b>. Bright areas show the mistakes.</li>
  <li>Use <b>Flip</b> too. A flipped image shows errors that you did not see before.</li>
</ol>`,
  },
  {
    id: 'exercises',
    title: 'Beginner exercises',
    summary: 'Five short exercises. Each one takes 5 to 15 minutes.',
    minutes: 5,
    body: `
<ol class="steps">
  <li><b>Value scale.</b> Draw a 5-tone scale. Check it with the eyedropper. (10 min)</li>
  <li><b>Notan thumbnails.</b> Draw 4 small Notan studies of one photo. Try different splits. (10 min)</li>
  <li><b>3-value study.</b> Use the <b>Values</b> tab with 3 tones. Copy the shapes with a pencil. (15 min)</li>
  <li><b>Gesture drawing.</b> Open the <b>Timer</b>. Choose 1 minute. Draw the big movement of a figure. Do 5 drawings. (5 min)</li>
  <li><b>Contour drawing.</b> Use <b>Line art</b> mode. Copy the main lines. Do not shade. (10 min)</li>
</ol>`,
  },
  {
    id: 'glossary',
    title: 'Glossary',
    summary: 'Short meanings of art words in this app.',
    minutes: 3,
    body: `
<dl class="glossary">
  <dt>Value</dt><dd>How light or dark a color is.</dd>
  <dt>Tone</dt><dd>One step of value, for example "middle gray".</dd>
  <dt>Value scale</dt><dd>A row of tones from black to white.</dd>
  <dt>Notan</dt><dd>A design with only light and dark shapes.</dd>
  <dt>Squint</dt><dd>To look with half-closed eyes, so details go away.</dd>
  <dt>Mass</dt><dd>A big shape of one value.</dd>
  <dt>Contour</dt><dd>The outer edge of a shape.</dd>
  <dt>Edge</dt><dd>The place where two values meet. Edges can be hard or soft.</dd>
  <dt>Highlight</dt><dd>The lightest spot, where light hits directly.</dd>
  <dt>Core shadow</dt><dd>The darkest part of the shadow on a form.</dd>
  <dt>Cast shadow</dt><dd>The shadow that an object makes on another surface.</dd>
  <dt>Reflected light</dt><dd>Weak light that bounces into a shadow.</dd>
  <dt>Gesture</dt><dd>A fast drawing that shows movement.</dd>
  <dt>Proportion</dt><dd>The size of one part compared to another part.</dd>
  <dt>Histogram</dt><dd>A chart that shows how much of each value a picture has.</dd>
  <dt>Unit</dt><dd>A length that you use to measure other lengths. For example, the height of the head.</dd>
  <dt>Exposure</dt><dd>How light or dark the whole photo is.</dd>
  <dt>Contrast</dt><dd>The difference between the light parts and the dark parts.</dd>
  <dt>Temperature</dt><dd>How warm (near orange) or cool (near blue) a color is.</dd>
  <dt>Saturation</dt><dd>How strong a color is. A color with no saturation is gray.</dd>
  <dt>ΔE (delta E)</dt><dd>A number for the difference between 2 colors. Less than 2 is very close.</dd>
  <dt>Palette</dt><dd>The paints that you have and use.</dd>
</dl>`,
  },
];
