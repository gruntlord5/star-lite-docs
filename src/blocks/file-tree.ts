/**
 * Convert a markdown list into the file-tree markup Starlight's `<FileTree>` renders.
 *
 * - Nested items, or a name ending in `/`, render as directories.
 * - `**name**` highlights an entry; text after the name is a comment.
 * - `` `name` `` escapes special characters; `...` or `…` is a placeholder.
 */
import { definitions } from '../file-tree-icons';
import { Icons, type IconName } from '../Icons';

interface TreeNode {
  name: string;
  comment: string;
  highlight: boolean;
  children: TreeNode[];
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function inlineHtml(s: string): string {
  return escapeHtml(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

function fileIconName(fileName: string): IconName {
  const files = definitions.files as Record<string, string>;
  const extensions = definitions.extensions as Record<string, string>;
  const partials = definitions.partials as Record<string, string>;
  if (files[fileName]) return files[fileName] as IconName;
  const firstDot = fileName.indexOf('.');
  if (firstDot !== -1) {
    let ext = fileName.slice(firstDot);
    while (ext) {
      if (extensions[ext]) return extensions[ext] as IconName;
      const next = ext.indexOf('.', 1);
      if (next === -1) break;
      ext = ext.slice(next);
    }
  }
  for (const [partial, icon] of Object.entries(partials)) {
    if (fileName.includes(partial)) return icon as IconName;
  }
  return 'seti:default';
}

const treeIcon = (name: IconName, label?: string) =>
  `<svg ${label ? `aria-label="${label}"` : 'aria-hidden="true"'} class="tree-icon" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">${Icons[name]}</svg>`;

function parse(markdown: string): TreeNode[] {
  const root: TreeNode = { name: '', comment: '', highlight: false, children: [] };
  const stack: { indent: number; node: TreeNode }[] = [{ indent: -1, node: root }];
  for (const line of markdown.split('\n')) {
    const m = line.match(/^(\s*)[-*]\s+(.*)$/);
    if (!m) continue;
    const indent = m[1].replace(/\t/g, '  ').length;
    const text = m[2].trim();
    const bold = text.match(/^\*\*(.+?)\*\*\s*(.*)$/);
    const quoted = text.match(/^`([^`]+)`\s*(.*)$/);
    let name: string;
    let comment: string;
    if (bold) {
      name = bold[1].replace(/^`(.*)`$/, '$1');
      comment = bold[2];
    } else if (quoted) {
      name = quoted[1];
      comment = quoted[2];
    } else {
      name = text.split(/\s+/)[0];
      comment = text.slice(name.length).trim();
    }
    const node: TreeNode = { name, comment, highlight: !!bold, children: [] };
    while (stack[stack.length - 1].indent >= indent) stack.pop();
    stack[stack.length - 1].node.children.push(node);
    stack.push({ indent, node });
  }
  return root.children;
}

function render(nodes: TreeNode[]): string {
  return (
    '<ul>' +
    nodes
      .map((n) => {
        if (n.name === '...' || n.name === '…') return '<li class="empty">…</li>';
        const isDir = n.name.endsWith('/') || n.children.length > 0;
        const name = n.name.replace(/\/$/, '');
        const icon = isDir ? treeIcon('seti:folder', 'Directory') : treeIcon(fileIconName(name));
        const label = `<span${n.highlight ? ' class="highlight"' : ''}>${icon}${escapeHtml(name)}</span>`;
        const comment = n.comment ? `<span class="comment">${inlineHtml(n.comment)}</span>` : '';
        const entry = `<span class="tree-entry">${label}${comment}</span>`;
        if (!isDir) return `<li class="file">${entry}</li>`;
        const inner = n.children.length ? render(n.children) : '<ul><li class="empty">…</li></ul>';
        return `<li class="directory"><details open><summary>${entry}</summary>${inner}</details></li>`;
      })
      .join('') +
    '</ul>'
  );
}

export function fileTreeToHtml(markdown: string): string {
  return render(parse(markdown));
}
