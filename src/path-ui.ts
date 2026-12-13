/**
 * The 12-month learning path in the Learn window.
 * One stage at a time: goal, focus, ignore, practices with a set-up button, and a checklist.
 * The app remembers the current stage, the ticks and the master study worksheets.
 */
import { boldHtml } from './content/tutorial';
import {
  PATH,
  PATH_CLOSING,
  PATH_CREDIT,
  PATH_SUMMARY,
  PATH_TOTAL_PRACTICES,
  WORKSHEET_AFTER,
  WORKSHEET_BEFORE,
  WORKSHEET_FOCUS,
  worksheetText,
  type PathPractice,
  type PathStage,
  type Worksheet,
} from './content/path';
import { pathFigure } from './content/path-art';
import { downloadBlob } from './export';
import { button, h } from './ui/dom';
import { icons } from './ui/icons';

export interface PathPrefs {
  /** The stage that you work on now (0–5). */
  pathStage: number;
  /** Ticks: "stage/practice" for practices, "stage/ready/n" for the checklist. */
  pathDone: Record<string, boolean>;
  worksheets: Worksheet[];
}

export interface PathContext {
  prefs: PathPrefs;
  persist(): void;
  say(message: string): void;
  /** Applies the set-up of a practice. The Learn window closes first. */
  setUp(practice: PathPractice): void;
}

/** A picture with a caption, or null when the key has no picture. */
function figure(key: string): HTMLElement | null {
  const f = pathFigure(key);
  if (!f) return null;
  return h('figure', { class: 'path-fig' }, h('div', { class: 'path-fig-art', html: f.svg }), h('figcaption', {}, f.caption));
}

type Page = { kind: 'intro' } | { kind: 'stage'; index: number } | { kind: 'worksheet'; id: number | null } | { kind: 'closing' };

export function createPathView(ctx: PathContext) {
  const { prefs } = ctx;
  const list = h('nav', { class: 'lesson-list path-list', 'aria-label': 'Stages' });
  const article = h('article', { class: 'lesson path' });
  let page: Page = prefs.pathStage >= 0 && Object.keys(prefs.pathDone).length ? { kind: 'stage', index: prefs.pathStage } : { kind: 'intro' };

  const doneCount = (s: PathStage) => s.practices.filter((p) => prefs.pathDone[`${s.id}/${p.id}`]).length;
  const totalDone = () => PATH.reduce((n, s) => n + doneCount(s), 0);

  function tick(key: string, label: string): HTMLElement {
    const id = `path-${key.replace(/[^a-z0-9]/gi, '-')}`;
    const box = h('input', { type: 'checkbox', id, checked: !!prefs.pathDone[key] });
    box.addEventListener('change', () => {
      prefs.pathDone[key] = box.checked;
      ctx.persist();
      renderList();
    });
    return h('label', { class: 'path-tick', for: id }, box, h('span', {}, label));
  }

  function renderList(): void {
    const item = (label: string, sub: string | null, current: boolean, onClick: () => void, extra = '') => {
      const b = h('button', { type: 'button', 'aria-current': String(current), class: extra }, h('span', {}, label), sub ? h('small', {}, sub) : null);
      b.addEventListener('click', onClick);
      return b;
    };
    list.replaceChildren(
      item('Start here', `${totalDone()} of ${PATH_TOTAL_PRACTICES} practices done`, page.kind === 'intro', () => show({ kind: 'intro' })),
      ...PATH.map((s, i) =>
        item(
          `${i + 1}. ${s.title}`,
          `${s.months} · ${doneCount(s)} of ${s.practices.length} done${prefs.pathStage === i ? ' · you are here' : ''}`,
          page.kind === 'stage' && page.index === i,
          () => show({ kind: 'stage', index: i }),
          prefs.pathStage === i ? 'path-current' : '',
        ),
      ),
      item('Master study worksheet', `${prefs.worksheets.length} saved`, page.kind === 'worksheet', () => show({ kind: 'worksheet', id: prefs.worksheets[0]?.id ?? null })),
      item(PATH_CLOSING.title, null, page.kind === 'closing', () => show({ kind: 'closing' })),
    );
  }

  function introPage(): (HTMLElement | null)[] {
    return [
      h('h3', {}, '12-month learning path'),
      h('p', { class: 'summary' }, h('b', {}, 'A plan for 1 year of drawing and watercolor practice.'), h('span', { class: 'minutes' }, ' ⏱ 6 stages × 2 months')),
      h('ul', {}, ...PATH_SUMMARY.map((t) => h('li', {}, t))),
      figure('intro'),
      h('h4', {}, 'How to use the path'),
      h(
        'ol',
        { class: 'steps' },
        h('li', {}, 'Select a stage in the list.'),
        h('li', { html: 'Read the goal, <b>Focus on</b> and <b>Ignore for now</b>.' }),
        h('li', { html: 'For each practice, click <b>Set up Sketsi-kaveri</b>. The app shows the correct view.' }),
        h('li', { html: 'Do the practice on paper. Then tick <b>Done</b>.' }),
        h('li', { html: 'When you can tick all items under <b>Ready for the next stage</b>, go on.' }),
      ),
      button('Start stage 1', () => {
        prefs.pathStage = 0;
        ctx.persist();
        show({ kind: 'stage', index: 0 });
      }, { icon: icons.play, cls: 'primary' }),
      h('p', { class: 'hint small' }, PATH_CREDIT),
    ];
  }

  function stagePage(i: number): HTMLElement[] {
    const s = PATH[i];
    const progress = h('progress', { max: s.practices.length, value: doneCount(s), 'aria-label': `${doneCount(s)} of ${s.practices.length} practices done` });
    const practices = s.practices.map((p, k) =>
      h(
        'section',
        { class: 'path-practice' },
        h('h5', {}, `${i + 1}.${k + 1} ${p.title}`, h('span', { class: 'minutes' }, ` ⏱ ${p.minutes} min`)),
        figure(`${s.id}/${p.id}`),
        p.app ? h('p', { class: 'hint' }, h('b', {}, 'Sketsi-kaveri: '), p.app) : null,
        h('ol', { class: 'steps' }, ...p.steps.map((t) => h('li', { html: boldHtml(t) }))),
        h(
          'div',
          { class: 'row' },
          p.setup ? button('Set up Sketsi-kaveri', () => ctx.setUp(p), { icon: icons.sparkle, cls: 'small primary' }) : null,
          tick(`${s.id}/${p.id}`, 'Done'),
        ),
      ),
    );
    const next = i < PATH.length - 1;
    return [
      h('div', { class: 'tutorial-head' }, h('span', {}, `Stage ${i + 1} of ${PATH.length} · ${s.months}`), h('span', {}, `${doneCount(s)} of ${s.practices.length} done`)),
      progress,
      h('h3', {}, s.title),
      h('p', { class: 'summary' }, h('b', {}, 'Goal: '), s.goal),
      ...s.why.map((t) => h('p', {}, t)),
      figure(s.id),
      h(
        'div',
        { class: 'path-columns' },
        h('div', { class: 'path-focus' }, h('h4', {}, '✓ Focus on'), h('ul', {}, ...s.focus.map((t) => h('li', {}, t)))),
        h('div', { class: 'path-ignore' }, h('h4', {}, '✗ Ignore for now'), h('ul', {}, ...s.ignore.map((t) => h('li', {}, t)))),
      ),
      h('h4', {}, 'Practices'),
      ...practices,
      h('h4', {}, 'Ready for the next stage'),
      h('div', { class: 'path-ready' }, ...s.ready.map((t, k) => tick(`${s.id}/ready/${k}`, t))),
      s.tip ? h('p', { class: 'tip', html: `<b>Tip:</b> ${boldHtml(s.tip)}` }) : null,
      h(
        'div',
        { class: 'row' },
        prefs.pathStage !== i
          ? button('This is my stage now', () => {
              prefs.pathStage = i;
              ctx.persist();
              show(page);
              ctx.say(`Your stage is now stage ${i + 1}: ${s.title}.`);
            }, { icon: icons.check, cls: 'small' })
          : null,
        next
          ? button('Next stage', () => {
              prefs.pathStage = i + 1;
              ctx.persist();
              show({ kind: 'stage', index: i + 1 });
            }, { icon: icons.next, cls: 'small' })
          : button(PATH_CLOSING.title, () => show({ kind: 'closing' }), { icon: icons.next, cls: 'small' }),
      ),
    ].filter((x): x is HTMLElement => x !== null);
  }

  function worksheetPage(id: number | null): HTMLElement[] {
    let w = prefs.worksheets.find((x) => x.id === id) ?? null;
    const newSheet = () => {
      const sheet: Worksheet = { id: Date.now(), created: Date.now(), artist: '', painting: '', focus: [], before: [], after: [] };
      prefs.worksheets.unshift(sheet);
      ctx.persist();
      show({ kind: 'worksheet', id: sheet.id });
    };
    const saved = h(
      'div',
      { class: 'row worksheet-list' },
      ...prefs.worksheets.map((x) => {
        const b = button(x.painting || x.artist || 'Untitled', () => show({ kind: 'worksheet', id: x.id }), { cls: `small${x.id === w?.id ? ' primary' : ''}` });
        return b;
      }),
      button('New worksheet', newSheet, { icon: icons.plus, cls: 'small' }),
    );
    const head = [
      h('h3', {}, 'Master study worksheet'),
      h('p', { class: 'summary' }, h('b', {}, 'Answer the questions before and after each master study. The answers are where you learn the most.')),
      saved,
    ];
    if (!w) return [...head, h('p', { class: 'hint' }, 'Click "New worksheet" to start. The app saves your answers on this device while you type.')];
    const sheet = w;
    const save = () => ctx.persist();
    const field = (label: string, value: string, set: (v: string) => void) => {
      const id = `ws-${label.replace(/\W+/g, '-').toLowerCase()}`;
      const input = h('input', { type: 'text', id, value });
      input.addEventListener('input', () => {
        set(input.value);
        save();
      });
      return h('div', { class: 'field' }, h('label', { class: 'field-label', for: id }, label), input);
    };
    const area = (q: string, i: number, list: string[]) => {
      const id = `ws-${list === sheet.before ? 'b' : 'a'}${i}`;
      const ta = h('textarea', { id, rows: 2 });
      ta.value = list[i] ?? '';
      ta.addEventListener('input', () => {
        list[i] = ta.value;
        save();
      });
      return h('div', { class: 'field' }, h('label', { class: 'field-label', for: id }, q), ta);
    };
    const focus = h(
      'div',
      { class: 'row' },
      ...WORKSHEET_FOCUS.map((f) => {
        const id = `ws-focus-${f.replace(/\W+/g, '-').toLowerCase()}`;
        const box = h('input', { type: 'checkbox', id, checked: sheet.focus.includes(f) });
        box.addEventListener('change', () => {
          sheet.focus = box.checked ? [...sheet.focus, f] : sheet.focus.filter((x) => x !== f);
          save();
        });
        return h('label', { class: 'path-tick', for: id }, box, h('span', {}, f));
      }),
    );
    return [
      ...head,
      field('Artist', sheet.artist, (v) => (sheet.artist = v)),
      field('Painting', sheet.painting, (v) => (sheet.painting = v)),
      h('h4', {}, 'My focus (choose 1)'),
      focus,
      h('h4', {}, 'Before you paint'),
      ...WORKSHEET_BEFORE.map((q, i) => area(q, i, sheet.before)),
      h('p', { class: 'tip' }, 'Now draw a small value thumbnail. Use the Values view with 3 tones.'),
      h('h4', {}, 'After you paint'),
      ...WORKSHEET_AFTER.map((q, i) => area(q, i, sheet.after)),
      h(
        'div',
        { class: 'row' },
        button('Download (text file)', () => {
          const name = (sheet.painting || 'master-study').replace(/[^\w-]+/g, '-').toLowerCase();
          downloadBlob(new Blob([worksheetText(sheet)], { type: 'text/markdown' }), `${name}.md`);
        }, { icon: icons.download, cls: 'small' }),
        button('Delete', () => {
          if (!confirm('Delete this worksheet? You cannot undo this.')) return;
          prefs.worksheets = prefs.worksheets.filter((x) => x.id !== sheet.id);
          ctx.persist();
          w = null;
          show({ kind: 'worksheet', id: prefs.worksheets[0]?.id ?? null });
        }, { icon: icons.trash, cls: 'small quiet' }),
      ),
    ];
  }

  function closingPage(): (HTMLElement | null)[] {
    return [
      h('h3', {}, PATH_CLOSING.title),
      h('p', { class: 'path-formula' }, PATH_CLOSING.formula),
      figure('closing'),
      ...PATH_CLOSING.text.map((t) => h('p', {}, t)),
      h('p', { class: 'hint small' }, PATH_CREDIT),
    ];
  }

  function show(p: Page): void {
    page = p;
    const parts = p.kind === 'intro' ? introPage() : p.kind === 'stage' ? stagePage(p.index) : p.kind === 'worksheet' ? worksheetPage(p.id) : closingPage();
    article.replaceChildren(...parts.filter((x): x is HTMLElement => x !== null));
    article.scrollTop = 0;
    renderList();
  }

  return {
    element: h('div', { class: 'learn' }, list, article),
    render(): void {
      show(page);
    },
  };
}
