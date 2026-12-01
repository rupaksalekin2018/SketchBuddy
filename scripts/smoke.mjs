/**
 * Browser smoke test.
 * 1. Run "npm run build" and "npm run preview" first.
 * 2. Run "npm run smoke". Set SMOKE_URL to test another address.
 * 3. Set SMOKE_SHOTS to a folder to save screenshots.
 * 4. Set SMOKE_AI=1 to test the AI mode (it downloads the model).
 * The test fails if the page shows an error.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const url = process.env.SMOKE_URL ?? 'http://localhost:4173/';
const shots = process.env.SMOKE_SHOTS;
const photo = process.env.SMOKE_PHOTO;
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
  await page.waitForFunction(() => document.querySelector('#busy')?.hasAttribute('hidden'), null, { timeout: 30000 });
  await page.waitForTimeout(100);
};
const step = (name) => console.log(`✓ ${name}`);

await page.goto(url);
await page.waitForSelector('.output');
await waitIdle();
step('page opens with the sample image');

if (photo) {
  await page.setInputFiles('#file-photo', photo);
  await page.waitForFunction(() => document.querySelector('#status-msg')?.textContent?.startsWith('Opened'));
  await waitIdle();
  step('opens a photo');
}
await shot('01-values');

await page.click('#tab-photo');
await waitIdle();
await page.getByText('Show color').click();
await waitIdle();
await shot('02-photo-gray');
step('photo tab and color toggle');

await page.click('#tab-values');
await page.getByRole('button', { name: 'More tones' }).click();
await page.getByRole('button', { name: 'More tones' }).click();
await waitIdle();
await page.locator('.tone').nth(1).click();
await waitIdle();
await shot('03-values-highlight');
const count = await page.locator('.tone').count();
if (count !== 5) throw new Error(`Expected 5 tones, found ${count}`);
step('value selector: 5 tones and highlight');

await page.getByText('Outlines', { exact: true }).click();
await waitIdle();
await page.getByText('Notan (2 tones)').click();
await waitIdle();
await shot('04-notan');
step('outlines and notan');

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
  await page.waitForFunction(() => document.querySelector('#status-msg')?.textContent?.includes('AI line art is ready') || document.querySelector('.note')?.textContent?.includes('could not'), null, { timeout: 180000 });
  const note = await page.locator('#body-sketch .note').textContent();
  if (note?.includes('could not')) throw new Error(note);
  await waitIdle();
  await shot('06-sketch-ai');
  step('AI line art');
}

await page.click('#tab-guides');
await page.getByRole('switch', { name: 'Grid', exact: true }).check({ force: true });
await page.getByText('Diagonals').click();
const lines = await page.locator('.guides line').count();
if (lines < 4) throw new Error('Guides did not draw');
await shot('07-guides');
step('grid and diagonals');

await page.click('#tab-photo');
await page.locator('button[aria-label^="Eyedropper"]').click();
const box = await page.locator('.output').boundingBox();
await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.5);
await page.waitForSelector('#probe:not([hidden])');
await shot('08-eyedropper');
step('eyedropper reads a value');

await page.click('#tab-practice');
await page.getByRole('button', { name: /1\. Big shapes/ }).click();
await waitIdle();
await page.getByRole('button', { name: 'Start', exact: true }).click();
await page.waitForTimeout(1200);
const chip = await page.locator('#timer-chip').textContent();
if (!chip) throw new Error('Timer did not start');
await shot('09-practice');
step('guided steps and timer');

await page.click('#btn-learn');
await page.getByRole('button', { name: 'Notan (light and dark)' }).click();
await shot('10-learn');
await page.keyboard.press('Escape');
step('learn window');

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
if (!(await download).suggestedFilename().endsWith('.png')) throw new Error('PNG download failed');
const pdf = page.waitForEvent('download', { timeout: 30000 });
await page.getByRole('button', { name: 'Download print sheet (PDF)' }).click();
if (!(await pdf).suggestedFilename().endsWith('.pdf')) throw new Error('PDF download failed');
step('PNG and PDF downloads');

// Phone size
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(300);
await shot('12-phone');
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
if (overflow) throw new Error('The page scrolls sideways on a phone');
step('phone layout');

await browser.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('All checks passed.');
