/**
 * Browser test (smoke test).
 *
 * How to use:
 * 1. Run "npm run build".
 * 2. Run "npm run preview" in a second terminal.
 * 3. Run "npm run smoke".
 *
 * Options (environment variables):
 * - SMOKE_URL: the address to test. The default is http://localhost:4173/.
 * - SMOKE_SHOTS: a folder for screenshots.
 * - SMOKE_PHOTO: one photo, or many photos with commas between them.
 * - SMOKE_AI=1: also test the AI mode. This downloads the AI model.
 *
 * The test stops with an error if a check fails or if the page shows an error.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const url = process.env.SMOKE_URL ?? 'http://localhost:4173/';
const shots = process.env.SMOKE_SHOTS;
const photos = (process.env.SMOKE_PHOTO ?? '').split(',').filter(Boolean);
// Playwright can be installed globally or in the project.
const { chromium } = createRequire(import.meta.url)('playwright');
if (shots) mkdirSync(shots, { recursive: true });

const browser = await chromium.launch();
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`);
});

const shot = async (name) => {
  if (shots) await page.screenshot({ path: join(shots, `${name}.png`) });
};
const waitIdle = async () => {
  await page.waitForTimeout(150);
  // "Working…" shows only after 200 ms, so also wait for data-state: it is "working" from the request to the result.
  await page.waitForFunction(() => {
    const b = document.querySelector('#busy');
    return b?.hasAttribute('hidden') && b.getAttribute('data-state') !== 'working';
  }, null, { timeout: 30000 });
  await page.waitForTimeout(100);
};
const check = (ok, message) => {
  if (!ok) throw new Error(message);
};
const step = (name) => console.log(`✓ ${name}`);
const toneCount = () => page.locator('.tone').count();

// 1. Start
await page.goto(url);
await page.waitForSelector('#dlg-welcome[open]');
await shot('00-welcome');
await page.getByRole('button', { name: 'Use the sample' }).click();
await page.waitForSelector('.output');
await waitIdle();
step('welcome window, then the sample image');

if (photos.length) {
  await page.setInputFiles('#file-photo', photos);
  await page.waitForFunction(() => document.querySelector('#status-msg')?.textContent?.startsWith('Opened'));
  await waitIdle();
  if (photos.length > 1) {
    check(await page.locator('#set-nav').isVisible(), 'The photo set arrows do not show');
    check((await page.locator('.set-count').textContent()) === `1 / ${photos.length}`, 'The photo set count is wrong');
    await page.getByRole('button', { name: 'Next photo' }).click();
    await page.waitForFunction((n) => document.querySelector('.set-count')?.textContent === `2 / ${n}`, photos.length);
    await waitIdle();
    step(`photo set with ${photos.length} photos`);
  } else {
    step('opens a photo');
  }
}
await shot('01-values');

// 2. Photo tab
await page.click('#tab-photo');
await waitIdle();
await page.getByText('Show color').click();
await waitIdle();
await shot('02-photo-gray');
await page.getByText('Show color').click();
await page.getByRole('switch', { name: 'Auto levels' }).check({ force: true });
await waitIdle();
await page.locator('#body-photo').getByText('Outlines', { exact: true }).click();
await waitIdle();
await shot('02c-photo-outlines');
check((await page.locator('#body-photo').getByRole('switch', { name: 'Outlines' }).isChecked()) === true, 'Outlines on the photo did not turn on');
await page.locator('#body-photo').getByText('Outlines', { exact: true }).click();
await page.getByRole('button', { name: 'Reset adjustments' }).click();
await waitIdle();
step('photo tab: color, auto levels, outlines on the photo');

// 2b. Color tab
page.on('dialog', (d) => void d.accept());
await page.click('#tab-color');
await waitIdle();
await page.locator('#body-color .seg', { hasText: 'Simple colors' }).click();
await waitIdle();
check((await page.locator('#body-color .palette .swatch-button').count()) >= 2, 'Simple colors did not show the color list');
await shot('02b-simple-colors');
await page.locator('#body-color .seg', { hasText: 'Poster' }).click();
await waitIdle();
await page.locator('#body-color .seg', { hasText: 'Warm and cool' }).click();
await waitIdle();
check((await page.locator('#body-color .note').first().textContent())?.includes('Warmer:'), 'The warm and cool map did not show its numbers');
await shot('02c-warm-cool');
await page.locator('#body-color .seg', { hasText: /^Photo$/ }).click();
await waitIdle();
await page.getByRole('button', { name: 'Turn on the eyedropper' }).click();
{
  const b = await page.locator('.output').boundingBox();
  await page.mouse.click(b.x + b.width * 0.45, b.y + b.height * 0.4);
}
await page.getByRole('button', { name: 'Add to picked colors' }).click();
check((await page.locator('.markers .marker').count()) === 1, 'The picked color has no marker');
await page.getByRole('switch', { name: 'Highlight similar colors' }).check({ force: true });
await waitIdle();
check((await page.locator('#body-color .note', { hasText: 'close to the selected color' }).count()) === 1, 'Highlight similar colors did not run');
await shot('02d-highlight-similar');
await page.getByRole('switch', { name: 'Highlight similar colors' }).uncheck({ force: true });
await page.getByRole('button', { name: 'Find colors', exact: true }).click();
await page.waitForSelector('#body-color .palette .swatch-button');
await page.getByRole('button', { name: 'Add all to picked colors' }).click();
check((await page.locator('.markers .marker').count()) > 3, 'Find colors did not add markers');
check((await page.locator('.details-table').count()) === 1, 'Color details did not show');
await shot('02e-color-map');
const map = page.waitForEvent('download');
await page.getByRole('button', { name: 'Download color map (PNG)' }).click();
check((await map).suggestedFilename().endsWith('.png'), 'Color map download failed');
const csv = page.waitForEvent('download');
await page.getByRole('button', { name: 'Download color list (CSV)' }).click();
check((await csv).suggestedFilename().endsWith('.csv'), 'Color list download failed');
await page.getByRole('button', { name: 'Turn off the eyedropper' }).click();
step('color tab: simple colors, warm and cool, pick, markers, highlight, find colors, exports');

// 2c. Paint mixing
await page.locator('.picked-swatch').first().click();
await page.getByRole('button', { name: 'Mix this color' }).click();
await page.waitForSelector('#dlg-mixing[open]');
check((await page.locator('#dlg-mixing').textContent())?.includes('Best match'), 'No recipe was found');
await page.locator('#dlg-mixing summary', { hasText: 'Mixing steps' }).click();
await shot('02f-mixing');
await page.getByRole('button', { name: 'Save recipe' }).click();
await page.locator('#dlg-mixing .seg', { hasText: 'Mixer' }).click();
await page.getByRole('button', { name: 'Start from the recipe' }).click();
check((await page.locator('#dlg-mixing').textContent())?.includes('ΔE to the target'), 'The mixer did not compare with the target');
await page.locator('#dlg-mixing .seg', { hasText: 'My paints' }).click();
await page.locator('#dlg-mixing select').selectOption('zorn');
await page.locator('#dlg-mixing .seg', { hasText: 'Saved' }).click();
check((await page.locator('.saved-recipe').count()) >= 1, 'The recipe was not saved');
await page.keyboard.press('Escape');
step('paint mixing: recipe, steps, save, mixer, palette');

// 3. Values tab and undo
await page.click('#tab-values');
await waitIdle();
const before = await toneCount();
await page.getByRole('button', { name: 'More tones' }).click();
await page.waitForTimeout(900);
await page.getByRole('button', { name: 'More tones' }).click();
await waitIdle();
check((await toneCount()) === before + 2, `Expected ${before + 2} tones`);
await page.locator('body').press('Control+z');
await waitIdle();
check((await toneCount()) === before + 1, 'Undo did not remove one tone');
await page.locator('body').press('Control+y');
await waitIdle();
check((await toneCount()) === before + 2, 'Redo did not add the tone again');
await page.locator('.tone').nth(1).click();
await waitIdle();
await shot('03-values-highlight');
step('value selector, highlight, undo and redo');

// A click on a switch low in the panel must not move the page.
await page.locator('#tab-bodies').evaluate((el) => (el.scrollTop = el.scrollHeight));
await page.locator('#body-values .seg', { hasText: 'False color' }).click();
await waitIdle();
await shot('03b-false-color');
await page.locator('#body-values .seg', { hasText: /^Gray$/ }).click();
await waitIdle();
await page.locator('#body-values').getByText('Outlines', { exact: true }).click();
await waitIdle();
const moved = await page.evaluate(() => document.documentElement.scrollTop + document.body.scrollTop + Math.abs(document.querySelector('.topbar').getBoundingClientRect().top));
check(moved === 0, `The page moved by ${moved} px after a click on a switch`);
await page.getByText('Notan (2 tones)').click();
await waitIdle();
await shot('04-notan');
step('outlines and notan; the page does not move');

// 4. Sketch tab
await page.click('#tab-sketch');
for (const [label, name] of [
  ['Line art', 'lines'],
  ['Value sketch', 'shading'],
  ['Lines + values', 'lines-values'],
  ['Big shapes', 'shapes'],
]) {
  await page.locator('.cards .seg').filter({ has: page.locator('.seg-label', { hasText: new RegExp(`^${label.replace('+', '\\+')}$`) }) }).click();
  await waitIdle();
  await shot(`05-sketch-${name}`);
}
step('all sketch modes');

if (process.env.SMOKE_AI) {
  await page.locator('.cards .seg', { hasText: 'AI line art' }).click();
  await page.getByRole('button', { name: 'Make AI line art' }).click();
  await page.waitForFunction(
    () => document.querySelector('#status-msg')?.textContent?.includes('AI line art is ready') || document.querySelector('.note')?.textContent?.includes('could not'),
    null,
    { timeout: 180000 },
  );
  const note = await page.locator('#body-sketch .note').textContent();
  check(!note?.includes('could not'), note);
  await waitIdle();
  await shot('06-sketch-ai');
  step('AI line art');
}

// 5. Guides
await page.click('#tab-guides');
await page.getByRole('switch', { name: 'Grid', exact: true }).check({ force: true });
await page.getByText('Diagonals').click();
check((await page.locator('.guides line').count()) >= 4, 'Guides did not draw');
await shot('07-guides');
step('grid and diagonals');

// 6. Eyedropper and measure
await page.click('#tab-photo');
await page.locator('button[aria-label^="Eyedropper"]').click();
const box = await page.locator('.output').boundingBox();
await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.35);
await page.waitForFunction(() => document.querySelector('#status-value')?.textContent?.startsWith('Value'));
await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.5);
await page.waitForSelector('#probe:not([hidden])');
await shot('08-eyedropper');
step('eyedropper: live value and click value');

await page.locator('button[aria-label^="Measure"]').click();
await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5);
await page.mouse.down();
await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5, { steps: 5 });
await page.mouse.up();
const label = await page.locator('.measure-label').textContent();
check(/^0°.*horizontal/.test(label ?? ''), `Measure label is wrong: ${label}`);
await page.getByRole('button', { name: 'Use as unit' }).click();
await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.2);
await page.mouse.down();
await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.8, { steps: 5 });
await page.mouse.up();
const label2 = await page.locator('.measure-label').textContent();
check(/^90°.*units/.test(label2 ?? ''), `Measure with unit is wrong: ${label2}`);
await shot('08b-measure');
await page.getByRole('button', { name: 'Done' }).click();
step('measure: angle, unit and length');

// 7. Practice
await page.click('#tab-practice');
await page.getByRole('button', { name: 'Start the tutorial' }).click();
await waitIdle();
check((await page.locator('.tutorial-head').textContent())?.includes('Step 1 of 13'), 'The tutorial did not start at step 1');
await page.getByRole('button', { name: 'Next', exact: true }).click();
await waitIdle();
await page.getByRole('button', { name: 'Next', exact: true }).click();
await waitIdle();
check((await page.evaluate(() => document.querySelector('#viewer').dataset.tool)) === 'measure', 'Tutorial step 3 did not turn on Measure');
await page.locator('.tutorial-checks input').first().check();
await page.getByRole('button', { name: 'Next', exact: true }).click();
await waitIdle();
check((await page.locator('.tutorial h4').textContent()) === 'Block in the silhouette', 'Tutorial step 4 is wrong');
check(await page.locator('#body-photo .toggle', { hasText: 'Outlines' }).locator('input').isChecked(), 'Tutorial step 4 did not turn on outlines');
await shot('09a-tutorial');
await page.getByRole('button', { name: 'Back', exact: true }).click();
await waitIdle();
check(await page.locator('.tutorial-checks input').first().isChecked(), 'The tutorial did not keep the tick');
step('portrait tutorial: steps, set-up and ticks');
await page.getByRole('button', { name: 'Start', exact: true }).click();
await page.waitForTimeout(1200);
check(!!(await page.locator('#timer-chip').textContent()), 'Timer did not start');
await shot('09-practice');
step('timer');

// 8. Learn, help and settings
await page.click('#btn-learn');
await page.getByRole('button', { name: 'Notan (light and dark)' }).click();
await shot('10-learn');
await page.keyboard.press('Escape');
step('learn window');

// 8b. 12-month learning path
await page.click('#btn-learn');
await page.locator('#dlg-learn .seg', { hasText: '12-month path' }).click();
await page.getByRole('button', { name: 'Start stage 1' }).click();
check((await page.locator('#dlg-learn article h3').textContent()) === 'Learn to see and draw basic forms', 'Stage 1 did not open');
check((await page.locator('#dlg-learn article .path-fig svg').count()) === 4, 'Stage 1 must show 4 pictures');
check((await page.locator('#dlg-learn article .path-practice .path-fig figcaption').first().textContent())?.includes('5 basic forms'), 'The picture caption is missing');
await shot('10c-path-stage');
await page.getByRole('button', { name: 'Set up Sketsi-kaveri' }).first().click();
await page.waitForFunction(() => !document.querySelector('#dlg-learn')?.hasAttribute('open'));
await waitIdle();
check((await page.locator('#tab-values').getAttribute('aria-selected')) === 'true', 'The set-up did not open the Values tab');
check((await page.locator('#status-msg').textContent())?.includes('Draw the 5 basic forms'), 'The set-up message is missing');
check((await page.locator('#body-values .note').first().textContent())?.includes('Value key'), 'The value key is missing');
await page.click('#btn-learn');
await page.waitForSelector('#dlg-learn .path-practice');
await page.locator('#dlg-learn .path-practice').first().getByText('Done').click();
check((await page.locator('#dlg-learn .path-list').textContent())?.includes('1 of 3 done'), 'The Done tick was not counted');
await page.locator('#dlg-learn .path-list button', { hasText: 'Master study worksheet' }).click();
await page.getByRole('button', { name: 'New worksheet' }).click();
await page.locator('#ws-artist').fill('Test artist');
await page.locator('#ws-b0').fill('Middle key');
const ws = page.waitForEvent('download');
await page.getByRole('button', { name: 'Download (text file)' }).click();
check((await ws).suggestedFilename().endsWith('.md'), 'The worksheet download failed');
await shot('10d-worksheet');
await page.keyboard.press('Escape');
step('12-month path: stage, pictures, set-up, value key, done tick, worksheet');

await page.click('#btn-help');
await page.locator('#dlg-help .seg', { hasText: 'Dark' }).click();
check((await page.evaluate(() => document.documentElement.dataset.theme)) === 'dark', 'Dark theme did not apply');
await page.locator('#dlg-help .seg', { hasText: 'Large' }).click();
await shot('10b-settings-dark');
await page.locator('#dlg-help .seg', { hasText: 'Auto' }).click();
await page.locator('#dlg-help .seg', { hasText: 'Normal' }).click();
await page.keyboard.press('Escape');
step('help and settings: theme and text size');

// 9. Save
await page.click('#tab-save');
await page.getByRole('button', { name: 'Save to Gallery' }).click();
await page.waitForFunction(() => document.querySelector('#status-msg')?.textContent?.startsWith('Saved'));
await page.click('#btn-gallery');
await page.waitForSelector('.gallery-grid .card');
await shot('11-gallery');
await page.keyboard.press('Escape');
step('save to gallery');

const download = page.waitForEvent('download');
await page.getByRole('button', { name: 'Download image' }).click();
check((await download).suggestedFilename().endsWith('.png'), 'PNG download failed');
const pdf = page.waitForEvent('download', { timeout: 30000 });
await page.getByRole('button', { name: 'Download print sheet (PDF)' }).click();
check((await pdf).suggestedFilename().endsWith('.pdf'), 'PDF download failed');
step('PNG and PDF downloads');

// 10. Phone size
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(300);
await shot('12-phone');
check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), 'The page scrolls sideways on a phone');
step('phone layout');

await browser.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('All checks passed.');
