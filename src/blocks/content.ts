/**
 * Parses block content: markdown with fenced code and Starlight-style component
 * tags (`<Card>`, `<Tabs>`, `<Steps>`, …). Each tag becomes the node of the
 * matching block, so `BlockContent.astro` renders it with that block's component.
 */
import { dedent } from './inline-markdown';

export interface TabItem {
  label: string;
  icon?: string;
  content: string;
}

export interface BlockNode {
  _type: string;
  [field: string]: unknown;
}

export type ContentSegment =
  | { type: 'markdown'; text: string }
  | { type: 'code'; lang: string; meta: string; code: string }
  | { type: 'block'; node: BlockNode };

const COMPONENTS = new Set([
  'Aside',
  'Badge',
  'Card',
  'CardGrid',
  'Example',
  'FileTree',
  'Icon',
  'LinkButton',
  'LinkCard',
  'Steps',
  'Tabs',
]);

interface OpenTag {
  name: string;
  attrs: Record<string, string>;
  selfClosing: boolean;
  /** Text after the opening tag on its last line. */
  rest: string;
  /** Index of the line after the opening tag. */
  next: number;
}

/** Index of the `>` closing a tag, skipping quoted values and `{…}` expressions. */
function tagEnd(s: string): number {
  let quote = '';
  let braces = 0;
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (quote) {
      if (c === quote) quote = '';
    } else if (c === '"' || c === "'") quote = c;
    else if (c === '{') braces++;
    else if (c === '}') braces--;
    else if (c === '>' && braces === 0) return k;
  }
  return -1;
}

function parseAttrs(str: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const regex = /([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'))?/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(str)) !== null) attrs[m[1]] = m[2] ?? m[3] ?? 'true';
  return attrs;
}

/** Read an opening tag named in `names` at `lines[i]`; it may span several lines. */
function readOpenTag(lines: string[], i: number, names: Set<string>): OpenTag | null {
  const name = lines[i].trim().match(/^<([A-Z]\w*)/)?.[1];
  if (!name || !names.has(name)) return null;
  let text = lines[i].trim();
  let j = i;
  for (;;) {
    const end = tagEnd(text);
    if (end !== -1) {
      let inner = text.slice(name.length + 1, end).trim();
      const selfClosing = inner.endsWith('/');
      if (selfClosing) inner = inner.slice(0, -1);
      return { name, attrs: parseAttrs(inner), selfClosing, rest: text.slice(end + 1), next: j + 1 };
    }
    if (++j >= lines.length) return null;
    text += ' ' + lines[j].trim();
  }
}

/** Read the body of `open` up to its matching closing tag. */
function readBody(lines: string[], open: OpenTag): { body: string; next: number } {
  if (open.selfClosing) return { body: '', next: open.next };
  const close = `</${open.name}>`;
  const sameLine = open.rest.indexOf(close);
  if (sameLine !== -1) return { body: open.rest.slice(0, sameLine), next: open.next };
  const body: string[] = open.rest.trim() ? [open.rest] : [];
  const opener = new RegExp(`^<${open.name}[\\s>]`);
  let depth = 1;
  let i = open.next;
  while (i < lines.length) {
    const t = lines[i].trim();
    if (opener.test(t) && !t.endsWith('/>') && !t.includes(close)) depth++;
    if (t === close && --depth === 0) break;
    body.push(lines[i]);
    i++;
  }
  return { body: body.join('\n'), next: i + 1 };
}

const text = (body: string) => dedent(body).trim();
const optional = (attrs: Record<string, string>, keys: string[]) =>
  Object.fromEntries(keys.filter((k) => attrs[k]).map((k) => [k, attrs[k]]));

function parseTabItems(body: string): TabItem[] {
  const lines = body.split('\n');
  const tabs: TabItem[] = [];
  let i = 0;
  while (i < lines.length) {
    const open = readOpenTag(lines, i, new Set(['TabItem']));
    if (!open) {
      i++;
      continue;
    }
    const item = readBody(lines, open);
    tabs.push({ label: open.attrs.label ?? '', ...optional(open.attrs, ['icon']), content: text(item.body) });
    i = item.next;
  }
  return tabs;
}

/** Each top-level numbered item is a step; the indented lines under it belong to it. */
function parseSteps(body: string): { content: string }[] {
  const steps: { content: string }[] = [];
  let current: { first: string; rest: string[] } | null = null;
  const finish = () => {
    if (current) steps.push({ content: [current.first, dedent(current.rest.join('\n'))].join('\n').trim() });
  };
  for (const line of dedent(body).split('\n')) {
    const item = line.match(/^\d+\.\s+(.+)/);
    if (item) {
      finish();
      current = { first: item[1], rest: [] };
    } else if (current) current.rest.push(line);
  }
  finish();
  return steps;
}

function parseCards(body: string): Record<string, string>[] {
  const lines = body.split('\n');
  const cards: Record<string, string>[] = [];
  let i = 0;
  while (i < lines.length) {
    const open = readOpenTag(lines, i, new Set(['Card', 'LinkCard']));
    if (!open) {
      i++;
      continue;
    }
    const card = readBody(lines, open);
    cards.push(
      open.name === 'Card'
        ? { title: open.attrs.title ?? '', ...optional(open.attrs, ['icon', 'color']), content: text(card.body) }
        : { title: open.attrs.title ?? '', ...optional(open.attrs, ['href', 'description', 'target']) },
    );
    i = card.next;
  }
  return cards;
}

function toNode(name: string, a: Record<string, string>, body: string): BlockNode {
  switch (name) {
    case 'Aside':
      return { _type: 'star-lite.aside', type: a.type || 'note', ...optional(a, ['title', 'icon']), content: text(body) };
    case 'Badge':
      return { _type: 'star-lite.badge', text: a.text ?? '', ...optional(a, ['variant', 'size', 'class', 'style']) };
    case 'Card':
      return { _type: 'star-lite.card', title: a.title ?? '', ...optional(a, ['icon', 'color']), content: text(body) };
    case 'CardGrid':
      return { _type: 'star-lite.cardGrid', cardsJson: JSON.stringify(parseCards(body)), ...(a.stagger && { stagger: 'true' }) };
    case 'Example':
      return { _type: 'star-lite.example', code: text(body), ...optional(a, ['lang']) };
    case 'FileTree':
      return { _type: 'star-lite.fileTree', tree: text(body) };
    case 'Icon':
      return { _type: 'star-lite.icon', name: a.name ?? '', ...optional(a, ['label', 'color', 'size', 'class']) };
    case 'LinkButton':
      return { _type: 'star-lite.linkButton', text: text(body).replace(/\s+/g, ' '), href: a.href ?? '', ...optional(a, ['icon', 'iconPlacement', 'variant']) };
    case 'LinkCard':
      return { _type: 'star-lite.linkCard', title: a.title ?? '', href: a.href ?? '', ...optional(a, ['description', 'target']) };
    case 'Steps':
      return { _type: 'star-lite.steps', stepsJson: JSON.stringify(parseSteps(body)), ...optional(a, ['start']) };
    default:
      return { _type: 'star-lite.tabs', tabsJson: JSON.stringify(parseTabItems(body)), ...optional(a, ['syncKey']) };
  }
}

/** Parse the component tag starting at `lines[i]`, or return null when the line is not one. */
export function parseComponent(lines: string[], i: number): { node: BlockNode; next: number } | null {
  const open = readOpenTag(lines, i, COMPONENTS);
  if (!open) return null;
  const { body, next } = readBody(lines, open);
  return { node: toNode(open.name, open.attrs, body), next };
}

/** Split block content into markdown, fenced code, and component segments. */
export function splitContent(content: string): ContentSegment[] {
  const lines = dedent(content).split('\n');
  const segments: ContentSegment[] = [];
  let markdown: string[] = [];
  const flush = () => {
    if (markdown.join('').trim()) segments.push({ type: 'markdown', text: markdown.join('\n') });
    markdown = [];
  };

  let i = 0;
  while (i < lines.length) {
    const fence = lines[i].trim().match(/^(`{3,})(\S*)\s*(.*)$/);
    if (fence) {
      flush();
      const codeLines: string[] = [];
      const indent = lines[i].match(/^ */)![0].length;
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) {
        codeLines.push(lines[i].slice(Math.min(indent, lines[i].match(/^ */)![0].length)));
        i++;
      }
      i++;
      segments.push({ type: 'code', lang: fence[2] || 'text', meta: fence[3], code: codeLines.join('\n') });
      continue;
    }

    const component = parseComponent(lines, i);
    if (component) {
      flush();
      segments.push({ type: 'block', node: component.node });
      i = component.next;
      continue;
    }

    markdown.push(lines[i]);
    i++;
  }
  flush();
  return segments;
}

/** True when content is plain markdown, so it can be edited in place as text. */
export function isPlainContent(content: string): boolean {
  return splitContent(content).every((s) => s.type === 'markdown');
}
