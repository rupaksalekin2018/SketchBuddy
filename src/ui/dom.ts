/** Small helpers to make page elements and form controls. */

type Attrs = Record<string, string | number | boolean | undefined | null | EventListener>;
type Child = Node | string | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2), value as EventListener);
    else if (key === 'class') el.className = String(value);
    else if (key === 'html') el.innerHTML = String(value);
    else if (value === true) el.setAttribute(key, '');
    else el.setAttribute(key, String(value));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

export function $(selector: string): HTMLElement {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
}

let uid = 0;
export const nextId = (prefix: string) => `${prefix}-${++uid}`;

/** A section with a title and a one-line hint. */
export function section(title: string, hint: string | null, ...children: Child[]): HTMLElement {
  return h('section', { class: 'group' }, h('h3', {}, title), hint ? h('p', { class: 'hint' }, hint) : null, ...children);
}

/** Extra options that start closed ("More options"). */
export function more(label: string, ...children: Child[]): HTMLDetailsElement {
  return h('details', { class: 'more' }, h('summary', {}, label), ...children);
}

export interface SliderOptions {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  format?: (v: number) => string;
  hint?: string;
  onInput: (v: number) => void;
}

export interface Control<T> {
  el: HTMLElement;
  set(v: T): void;
}

export function slider(o: SliderOptions): Control<number> {
  const id = nextId('range');
  const fmt = o.format ?? ((v: number) => String(v));
  const out = h('output', { for: id }, fmt(o.value));
  const input = h('input', { type: 'range', id, min: o.min, max: o.max, step: o.step ?? 1, value: o.value });
  input.addEventListener('input', () => {
    const v = Number(input.value);
    out.textContent = fmt(v);
    o.onInput(v);
  });
  const el = h('div', { class: 'field slider' }, h('label', { for: id }, h('span', {}, o.label), out), input, o.hint ? h('p', { class: 'hint' }, o.hint) : null);
  return {
    el,
    set(v: number) {
      input.value = String(v);
      out.textContent = fmt(v);
    },
  };
}

export function toggle(label: string, value: boolean, onChange: (v: boolean) => void, hint?: string): Control<boolean> {
  const id = nextId('switch');
  const input = h('input', { type: 'checkbox', id, role: 'switch', checked: value });
  input.addEventListener('change', () => onChange(input.checked));
  const el = h('div', { class: 'field toggle' }, h('label', { for: id }, input, h('span', { class: 'track', 'aria-hidden': 'true' }), h('span', {}, label)), hint ? h('p', { class: 'hint' }, hint) : null);
  return {
    el,
    set(v: boolean) {
      input.checked = v;
    },
  };
}

export interface Choice<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

/** A row of buttons. Only one is selected (like radio buttons). */
export function segmented<const T extends string>(label: string, choices: Choice<T>[], value: T, onChange: (v: T) => void, cls = ''): Control<T> {
  const buttons = new Map<T, HTMLButtonElement>();
  const row = h('div', { class: `segmented ${cls}`, role: 'radiogroup', 'aria-label': label });
  const select = (v: T) => {
    for (const [k, b] of buttons) {
      b.setAttribute('aria-checked', String(k === v));
      b.tabIndex = k === v ? 0 : -1;
    }
  };
  for (const c of choices) {
    const b = h(
      'button',
      { type: 'button', role: 'radio', class: 'seg', title: c.hint ?? null },
      h('span', { class: 'seg-label' }, c.label),
      c.hint && cls.includes('cards') ? h('span', { class: 'seg-hint' }, c.hint) : null,
    );
    b.addEventListener('click', () => {
      select(c.value);
      onChange(c.value);
    });
    b.addEventListener('keydown', (e) => {
      const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
      if (!keys.includes(e.key)) return;
      e.preventDefault();
      const list = [...buttons.keys()];
      const i = list.indexOf(c.value);
      const next = list[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length];
      buttons.get(next)?.focus();
      buttons.get(next)?.click();
    });
    buttons.set(c.value, b);
    row.append(b);
  }
  select(value);
  const el = h('div', { class: 'field' }, h('span', { class: 'field-label' }, label), row);
  return { el, set: select };
}

export function button(label: string, onClick: () => void, opts: { icon?: string; cls?: string; title?: string } = {}): HTMLButtonElement {
  const b = h('button', { type: 'button', class: `btn ${opts.cls ?? ''}`, title: opts.title ?? null });
  if (opts.icon) b.insertAdjacentHTML('beforeend', opts.icon);
  b.append(h('span', {}, label));
  b.addEventListener('click', onClick);
  return b;
}
