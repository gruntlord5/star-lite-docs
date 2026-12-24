/**
 * Portable Text as the Markdown editor's text, and back. Markdown can't hold
 * everything a block can (underline, alignment, link settings, media
 * references), so a save is merged into the stored content: only the blocks
 * whose Markdown changed are converted.
 */
import { markdownToPortableText, portableTextToMarkdown } from 'emdash/client';
import { mergeRun, type Block } from './blocks';

const encode = (text: string) =>
  btoa(Array.from(new TextEncoder().encode(text), (byte) => String.fromCharCode(byte)).join(''));

function decode(base64: string): string {
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)));
  } catch {
    return '';
  }
}

/** A diagram as it's written in the Markdown text. */
export function diagramMarkdown(svg: string, xml: string): string {
  return `<!--drawio${xml ? ` xml="${encode(xml)}"` : ''}-->${svg ? `\n${svg}\n` : ''}<!--/drawio-->`;
}

const textBlock = (text: string): Block => ({
  _type: 'block',
  style: 'normal',
  markDefs: [],
  children: [{ _type: 'span', text, marks: [] }],
});

export function toMarkdown(blocks: Block[]): string {
  return portableTextToMarkdown(
    blocks.map((block): any => {
      if (block._type === 'docs.image') {
        return textBlock(`![${block.alt || ''}](${block.src || ''})`);
      }
      if (block._type === 'docs.diagram') {
        return textBlock(diagramMarkdown(block.svg || '', block.xml || ''));
      }
      return block;
    }),
  );
}

const blockText = (block: Block): string =>
  (block.children ?? [])
    .map((child: any) => child.text || '')
    .join('')
    .trim();

/** Markdown as blocks, with diagrams as `docs.diagram`. */
function fromMarkdown(markdown: string): Block[] {
  const blocks = markdownToPortableText(markdown) as Block[];
  const result: Block[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (block._type !== 'block' || !block.children?.length) {
      result.push(block);
      continue;
    }
    const text = blockText(block);
    const whole = text.match(/^<!--drawio(?:\s+xml="([^"]*)")?-->([\s\S]*?)<!--\/drawio-->$/);
    if (whole) {
      result.push({ _type: 'docs.diagram', svg: whole[2].trim(), xml: decode(whole[1] || '') });
      continue;
    }
    const open = text.match(/^<!--drawio(?:\s+xml="([^"]*)")?-->$/);
    if (open) {
      const svg: string[] = [];
      while (++i < blocks.length) {
        const line = blockText(blocks[i]);
        if (line === '<!--/drawio-->') break;
        svg.push(line);
      }
      result.push({ _type: 'docs.diagram', svg: svg.join('\n'), xml: decode(open[1] || '') });
      continue;
    }
    result.push(block);
  }
  return result;
}

/** A block without its generated keys, so two conversions of the same text are equal. */
function identity(block: Block): string {
  const defs = new Map<string, string>();
  const collect = (value: any): void => {
    if (!value || typeof value !== 'object') return;
    for (const def of value.markDefs ?? []) {
      defs.set(def._key, JSON.stringify({ ...def, _key: undefined }));
    }
    Object.values(value).forEach(collect);
  };
  collect(block);
  return JSON.stringify(block, (key, value) => {
    if (key === '_key') return undefined;
    if (key === 'marks' && Array.isArray(value)) return value.map((mark) => defs.get(mark) ?? mark);
    return value;
  });
}

/** `stored` with the edit from `before` to `after`, two versions of its Markdown, applied. */
export function mergeMarkdown(stored: Block[], before: string, after: string): Block[] {
  const was = fromMarkdown(before);
  // How many blocks of the converted page each stored block became; an empty one leaves none.
  const counts = stored.map((block) => fromMarkdown(toMarkdown([block])).length);
  return mergeRun(stored, was, fromMarkdown(after), { counts, identity });
}
