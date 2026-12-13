import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// @ts-expect-error The checker is a plain JavaScript module.
import { checkMarkdown, checkText } from '../scripts/check-docs.mjs';
import { PATH, PATH_CLOSING, PATH_CREDIT, PATH_SUMMARY, WORKSHEET_AFTER, WORKSHEET_BEFORE, worksheetText } from '../src/content/path';
import { figureFile, pathFigure, PATH_FIGURE_KEYS } from '../src/content/path-art';
import { pathMarkdown } from '../src/content/path-md';
import { DEFAULT_GUIDES, DEFAULT_RENDER } from '../src/settings';

const root = fileURLToPath(new URL('..', import.meta.url));
const docPath = `${root}docs/LEARNING-PATH.md`;
const figDir = `${root}docs/images/path/`;

describe('12-month learning path', () => {
  it('has 6 stages of 2 months, with unique ids', () => {
    expect(PATH).toHaveLength(6);
    const ids = PATH.flatMap((s) => [s.id, ...s.practices.map((p) => `${s.id}/${p.id}`)]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of PATH) {
      expect(s.practices.length).toBeGreaterThan(1);
      expect(s.ready.length).toBeGreaterThan(1);
    }
  });

  it('uses only real settings', () => {
    for (const s of PATH)
      for (const p of s.practices) {
        for (const k of Object.keys(p.setup?.render ?? {})) expect(Object.keys(DEFAULT_RENDER), `${p.id}: ${k}`).toContain(k);
        for (const k of Object.keys(p.setup?.guides ?? {})) expect(Object.keys(DEFAULT_GUIDES), `${p.id}: ${k}`).toContain(k);
        if (p.setup) expect(p.app, `${p.id} needs an "app" sentence`).toBeTruthy();
      }
  });

  it('follows the writing rules', () => {
    const problems: string[] = [];
    const add = (t: string, kind: string, where: string) => problems.push(...checkText(t, kind, where));
    PATH_SUMMARY.forEach((t) => add(t, 'description', 'summary'));
    add(PATH_CREDIT, 'description', 'credit');
    PATH_CLOSING.text.forEach((t) => add(t, 'description', 'closing'));
    [...WORKSHEET_BEFORE, ...WORKSHEET_AFTER].forEach((t) => add(t, 'instruction', 'worksheet'));
    for (const s of PATH) {
      add(s.title, 'instruction', `${s.id} title`);
      add(s.goal, 'description', `${s.id} goal`);
      s.why.forEach((t) => add(t, 'description', `${s.id} why`));
      [...s.focus, ...s.ignore, ...s.ready].forEach((t) => add(t, 'instruction', `${s.id} list`));
      if (s.tip) add(s.tip, 'description', `${s.id} tip`);
      for (const p of s.practices) {
        add(p.title, 'instruction', `${p.id} title`);
        if (p.app) add(p.app, 'description', `${p.id} app`);
        p.steps.forEach((t, i) => add(t, 'instruction', `${p.id} step ${i + 1}`));
      }
    }
    expect(problems, problems.join('\n')).toEqual([]);
  });

  it('makes a worksheet text with all questions', () => {
    const text = worksheetText({ id: 1, created: 0, artist: 'A', painting: 'B', focus: ['Edges'], before: ['x'], after: [] });
    for (const q of [...WORKSHEET_BEFORE, ...WORKSHEET_AFTER]) expect(text).toContain(q);
    expect(text).toContain('Focus: Edges');
  });

  it('has a picture for each practice, and no picture without a place', () => {
    const places = new Set(['intro', 'closing', ...PATH.flatMap((s) => [s.id, ...s.practices.map((p) => `${s.id}/${p.id}`)])]);
    for (const k of PATH_FIGURE_KEYS) expect(places.has(k), `No place for the picture "${k}"`).toBe(true);
    for (const s of PATH) for (const p of s.practices) expect(pathFigure(`${s.id}/${p.id}`), `${s.id}/${p.id} needs a picture`).not.toBeNull();
  });

  it('makes valid pictures with unique ids and good text', () => {
    const ids: string[] = [];
    const problems: string[] = [];
    for (const k of PATH_FIGURE_KEYS) {
      const f = pathFigure(k)!;
      expect(f.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'), k).toBe(true);
      expect(f.svg).not.toMatch(/NaN|undefined|<image|href="http/);
      // Each url(#id) must point to an id in the same picture.
      const own = [...f.svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
      for (const m of f.svg.matchAll(/url\(#([^)]+)\)/g)) expect(own, `${k}: ${m[1]}`).toContain(m[1]);
      ids.push(...own);
      problems.push(...checkText(f.alt, 'description', `${k} alt`), ...checkText(f.caption, 'description', `${k} caption`));
    }
    expect(new Set(ids).size, 'Two pictures use the same id').toBe(ids.length);
    expect(problems, problems.join('\n')).toEqual([]);
  });

  it('keeps docs/images/path/ up to date', () => {
    if (process.env.UPDATE_DOCS) {
      rmSync(figDir, { recursive: true, force: true });
      mkdirSync(figDir, { recursive: true });
      for (const k of PATH_FIGURE_KEYS) writeFileSync(figDir + figureFile(k), `${pathFigure(k)!.svg}\n`);
    }
    const expected = PATH_FIGURE_KEYS.map(figureFile).sort();
    expect(existsSync(figDir) ? readdirSync(figDir).sort() : [], 'Run: UPDATE_DOCS=1 npx vitest run tests/path.test.ts').toEqual(expected);
    for (const k of PATH_FIGURE_KEYS) expect(readFileSync(figDir + figureFile(k), 'utf8'), `${figureFile(k)} is old. Run: UPDATE_DOCS=1 npx vitest run tests/path.test.ts`).toBe(`${pathFigure(k)!.svg}\n`);
  });

  it('keeps docs/LEARNING-PATH.md up to date', () => {
    const md = pathMarkdown();
    if (process.env.UPDATE_DOCS) writeFileSync(docPath, md);
    expect(existsSync(docPath), 'Run: UPDATE_DOCS=1 npx vitest run tests/path.test.ts').toBe(true);
    expect(readFileSync(docPath, 'utf8'), 'The path document is old. Run: UPDATE_DOCS=1 npx vitest run tests/path.test.ts').toBe(md);
    const problems = checkMarkdown(md, 'docs/LEARNING-PATH.md');
    expect(problems, problems.join('\n')).toEqual([]);
  });
});
