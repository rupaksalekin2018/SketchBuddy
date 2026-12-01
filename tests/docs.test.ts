import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
// @ts-expect-error The checker is a plain JavaScript module.
import { checkHtml, checkMarkdown, checkProject, checkText } from '../scripts/check-docs.mjs';
import { LESSONS } from '../src/content/learn';

const root = fileURLToPath(new URL('..', import.meta.url));

describe('writing rules checker', () => {
  it('finds a long instruction', () => {
    const long = Array.from({ length: 22 }, () => 'word').join(' ') + '.';
    expect(checkText(long, 'instruction', 'x')).toHaveLength(1);
    expect(checkText(long, 'description', 'x')).toHaveLength(0);
  });
  it('finds a word from the "do not use" list', () => {
    expect(checkText("Don't click it.", 'description', 'x')[0]).toContain("don't");
    expect(checkText('Simply click it.', 'description', 'x')[0]).toContain('simply');
  });
  it('does not check code blocks', () => {
    expect(checkMarkdown('```\nsimply e.g. etc.\n```', 'x')).toHaveLength(0);
  });
});

describe('documents follow the writing rules', () => {
  it('README, docs and app text', () => {
    const problems = checkProject(root);
    expect(problems, problems.join('\n')).toEqual([]);
  });
  it('Learn lessons', () => {
    const problems = LESSONS.flatMap((l) => [
      ...checkText(l.title, 'instruction', `lesson ${l.id} title`),
      ...checkText(l.summary, 'description', `lesson ${l.id} summary`),
      ...checkHtml(l.body, `lesson ${l.id}`),
    ]);
    expect(problems, problems.join('\n')).toEqual([]);
  });
});
