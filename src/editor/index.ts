/**
 * The on-page editor for a site that doesn't use the docs theme. For `.astro`
 * pages only: a config file can't import the components.
 *
 *   ---
 *   import { PortableText } from 'emdash/ui';
 *   import { Editor, editableBlocks, editorComponents } from 'star-lite-docs/editor';
 *   ---
 *   <div class="page-content">
 *     {isEditing
 *       ? <PortableText value={editableBlocks(content)} components={editorComponents} />
 *       : <PortableText value={content} />}
 *   </div>
 *   {isEditing && <Editor blocks={content} id={pageId} content=".page-content" listFields />}
 */
import DocsHtml from '../blocks/DocsHtml.astro';
import { preprocessBlocks } from '../preprocess';
import Editor from './Editor.astro';

export { Editor };

/** PortableText components the editable text blocks render with. */
export const editorComponents = { type: { 'docs.html': DocsHtml } };

/** The content with its text made editable; `blocks` is left as it is. */
export function editableBlocks(blocks: any[]): any[] {
  return preprocessBlocks([...blocks], { editable: true, conversions: false }).blocks;
}
