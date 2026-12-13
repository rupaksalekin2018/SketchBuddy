/**
 * Documentation checker (writing rules based on ASD-STE100 Simplified Technical English).
 *
 * What it checks:
 * 1. Instructions (list items, table cells): 20 words or fewer per sentence.
 * 2. Descriptions (paragraphs): 25 words or fewer per sentence.
 * 3. No words from the "do not use" list (see docs/WRITING-RULES.md).
 *
 * To show bad examples on purpose, put them between these two lines:
 *   <!-- check-docs: off -->
 *   <!-- check-docs: on -->
 *
 * How to use:
 *   npm run check:docs
 * The unit tests ("npm test") also run these checks.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const LIMITS = { instruction: 20, description: 25 };

/** Words and phrases that the docs must not use, with the better choice. */
export const BANNED = [
  ['simply', 'Remove the word.'],
  ['just', 'Remove the word, or write "only".'],
  ['easily', 'Remove the word.'],
  ['obviously', 'Remove the word.'],
  ['basically', 'Remove the word.'],
  ['utilize', 'Write "use".'],
  ['leverage', 'Write "use".'],
  ['e.g.', 'Write "for example".'],
  ['i.e.', 'Write "that is".'],
  ['etc.', 'Give the full list.'],
  ['in order to', 'Write "to".'],
  ['please note', 'Remove it. Write the note as a short sentence.'],
  ['and/or', 'Write "or", or write two sentences.'],
  ['via', 'Write "with" or "through".'],
  ["don't", 'Write "do not".'],
  ["doesn't", 'Write "does not".'],
  ["can't", 'Write "cannot".'],
  ["won't", 'Write "will not".'],
  ["isn't", 'Write "is not".'],
  ["aren't", 'Write "are not".'],
  ["it's", 'Write "it is".'],
  ["you'll", 'Write "you will".'],
  ["you're", 'Write "you are".'],
  ["let's", 'Write an instruction.'],
];

/** Removes Markdown and HTML marks, so only the words stay. */
export function plainText(text) {
  return text
    .replace(/`[^`]*`/g, 'CODE')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/\S+/g, 'LINK')
    .replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, '$1')
    .replace(/&[a-z]+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sentences(text) {
  return plainText(text)
    .split(/(?<=[.!?])\s+(?=["“(*A-Z0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function wordCount(sentence) {
  return sentence.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
}

function bannedIn(text) {
  const lower = ` ${plainText(text).toLowerCase().replace(/[’]/g, "'")} `;
  return BANNED.filter(([word]) => {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^a-z'])${escaped}($|[^a-z'])`).test(lower);
  });
}

/** Checks one piece of text. Returns a list of problems. */
export function checkText(text, kind, where) {
  const problems = [];
  const limit = LIMITS[kind];
  for (const s of sentences(text)) {
    const n = wordCount(s);
    if (n > limit) problems.push(`${where}: ${n} words (limit ${limit}): "${s.slice(0, 90)}${s.length > 90 ? '…' : ''}"`);
  }
  for (const [word, fix] of bannedIn(text)) problems.push(`${where}: do not use "${word}". ${fix}`);
  return problems;
}

/** Checks a Markdown document. */
export function checkMarkdown(md, file) {
  const problems = [];
  let inCode = false;
  let off = false;
  md.split('\n').forEach((raw, i) => {
    const where = `${file}:${i + 1}`;
    const line = raw.trim();
    if (line === '<!-- check-docs: off -->') off = true;
    if (line === '<!-- check-docs: on -->') off = false;
    if (off) return;
    if (line.startsWith('```')) {
      inCode = !inCode;
      return;
    }
    if (inCode || !line || line.startsWith('<!--') || /^\|?\s*:?-{3,}/.test(line)) return;
    let text = line.replace(/^>\s?/, '');
    if (/^#{1,6}\s/.test(text)) {
      problems.push(...checkText(text.replace(/^#+\s/, ''), 'instruction', where));
      return;
    }
    if (text.startsWith('|')) {
      for (const cell of text.split('|').map((c) => c.trim()).filter(Boolean)) problems.push(...checkText(cell, 'instruction', where));
      return;
    }
    const list = /^([-*+]|\d+\.)\s+/.test(text);
    text = text.replace(/^([-*+]|\d+\.)\s+/, '');
    problems.push(...checkText(text, list ? 'instruction' : 'description', where));
  });
  return problems;
}

/** Checks HTML from the Learn lessons. */
export function checkHtml(html, where) {
  const md = html
    .replace(/<li[^>]*>/g, '\n- ')
    .replace(/<(dd|dt)[^>]*>/g, '\n- ')
    .replace(/<\/?(p|ol|ul|dl|h\d|div)[^>]*>/g, '\n');
  return checkMarkdown(md, where);
}

/** Checks the sentences in plain quoted strings of a source file (button text, hints and messages). */
export function checkSourceStrings(source, file) {
  const problems = [];
  const re = /'((?:[^'\\\n]|\\.){12,})'/g;
  let m;
  while ((m = re.exec(source))) {
    const text = m[1].replace(/\\'/g, "'");
    if (!/[.!?]$/.test(text) || text.split(' ').length < 3) continue;
    const line = source.slice(0, m.index).split('\n').length;
    problems.push(...checkText(text, 'description', `${file}:${line}`));
  }
  return problems;
}

export function docFiles(root) {
  const files = ['README.md', 'CHANGELOG.md', 'THIRD_PARTY_NOTICES.md'];
  for (const f of readdirSync(join(root, 'docs'))) if (f.endsWith('.md')) files.push(join('docs', f));
  return files;
}

export function checkProject(root) {
  const problems = [];
  for (const f of docFiles(root)) problems.push(...checkMarkdown(readFileSync(join(root, f), 'utf8'), f));
  for (const f of ['src/main.ts', 'src/color-ui.ts', 'src/filters/mixing.ts', 'src/filters/colorinfo.ts']) problems.push(...checkSourceStrings(readFileSync(join(root, f), 'utf8'), f));
  return problems;
}

// Command line
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const problems = checkProject(root);
  if (problems.length) {
    console.error(problems.join('\n'));
    console.error(`\n${problems.length} problem(s). Read docs/WRITING-RULES.md.`);
    process.exit(1);
  }
  console.log('All documents follow the writing rules.');
}
