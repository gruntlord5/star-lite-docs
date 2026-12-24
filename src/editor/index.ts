/**
 * The on-page editor for a site that doesn't use the docs theme. For `.astro`
 * pages only: a config file can't import the components.
 *
 *   ---
 *   import { PortableText } from 'emdash/ui';
 *   import { Editor, MarkdownEditor, editableBlocks, editorComponents } from 'star-lite-docs/editor';
 *   const asMarkdown = isEditing && Astro.url.searchParams.get('editor') === 'markdown';
 *   ---
 *   <div class="page-content">
 *     {asMarkdown
 *       ? <MarkdownEditor blocks={content} id={pageId} />
 *       : isEditing
 *         ? <PortableText value={editableBlocks(content)} components={editorComponents} />
 *         : <PortableText value={content} />}
 *   </div>
 *   {isEditing && !asMarkdown && (
 *     <Editor blocks={content} id={pageId} content=".page-content" listFields markdown />
 *   )}
 */
import DocsHtml from '../blocks/DocsHtml.astro';
import { preprocessBlocks } from '../preprocess';
import Editor from './Editor.astro';
import MarkdownEditor from './MarkdownEditor.astro';

export { Editor, MarkdownEditor };

/** PortableText components the editable text blocks render with. */
export const editorComponents = { type: { 'docs.html': DocsHtml } };

/** The content with its text made editable; `blocks` is left as it is. */
export function editableBlocks(blocks: any[]): any[] {
  return preprocessBlocks([...blocks], { editable: true, conversions: false }).blocks;
}
