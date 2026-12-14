/**
 * Convert inline markdown and component tags to HTML for use in block components.
 */
export function inlineMarkdownToHtml(text: string): string {
  return text
    // <Badge ... /> → badge span (styled by style/badges.css)
    .replace(/<Badge\s+([^>]*?)\s*\/>/g, (_match, attrs) => {
      const props = parseAttrs(attrs);
      const classes = ['sl-badge', props.variant || 'default', props.size || 'medium', props.class].filter(Boolean).join(' ');
      const style = props.style ? ` style="${props.style}"` : '';
      return `<span class="${classes}"${style}>${escapeHtml(props.text || '')}</span>`;
    })
    // <LinkCard ... /> → rendered link card HTML
    .replace(/<LinkCard\s+(.*?)\s*\/>/g, (_match, attrs) => {
      const props = parseAttrs(attrs);
      const target = props.target ? ` target="${props.target}"` : '';
      return `<div class="sl-link-card" style="display:grid;grid-template-columns:1fr auto;gap:0.5rem;border:1px solid var(--sl-color-gray-5);border-radius:0.5rem;padding:1rem;position:relative"><span style="display:flex;flex-direction:column;gap:0.5rem"><a href="${props.href || ''}"${target} style="text-decoration:none;color:var(--sl-color-white);font-weight:600;font-size:var(--sl-text-lg)">${props.title || ''}</a>${props.description ? `<span style="color:var(--sl-color-gray-3)">${props.description}</span>` : ''}</span></div>`;
    })
    // Strip <div> wrappers and component tags (they can't render from HTML)
    .replace(/<\/?div>/g, '')
    .replace(/<\w+\s+client:load[^/]*\/>/g, '')
    // Images first (before links, since ![...] contains [...])
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" />')
    // Links (before bold/italic, so [**bold**](url) works)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, linkText, url) =>
      `<a href="${url}">${inlineMarkdownToHtml(linkText)}</a>`)
    // Inline markdown
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/__(.+?)__/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/(?<!\w)_(.+?)_(?!\w)/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

/**
 * Convert block-level markdown content (multi-line) to HTML.
 * Handles paragraphs, bullet lists, and inline markdown within each line.
 */
function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function blockMarkdownToHtml(text: string): string {
  const lines = text.split('\n');
  const parts: string[] = [];
  let list: 'ul' | 'ol' | null = null;
  let para: string[] = [];
  let i = 0;

  const flushPara = () => {
    if (para.length) parts.push(`<p>${inlineMarkdownToHtml(para.join(' '))}</p>`);
    para = [];
  };
  const closeList = () => {
    if (list) parts.push(`</${list}>`);
    list = null;
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Code fence
    const fenceMatch = trimmed.match(/^(`{3,})(\w*)/);
    if (fenceMatch) {
      flushPara();
      closeList();
      const fence = fenceMatch[1];
      const lang = fenceMatch[2] || '';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence)) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      const langClass = lang ? ` class="language-${lang}"` : '';
      parts.push(`<pre${langClass}><code${langClass}>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
      continue;
    }

    if (!trimmed) {
      flushPara();
      closeList();
      i++;
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*]\s+(.*)/);
    const orderedMatch = trimmed.match(/^\d+\.\s+(.*)/);
    if (bulletMatch || orderedMatch) {
      flushPara();
      const tag = bulletMatch ? 'ul' : 'ol';
      if (list !== tag) {
        closeList();
        parts.push(`<${tag}>`);
        list = tag;
      }
      parts.push(`<li>${inlineMarkdownToHtml((bulletMatch ?? orderedMatch)![1])}</li>`);
      i++;
      continue;
    }

    closeList();
    para.push(trimmed);
    i++;
  }

  flushPara();
  closeList();
  return parts.join('\n');
}

/** Remove the indentation shared by every non-blank line. */
export function dedent(text: string): string {
  const lines = text.replace(/\t/g, '  ').split('\n');
  const indents = lines.filter((l) => l.trim()).map((l) => l.match(/^ */)![0].length);
  const min = indents.length ? Math.min(...indents) : 0;
  return lines.map((l) => l.slice(min)).join('\n');
}

function parseAttrs(str: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const regex = /(\w+)="([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(str)) !== null) {
    attrs[m[1]] = m[2];
  }
  return attrs;
}
