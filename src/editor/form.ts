/** The form behind a block's Edit button: one input per prop, or per line of text. */
import { parseHtml, TEXT_LABELS, type Block } from './blocks';

const INPUT =
  'width:100%;padding:4px 8px;font-size:12px;border:1px solid #cbd5e1;border-radius:4px;background:transparent;font-family:inherit;';
const LABEL = 'display:block;font-size:11px;font-weight:600;margin-bottom:2px;color:#64748b;';
const ROW_INPUT =
  'flex:1;min-width:0;padding:3px 6px;font-size:11px;border:1px solid #cbd5e1;border-radius:3px;background:transparent;';

type Field = (props: Block) => void;

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  style: string,
  text = '',
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.style.cssText = style;
  if (text) el.textContent = text;
  return el;
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');

function textOf(nodes: Iterable<Node>): string {
  const holder = document.createElement('div');
  for (const node of nodes) holder.append(node.cloneNode(true));
  holder.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
  return holder.textContent ?? '';
}

function serialize(content: DocumentFragment): string {
  const holder = document.createElement('div');
  holder.append(content.cloneNode(true));
  return holder.innerHTML;
}

function labelled(form: HTMLElement, name: string, input: HTMLElement): void {
  const field = element('div', 'margin-bottom:6px;');
  field.append(element('label', LABEL, name), input);
  form.append(field);
}

function textInput(value: string): HTMLInputElement | HTMLTextAreaElement {
  const lines = value.split('\n').length;
  const input =
    value.length > 80 || lines > 1 ? element('textarea', INPUT) : element('input', INPUT);
  if (input instanceof HTMLTextAreaElement) input.rows = Math.max(3, Math.min(lines + 1, 12));
  input.value = value;
  return input;
}

/** Paragraphs, headings and quotes. A line of text that isn't changed keeps its marks. */
function textField(form: HTMLElement, props: Block): Field {
  const selector = props._label === 'Heading' ? 'h1,h2,h3,h4,h5,h6' : 'p';
  const units = (content: DocumentFragment) => [...content.querySelectorAll(selector)];
  const before = units(parseHtml(props.html || '')).map((el) => textOf(el.childNodes));
  const input = textInput(before.join('\n\n'));
  const initial = input.value;
  labelled(form, 'text', input);

  let level: HTMLInputElement | undefined;
  if (props._label === 'Heading') {
    level = element('input', INPUT);
    level.type = 'number';
    level.min = '1';
    level.max = '6';
    level.value = String(props.level || 2);
    labelled(form, 'level', level);
  }

  return (next) => {
    const content = parseHtml(props.html || '');
    if (input.value !== initial) {
      const els = units(content);
      const lines = props._label === 'Heading' ? [input.value] : input.value.split('\n\n');
      if (lines.length === els.length) {
        els.forEach((el, n) => {
          if (lines[n] !== before[n]) el.innerHTML = escapeHtml(lines[n]);
        });
      } else {
        const quote = props._label === 'Blockquote';
        const unused = els.map((el, n) => ({ el, text: before[n] }));
        const blocks = lines.map((line) => {
          const at = unused.findIndex((unit) => unit.text === line);
          if (at !== -1) {
            const { el } = unused.splice(at, 1)[0];
            return quote ? el : (el.closest('blockquote') ?? el);
          }
          const p = document.createElement('p');
          p.innerHTML = escapeHtml(line);
          return p;
        });
        if (quote) {
          const holder = document.createElement('blockquote');
          holder.append(...blocks);
          content.replaceChildren(holder);
        } else content.replaceChildren(...blocks);
      }
    }
    const heading = level && units(content)[0];
    if (level && heading) {
      const depth = Math.min(6, Math.max(1, Number(level.value) || 2));
      const el = document.createElement(`h${depth}`);
      el.id = (heading.textContent ?? '')
        .toLowerCase()
        .replace(/[^\w]+/g, '-')
        .replace(/(^-|-$)/g, '');
      el.append(...heading.childNodes);
      heading.replaceWith(el);
      next.level = depth;
    }
    next.html = serialize(content);
  };
}

/** One input per list item. An item whose text isn't changed keeps its marks. */
function listField(form: HTMLElement, props: Block): Field {
  const isList = (node: Node) => node instanceof Element && /^(UL|OL)$/.test(node.tagName);
  const own = (item: Element) => [...item.childNodes].filter((node) => !isList(node));
  const inputs = [...parseHtml(props.html || '').querySelectorAll('li')].map((item) => {
    let depth = 0;
    for (let el = item.parentElement; el; el = el.parentElement) if (isList(el)) depth++;
    const siblings = [...(item.parentElement?.children ?? [])];
    const bullet = item.parentElement?.tagName === 'OL' ? `${siblings.indexOf(item) + 1}.` : '•';
    const row = element('div', 'display:flex;align-items:center;gap:4px;margin-bottom:4px;');
    const input = element('input', `${INPUT}flex:1;`);
    input.value = textOf(own(item));
    row.append(
      element(
        'span',
        'flex:0 0 auto;font-size:12px;color:#64748b;user-select:none;',
        '  '.repeat(Math.max(0, depth - 1)) + bullet,
      ),
      input,
    );
    form.append(row);
    return { input, initial: input.value };
  });

  return (next) => {
    const content = parseHtml(props.html || '');
    content.querySelectorAll('li').forEach((item, n) => {
      const { input, initial } = inputs[n];
      if (input.value === initial) return;
      own(item).forEach((node) => node.remove());
      item.prepend(input.value);
    });
    next.html = serialize(content);
  };
}

/** A JSON array prop (`featuresJson`) as rows that can be added and removed. */
function arrayField(form: HTMLElement, key: string, items: any[]): Field {
  const label = element('label', LABEL);
  const rows = element('div', '');
  const initial = JSON.stringify(items);

  const cell = (value: unknown, set: (value: string) => void, placeholder = '') => {
    const input = element('input', ROW_INPUT);
    input.value =
      typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value ?? '');
    input.placeholder = placeholder;
    input.addEventListener('input', () => set(input.value));
    return input;
  };
  /** Text typed for a value that was a number, a boolean or JSON, as that type again. */
  const typed = (text: string, was: unknown) => {
    if (typeof was === 'string' || was == null) return text;
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  };

  const render = () => {
    label.textContent = `${key.replace(/Json$/, '')} (${items.length})`;
    rows.replaceChildren(
      ...items.map((item, n) => {
        const row = element('div', 'display:flex;gap:4px;margin-bottom:4px;align-items:center;');
        if (typeof item === 'object' && item !== null && !Array.isArray(item)) {
          for (const [name, was] of Object.entries(item)) {
            row.append(cell(was, (value) => (item[name] = typed(value, was)), name));
          }
        } else row.append(cell(item, (value) => (items[n] = typed(value, item))));
        const remove = element(
          'button',
          'padding:2px 6px;font-size:14px;background:transparent;border:1px solid #e2e8f0;border-radius:3px;cursor:pointer;color:#ef4444;',
          '×',
        );
        remove.type = 'button';
        remove.addEventListener('click', () => {
          items.splice(n, 1);
          render();
        });
        row.append(remove);
        return row;
      }),
    );
  };

  const add = element(
    'button',
    'padding:2px 10px;font-size:11px;background:transparent;border:1px solid #cbd5e1;border-radius:3px;cursor:pointer;margin-top:2px;',
    '+ Add',
  );
  add.type = 'button';
  add.addEventListener('click', () => {
    const first = items[0];
    items.push(
      typeof first === 'object' && first !== null && !Array.isArray(first)
        ? Object.fromEntries(Object.keys(first).map((name) => [name, '']))
        : '',
    );
    render();
  });

  render();
  const field = element('div', 'margin-bottom:8px;');
  field.append(label, rows, add);
  form.append(field);
  return (next) => {
    const value = JSON.stringify(items);
    if (value !== initial) next[key] = value;
  };
}

function propField(form: HTMLElement, key: string, value: unknown): Field {
  if (typeof value === 'boolean') {
    const input = element('input', '');
    input.type = 'checkbox';
    input.checked = value;
    labelled(form, key, input);
    return (next) => {
      next[key] = input.checked;
    };
  }
  const input = textInput(typeof value === 'string' ? value : JSON.stringify(value));
  if (typeof value === 'number') input.setAttribute('type', 'number');
  const initial = input.value;
  labelled(form, key, input);
  return (next) => {
    if (input.value === initial) return;
    if (typeof value === 'string') next[key] = input.value;
    else if (typeof value === 'number') next[key] = Number(input.value) || 0;
    else {
      try {
        next[key] = JSON.parse(input.value);
      } catch {
        next[key] = input.value;
      }
    }
  };
}

function parseArray(key: string, value: unknown): any[] | null {
  if (typeof value !== 'string' || !key.endsWith('Json')) return null;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export interface BlockForm {
  el: HTMLElement;
  /** The block's props with the form's changes. */
  read(): Block;
}

export function createBlockForm(
  type: string,
  props: Block,
  options: { listFields: boolean; onSave: () => void; onCancel: () => void },
): BlockForm {
  const form = document.createElement('div');
  form.className = 'emdash-block-edit-form';
  form.contentEditable = 'false';
  // A block can be a link: using its form must not follow it.
  form.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (form.closest('a') && !(target instanceof HTMLInputElement && target.type === 'checkbox')) {
      e.preventDefault();
    }
  });
  const title = `Edit ${props._label || type.replace(/^[^.]+\./, '')}`;
  form.append(element('div', 'font-weight:600;font-size:13px;margin-bottom:8px;', title));

  const fields: Field[] = [];
  if (type === 'docs.html' && TEXT_LABELS.has(props._label)) {
    fields.push(props._label === 'List' ? listField(form, props) : textField(form, props));
  } else {
    for (const [key, value] of Object.entries(props)) {
      if (key.startsWith('_') || key === 'html' || key === 'items') continue;
      const items = options.listFields ? parseArray(key, value) : null;
      fields.push(items ? arrayField(form, key, items) : propField(form, key, value));
    }
  }

  const button = (text: string, style: string, run: () => void) => {
    const el = element('button', `padding:4px 16px;font-size:12px;border-radius:4px;cursor:pointer;${style}`, text);
    el.type = 'button';
    el.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      run();
    });
    return el;
  };
  const actions = element('div', 'display:flex;gap:8px;margin-top:8px;');
  actions.append(
    button('Save', 'background:#3b82f6;color:white;border:none;', options.onSave),
    button('Cancel', 'background:transparent;border:1px solid #cbd5e1;', options.onCancel),
  );
  form.append(actions);

  return {
    el: form,
    read() {
      const next = { ...props };
      fields.forEach((apply) => apply(next));
      return next;
    },
  };
}
