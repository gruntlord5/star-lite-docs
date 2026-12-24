/**
 * The parts of a block that are edited in place, marked in its component:
 *
 *   data-sl-edit="title"             the element's plain text (`html`: its HTML)
 *   data-sl-edit-html="content"      the element's HTML
 *   data-sl-edit-list="itemsJson"    an array of strings, one per <li>
 *   data-sl-edit-items="faqJson"     an array of objects, one per child element;
 *                                    `data-sl-key="<key>"` inside a child marks a
 *                                    key's text, or on a <ul>/<ol> its list
 *
 * An array prop can be an array or its JSON.
 */
import type { Block } from './blocks';

const CONTROLS = '.emdash-block-edit, .emdash-block-edit-form';
const MARKED = '[data-sl-edit], [data-sl-edit-html], [data-sl-edit-list], [data-sl-edit-items]';

export interface InlineField {
  prop: string;
  el: HTMLElement;
  /** The elements to make editable, and whether they take formatting. */
  hosts: Array<{ el: HTMLElement; rich: boolean }>;
  /** The prop's value from the page. */
  read(props: Block): unknown;
  /** Put a value into the page. */
  show(value: any): void;
}

const isList = (el: Element) => el.tagName === 'UL' || el.tagName === 'OL';

function content(el: HTMLElement): HTMLElement {
  const clone = el.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(CONTROLS).forEach((n) => n.remove());
  return clone;
}

/** Replace what `el` holds, leaving the editor's own controls in place. */
function replaceContent(el: HTMLElement, set: () => void): void {
  const controls = [...el.children].filter((child) => child.matches(CONTROLS));
  set();
  el.append(...controls);
}

/** One string per list item; text typed outside an item counts as one. */
const readList = (list: Element): string[] =>
  [...list.childNodes].map((node) => node.textContent?.trim() ?? '').filter(Boolean);

function showList(list: Element, items: string[]): void {
  const template = list.querySelector('li') ?? document.createElement('li');
  list.replaceChildren(
    ...items.map((text) => {
      const item = template.cloneNode() as Element;
      item.textContent = text;
      return item;
    }),
  );
}

function parseArray(value: unknown): any[] {
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(String(value));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** `items` in the form the prop had. */
const encodeArray = (items: unknown[], was: unknown) =>
  Array.isArray(was) ? items : JSON.stringify(items);

const keyed = (item: Element) => [...item.querySelectorAll<HTMLElement>('[data-sl-key]')];

function inlineField(el: HTMLElement): InlineField {
  const { slEdit, slEditHtml, slEditList, slEditItems } = el.dataset;
  if (slEditList) {
    return {
      prop: slEditList,
      el,
      hosts: [{ el, rich: true }],
      read: (props) => encodeArray(readList(el), props[slEditList]),
      show: (value) => showList(el, parseArray(value)),
    };
  }
  if (slEditItems) {
    return {
      prop: slEditItems,
      el,
      hosts: keyed(el).map((host) => ({ el: host, rich: isList(host) })),
      read(props) {
        const was = parseArray(props[slEditItems]);
        const items = [...el.children].map((child, n) => ({
          ...was[n],
          ...Object.fromEntries(
            keyed(child).map((host) => [
              host.dataset.slKey!,
              isList(host) ? readList(host) : (host.textContent ?? ''),
            ]),
          ),
        }));
        return encodeArray(items, props[slEditItems]);
      },
      show(value) {
        const items = parseArray(value);
        const template = el.firstElementChild;
        while (el.children.length > items.length) el.lastElementChild!.remove();
        while (template && el.children.length < items.length) el.append(template.cloneNode(true));
        items.forEach((item, n) => {
          if (!el.children[n]) return;
          for (const host of keyed(el.children[n])) {
            const part = item?.[host.dataset.slKey!];
            if (isList(host)) showList(host, parseArray(part));
            else host.textContent = String(part ?? '');
          }
        });
      },
    };
  }
  if (slEditHtml || slEdit === 'html') {
    return {
      prop: slEditHtml || 'html',
      el,
      hosts: [{ el, rich: true }],
      read: () => content(el).innerHTML,
      show: (value) => replaceContent(el, () => (el.innerHTML = value ?? '')),
    };
  }
  return {
    prop: slEdit!,
    el,
    hosts: [{ el, rich: false }],
    read: () => content(el).textContent ?? '',
    show: (value) => replaceContent(el, () => (el.textContent = value ?? '')),
  };
}

/** Every field a block has marked, on its wrapper or inside it. */
export function inlineFields(wrap: HTMLElement): InlineField[] {
  const marked = [...wrap.querySelectorAll<HTMLElement>(MARKED)];
  if (wrap.matches(MARKED)) marked.unshift(wrap);
  return marked.map(inlineField);
}
