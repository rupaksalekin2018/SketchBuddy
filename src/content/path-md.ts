/**
 * Makes docs/LEARNING-PATH.md from the path data.
 * The app and the document use the same text. A unit test checks that the file is up to date.
 * To update the file, run: UPDATE_DOCS=1 npx vitest run tests/path.test.ts
 */
import { figureFile, pathFigure } from './path-art';
import { PATH, PATH_CLOSING, PATH_CREDIT, PATH_SUMMARY, PATH_TOTAL_PRACTICES, WORKSHEET_AFTER, WORKSHEET_BEFORE, WORKSHEET_FOCUS } from './path';

const anchor = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, '')
    .trim()
    .replace(/\s+/g, '-');

export function pathMarkdown(): string {
  const out: string[] = [];
  /** Adds the picture for a key, with its caption, if the key has a picture. */
  const figure = (key: string) => {
    const f = pathFigure(key);
    if (f) out.push(`![${f.alt}](images/path/${figureFile(key)})`, '', `*${f.caption}*`, '');
  };
  out.push('# 12-Month Learning Path', '');
  out.push('<!-- This file is made from src/content/path.ts. Change that file, then run: UPDATE_DOCS=1 npx vitest run tests/path.test.ts -->', '');
  out.push('> **Summary**', '>');
  for (const s of PATH_SUMMARY) out.push(`> - ${s}`);
  out.push('');
  out.push(`The path has ${PATH.length} stages and ${PATH_TOTAL_PRACTICES} practices.`, '');
  figure('intro');
  out.push('**Contents**', '');
  out.push('1. [Use the path in Sketsi-kaveri](#use-the-path-in-sketsi-kaveri)');
  PATH.forEach((s, i) => {
    const h = `Stage ${i + 1}: ${s.title}`;
    out.push(`${i + 2}. [${h}](#${anchor(h)})`);
  });
  out.push(`${PATH.length + 2}. [Master study worksheet](#master-study-worksheet)`);
  out.push(`${PATH.length + 3}. [${PATH_CLOSING.title}](#${anchor(PATH_CLOSING.title)})`);
  out.push(`${PATH.length + 4}. [Credit](#credit)`, '');
  out.push('---', '');

  out.push('## Use the path in Sketsi-kaveri', '');
  out.push('1. Click **Learn** at the top of the page.');
  out.push('2. Click **12-month path**.');
  out.push('3. Select a stage in the list.');
  out.push('4. Read the goal, the focus list and the ignore list.');
  out.push('5. For each practice, click **Set up Sketsi-kaveri**. The app shows the correct view. The Learn window closes.');
  out.push('6. Do the practice on paper. Then open the Learn window again and tick **Done**.');
  out.push('7. When you can tick all items under **Ready for the next stage**, go to the next stage.', '');
  out.push('The app remembers your stage and your ticks.', '');
  out.push('---', '');

  PATH.forEach((s, i) => {
    out.push(`## Stage ${i + 1}: ${s.title}`, '');
    out.push(`**${s.months}.** ${s.goal}`, '');
    for (const p of s.why) out.push(p, '');
    figure(s.id);
    out.push('### Focus on', '');
    for (const f of s.focus) out.push(`- ${f}`);
    out.push('');
    out.push('### Ignore for now', '');
    for (const f of s.ignore) out.push(`- ${f}`);
    out.push('');
    out.push('### Practices', '');
    s.practices.forEach((p, k) => {
      out.push(`#### ${i + 1}.${k + 1} ${p.title}`, '');
      out.push(`⏱ ${p.minutes} minutes`, '');
      figure(`${s.id}/${p.id}`);
      if (p.app) out.push(`**Sketsi-kaveri:** ${p.app}`, '');
      p.steps.forEach((t, n) => out.push(`${n + 1}. ${t}`));
      out.push('');
    });
    out.push('### Ready for the next stage', '');
    for (const r of s.ready) out.push(`- ☐ ${r}`);
    out.push('');
    if (s.tip) out.push(`> **Tip:** ${s.tip}`, '');
    out.push('---', '');
  });

  out.push('## Master study worksheet', '');
  out.push('Use this worksheet for each master study. In Sketsi-kaveri, open it in the Learn window under **12-month path**.', '');
  out.push(`**My focus** (choose 1): ${WORKSHEET_FOCUS.join(', ')}.`, '');
  out.push('### Before you paint', '');
  WORKSHEET_BEFORE.forEach((q, n) => out.push(`${n + 1}. ${q}`));
  out.push('');
  out.push('### After you paint', '');
  WORKSHEET_AFTER.forEach((q, n) => out.push(`${n + 1}. ${q}`));
  out.push('', '---', '');

  out.push(`## ${PATH_CLOSING.title}`, '');
  out.push(`**${PATH_CLOSING.formula}**`, '');
  figure('closing');
  for (const t of PATH_CLOSING.text) out.push(t, '');
  out.push('---', '');
  out.push('## Credit', '');
  out.push(PATH_CREDIT, '');
  return out.join('\n');
}
