import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// @ts-expect-error The checker is a plain JavaScript module.
import { checkMarkdown, checkText } from '../scripts/check-docs.mjs';
import { boldHtml, MATERIALS, MISTAKES, TOTAL_MINUTES, TUTORIAL, TUTORIAL_SUMMARY } from '../src/content/tutorial';
import { tutorialMarkdown } from '../src/content/tutorial-md';
import { DEFAULT_GUIDES, DEFAULT_RENDER } from '../src/settings';

const root = fileURLToPath(new URL('..', import.meta.url));
const docPath = `${root}docs/TUTORIAL-PORTRAIT.md`;

describe('portrait tutorial', () => {
  it('has 13 steps and takes about 2 hours', () => {
    expect(TUTORIAL).toHaveLength(13);
    expect(TOTAL_MINUTES).toBeGreaterThan(100);
    expect(TOTAL_MINUTES).toBeLessThan(140);
    expect(new Set(TUTORIAL.map((s) => s.id)).size).toBe(TUTORIAL.length);
  });

  it('uses only real settings', () => {
    for (const s of TUTORIAL) {
      for (const key of Object.keys(s.setup.render ?? {})) expect(Object.keys(DEFAULT_RENDER), `${s.id}: ${key}`).toContain(key);
      for (const key of Object.keys(s.setup.guides ?? {})) expect(Object.keys(DEFAULT_GUIDES), `${s.id}: ${key}`).toContain(key);
    }
  });

  it('follows the writing rules', () => {
    const problems: string[] = [];
    const add = (t: string, kind: string, where: string) => problems.push(...checkText(t, kind, where));
    TUTORIAL_SUMMARY.forEach((t) => add(t, 'description', 'summary'));
    MATERIALS.forEach((t) => add(t, 'instruction', 'materials'));
    MISTAKES.forEach((m) => {
      add(m.mistake, 'instruction', 'mistakes');
      add(m.fix, 'instruction', 'mistakes');
    });
    for (const s of TUTORIAL) {
      add(s.title, 'instruction', `${s.id} title`);
      add(s.goal, 'description', `${s.id} goal`);
      add(s.app, 'description', `${s.id} app`);
      s.steps.forEach((t, i) => add(t, 'instruction', `${s.id} step ${i + 1}`));
      s.check.forEach((t, i) => add(t, 'instruction', `${s.id} check ${i + 1}`));
      if (s.mistake) add(s.mistake, 'description', `${s.id} mistake`);
      if (s.tip) add(s.tip, 'description', `${s.id} tip`);
    }
    expect(problems, problems.join('\n')).toEqual([]);
  });

  it('makes safe bold HTML', () => {
    expect(boldHtml('Click **Open** <now>')).toBe('Click <b>Open</b> &lt;now&gt;');
  });

  it('keeps docs/TUTORIAL-PORTRAIT.md up to date', () => {
    const md = tutorialMarkdown();
    if (process.env.UPDATE_DOCS) writeFileSync(docPath, md);
    expect(existsSync(docPath), 'Run: UPDATE_DOCS=1 npx vitest run tests/tutorial.test.ts').toBe(true);
    expect(readFileSync(docPath, 'utf8'), 'The tutorial document is old. Run: UPDATE_DOCS=1 npx vitest run tests/tutorial.test.ts').toBe(md);
    const problems = checkMarkdown(md, 'docs/TUTORIAL-PORTRAIT.md');
    expect(problems, problems.join('\n')).toEqual([]);
  });

  it('has a screenshot for each step', () => {
    TUTORIAL.forEach((_, i) => expect(existsSync(`${root}docs/images/tutorial/step-${String(i + 1).padStart(2, '0')}.jpg`), `step ${i + 1}`).toBe(true));
  });
});
