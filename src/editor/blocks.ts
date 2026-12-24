/**
 * Turns on-page edits back into the stored content. Only edited blocks are
 * rewritten; every other stored block is returned as it was.
 */

export type Block = Record<string, any>;

export interface EditedBlock {
  /** `[start, end)` indexes of the stored blocks this one stands for (../preprocess.ts `_range`). */
  range: [number, number];
  type: string;
  before: Block;
  after: Block;
}

const DECORATORS: Record<string, string> = {
  STRONG: 'strong',
  B: 'strong',
  EM: 'em',
  I: 'em',
  CODE: 'code',
  U: 'underline',
  S: 'strikethrough',
  DEL: 'strikethrough',
};

/** `docs.html` labels whose HTML is Portable Text blocks. */
export const TEXT_LABELS = new Set(['Heading', 'Paragraph', 'Blockquote', 'List']);

const newKey = () => Math.random().toString(36).slice(2, 14);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Parse HTML without loading or running anything in it. */
export function parseHtml(html: string): DocumentFragment {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content;
}

function inlineContent(nodes: Node[]): { children: Block[]; markDefs: Block[] } {
  const children: Block[] = [];
  const markDefs: Block[] = [];
  let endsWithBreak = false;

  const push = (text: string, marks: string[]) => {
    const last = children[children.length - 1];
    if (last && same(last.marks, marks)) last.text += text;
    else children.push({ _type: 'span', text, marks });
  };

  const define = (def: Block): string => {
    const known = markDefs.find((d) => same(d, def));
    if (known) return known._key;
    let key = def._key;
    if (!key || markDefs.some((d) => d._key === key)) {
      let n = markDefs.length;
      while (markDefs.some((d) => d._key === `lk${n}`)) n++;
      key = `lk${n}`;
    }
    markDefs.push({ ...def, _key: key });
    return key;
  };

  const walk = (node: Node, marks: string[]) => {
    if (node.nodeType === Node.TEXT_NODE) {
      if (!node.textContent) return;
      push(node.textContent, marks);
      endsWithBreak = false;
      return;
    }
    if (!(node instanceof Element)) return;
    if (node.tagName === 'BR') {
      push('\n', marks);
      endsWithBreak = true;
      return;
    }
    let mark = DECORATORS[node.tagName] ?? node.getAttribute('data-sl-mark');
    const def = node.getAttribute('data-sl-def');
    if (def) mark = define(JSON.parse(def));
    else if (node.tagName === 'A') {
      mark = define({ _type: 'link', href: node.getAttribute('href') || '' });
    }
    const inner = mark && !marks.includes(mark) ? [...marks, mark] : marks;
    node.childNodes.forEach((child) => walk(child, inner));
  };
  nodes.forEach((node) => walk(node, []));

  // A browser ends an edited line with a <br> that isn't part of its text.
  if (endsWithBreak) {
    const last = children[children.length - 1];
    last.text = last.text.slice(0, -1);
    if (!last.text) children.pop();
  }
  if (!children.length) children.push({ _type: 'span', text: '', marks: [] });
  return { children, markDefs };
}

export function htmlToBlocks(html: string): Block[] {
  const blocks: Block[] = [];
  const add = (nodes: Iterable<Node>, style: string, list?: { listItem: string; level: number }) =>
    blocks.push({ _type: 'block', style, ...list, ...inlineContent([...nodes]) });

  const list = (parent: Element, level: number) => {
    for (const item of parent.children) {
      if (item.tagName === 'UL' || item.tagName === 'OL') {
        list(item, level + 1);
        continue;
      }
      const nested = [...item.children].filter((c) => c.tagName === 'UL' || c.tagName === 'OL');
      const own = [...item.childNodes].filter((n) => !nested.includes(n as Element));
      add(own, 'normal', { listItem: parent.tagName === 'OL' ? 'number' : 'bullet', level });
      nested.forEach((n) => list(n, level + 1));
    }
  };

  const flow = (parent: ParentNode & Node, style: string) => {
    let run: Node[] = [];
    const flush = () => {
      if (run.some((n) => n.textContent?.trim())) add(run, style);
      run = [];
    };
    for (const node of [...parent.childNodes]) {
      const tag = node instanceof Element ? node.tagName : '';
      const block = /^(UL|OL|H[1-6]|BLOCKQUOTE|P|DIV)$/.test(tag);
      if (!block) {
        run.push(node);
        continue;
      }
      flush();
      const el = node as Element;
      if (tag === 'UL' || tag === 'OL') list(el, 1);
      else if (tag === 'P') add(el.childNodes, style);
      else if (tag === 'BLOCKQUOTE') flow(el, 'blockquote');
      else if (tag === 'DIV') flow(el, style);
      else add(el.childNodes, tag.toLowerCase());
    }
    flush();
  };
  flow(parseHtml(html), 'normal');
  return blocks;
}

/** The blocks to store for one block's props. */
function toBlocks(type: string, props: Block): Block[] {
  const { _range, ...block } = props;
  block._type = type;
  if (type !== 'docs.html') return [block];
  if (TEXT_LABELS.has(block._label)) return htmlToBlocks(block.html || '');
  if (block._label === 'Divider') {
    const content = parseHtml(block.html || '');
    if (content.querySelector('hr') && !content.textContent?.trim()) {
      return [
        {
          _type: 'block',
          style: 'normal',
          children: [{ _type: 'span', text: '---', marks: [] }],
          markDefs: [],
        },
      ];
    }
  }
  return [block];
}

/** `stored` with the fields that differ between `before` and `after`. */
function patch(stored: Block, before: Block, after: Block): Block {
  const result = { ...stored };
  for (const key in after) if (!same(before[key], after[key])) result[key] = after[key];
  return result;
}

/** Replace edited blocks: field by field where they pair up, else as new blocks. */
function replaceBlocks(stored: Block[], before: Block[], after: Block[]): Block[] {
  const paired = stored.length === before.length && before.length === after.length;
  return after.map((block, n) =>
    paired && stored[n]._type === before[n]._type && stored[n]._type === block._type
      ? patch(stored[n], before[n], block)
      : { ...block, _key: stored[n]?._key ?? newKey() },
  );
}

/**
 * Replace the edited run of `stored`, whose blocks convert to `before`, with
 * `after`. Unchanged blocks keep their stored one; what lies between two of
 * them was edited, added or removed.
 */
function mergeRun(stored: Block[], before: Block[], after: Block[]): Block[] {
  if (before.length !== stored.length) return replaceBlocks(stored, before, after);

  let tail = 0;
  while (
    tail < Math.min(before.length, after.length) &&
    same(before[before.length - 1 - tail], after[after.length - 1 - tail])
  )
    tail++;
  const beforeEnd = before.length - tail;
  const afterEnd = after.length - tail;

  const merged: Block[] = [];
  let was = 0;
  let now = 0;
  const between = (wasEnd: number, nowEnd: number) =>
    merged.push(
      ...replaceBlocks(
        stored.slice(was, wasEnd),
        before.slice(was, wasEnd),
        after.slice(now, nowEnd),
      ),
    );
  for (let n = 0; n < afterEnd; n++) {
    const at = before.findIndex((b, i) => i >= was && i < beforeEnd && same(b, after[n]));
    if (at === -1) continue;
    between(at, n);
    merged.push(stored[at]);
    was = at + 1;
    now = n + 1;
  }
  between(beforeEnd, afterEnd);
  return [...merged, ...stored.slice(beforeEnd)];
}

/** The stored content with `edits` (every editable block on the page) applied. */
export function mergeContent(stored: Block[], edits: EditedBlock[]): Block[] {
  const runs = new Map<number, EditedBlock[]>();
  for (const edit of edits) runs.set(edit.range[0], [...(runs.get(edit.range[0]) ?? []), edit]);

  const content: Block[] = [];
  let at = 0;
  for (const [start, run] of [...runs].sort(([a], [b]) => a - b)) {
    if (run.every((edit) => same(edit.before, edit.after))) continue;
    const end = run[0].range[1];
    content.push(
      ...stored.slice(at, start),
      ...mergeRun(
        stored.slice(start, end),
        run.flatMap((edit) => toBlocks(edit.type, edit.before)),
        run.flatMap((edit) => toBlocks(edit.type, edit.after)),
      ),
    );
    at = end;
  }
  return [...content, ...stored.slice(at)];
}
