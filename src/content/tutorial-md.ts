/**
 * Makes docs/TUTORIAL-PORTRAIT.md from the tutorial data.
 * The app and the document use the same text. A unit test checks that the file is up to date.
 * To update the file, run: UPDATE_DOCS=1 npx vitest run tests/tutorial.test.ts
 */
import { MATERIALS, MISTAKES, TOTAL_MINUTES, TUTORIAL, TUTORIAL_SUMMARY } from './tutorial';

const anchor = (n: number, title: string) =>
  `step-${n}-${title
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, '')
    .trim()
    .replace(/\s+/g, '-')}`;

export function tutorialMarkdown(): string {
  const out: string[] = [];
  out.push('# Portrait Tutorial', '');
  out.push('<!-- This file is made from src/content/tutorial.ts. Change that file, then run: UPDATE_DOCS=1 npx vitest run tests/tutorial.test.ts -->', '');
  out.push('> **Summary**', '>');
  for (const s of TUTORIAL_SUMMARY) out.push(`> - ${s}`);
  out.push('');
  out.push(`⏱ About ${Math.round(TOTAL_MINUTES / 60)} hours (${TOTAL_MINUTES} minutes) in total. Level: beginner.`, '');
  out.push('**Contents**', '');
  out.push('1. [Before you start](#before-you-start)');
  TUTORIAL.forEach((s, i) => out.push(`${i + 2}. [Step ${i + 1}: ${s.title}](#${anchor(i + 1, s.title)})`));
  out.push(`${TUTORIAL.length + 2}. [After the tutorial](#after-the-tutorial)`, '');
  out.push('---', '');

  out.push('## Before you start', '');
  out.push('### The method', '');
  out.push('- Draw **shapes and tones**. Do not draw "an eye" or "a nose".');
  out.push('- Work from **big to small**: silhouette, big dark shapes, middle tones, small shapes, details.');
  out.push('- **Check and correct** at each step. Erase and redraw when a shape is wrong.');
  out.push('- Sketsi-kaveri shows the correct view for each step. You see only what you need now.', '');
  out.push('### Materials', '');
  for (const m of MATERIALS) out.push(`- ${m}`);
  out.push('');
  out.push('### Beginner mistakes', '');
  out.push('| Mistake | Do this instead |', '|---|---|');
  for (const m of MISTAKES) out.push(`| ${m.mistake} | ${m.fix} |`);
  out.push('');
  out.push('### Use the tutorial in the app', '');
  out.push('1. Open the **Practice** tab.');
  out.push('2. Click **Start the tutorial**. Or click **Continue** to go back to your last step.');
  out.push('3. Read the goal of the step.');
  out.push('4. Click **Set up this step**. The app shows the correct view.');
  out.push('5. Do the numbered steps on your paper.');
  out.push('6. Tick each item in **Check your drawing**.');
  out.push('7. Click **Next**.', '');
  out.push('The app remembers your step and your ticks. You can stop and continue later.', '');
  out.push('---', '');

  TUTORIAL.forEach((s, i) => {
    const n = i + 1;
    out.push(`## Step ${n}: ${s.title}`, '');
    out.push(`⏱ ${s.minutes} minutes`, '');
    out.push(`**Goal:** ${s.goal}`, '');
    out.push(`**On the screen:** ${s.app}`, '');
    out.push(`![Step ${n} in Sketsi-kaveri. ${s.app}](images/tutorial/step-${String(n).padStart(2, '0')}.jpg)`, '');
    out.push('**Do this**', '');
    s.steps.forEach((t, k) => out.push(`${k + 1}. ${t}`));
    out.push('');
    out.push('**Check your drawing**', '');
    for (const c of s.check) out.push(`- ☐ ${c}`);
    out.push('');
    if (s.mistake) out.push(`> **Common mistake:** ${s.mistake}`, '');
    if (s.tip) out.push(`> **Tip:** ${s.tip}`, '');
    out.push('---', '');
  });

  out.push('## After the tutorial', '');
  out.push('1. Do the tutorial again with a new photo. Use a different light direction.');
  out.push('2. Do 3 small Notan studies before each portrait. Each study takes 5 minutes.');
  out.push('3. Use the **Timer** in the **Practice** tab for 1-minute gesture drawings.');
  out.push('4. Read the lessons in **Learn**. Start with "Drawing order" and "Measure angles and sizes".', '');
  out.push('The photo in the screenshots is a NASA portrait (public domain).', '');
  return out.join('\n');
}
