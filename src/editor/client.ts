/**
 * The on-page editor's browser side. Editor.astro renders its settings as a
 * JSON script (`data-sl-editor`); the blocks are the `.emdash-block-wrap`
 * elements inside the page's content element.
 */
import { openDrawio } from '../diagram/drawio-editor';
import { mergeContent, type Block, type EditedBlock } from './blocks';
import { createBlockForm, type BlockForm } from './form';

export interface EditorSettings {
  collection: string;
  id: string;
  field: string;
  /** Selector of the element the blocks are rendered in. */
  content: string;
  /** The stored content the page was rendered from. */
  blocks: Block[];
  diagrams: boolean;
  listFields: boolean;
}

const WRAP = '.emdash-block-wrap[data-block-props]';
const CONTROLS = '.emdash-block-edit, .emdash-block-edit-form';

/** EmDash can answer 200 with `success: false`, so the body is checked too. */
async function request(url: string, method: string, data?: unknown): Promise<void> {
  const res = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-EmDash-Request': '1' },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || body?.success === false) {
    throw new Error(body?.error?.message || body?.error?.code || `HTTP ${res.status}`);
  }
}

/** Save an entry's field, then publish it. */
export async function saveAndPublish(
  collection: string,
  id: string,
  field: string,
  blocks: Block[],
): Promise<void> {
  const url = `/_emdash/api/content/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`;
  await request(url, 'PUT', { data: { [field]: blocks } });
  try {
    await request(`${url}/publish`, 'POST');
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    throw new Error(`Saved as a draft, but not published: ${reason}`);
  }
}

const readProps = (wrap: HTMLElement): Block => JSON.parse(wrap.dataset.blockProps || '{}');

function start(settings: EditorSettings, content: HTMLElement): void {
  content.classList.add('sl-editing');
  const initial = new Map<HTMLElement, string>();
  const inserted: HTMLElement[] = [];
  const forms = new Map<HTMLElement, BlockForm>();
  const unsaved = () =>
    document.dispatchEvent(new CustomEvent('emdash:save', { detail: { state: 'unsaved' } }));

  /** The block's own Edit button, or a new one. */
  function editButton(wrap: HTMLElement): HTMLElement {
    const button =
      wrap.querySelector<HTMLElement>('.emdash-block-edit') ?? document.createElement('button');
    button.className = 'emdash-block-edit';
    button.textContent = 'Edit';
    button.setAttribute('type', 'button');
    button.contentEditable = 'false';
    return button;
  }

  /** Replace a block's rendered content, keeping its Edit button. */
  function render(wrap: HTMLElement, html: string): void {
    const button = editButton(wrap);
    wrap.innerHTML = html;
    wrap.append(button);
  }

  content.querySelectorAll<HTMLElement>(WRAP).forEach((wrap) => {
    initial.set(wrap, wrap.dataset.blockProps!);
    wrap.append(editButton(wrap));

    const editable = [...wrap.querySelectorAll<HTMLElement>('[data-sl-edit]')];
    if (wrap.hasAttribute('data-sl-edit')) editable.unshift(wrap);
    for (const el of editable) {
      const field = el.dataset.slEdit!;
      const isHtml = field === 'html';
      el.setAttribute('contenteditable', isHtml ? 'true' : 'plaintext-only');
      el.addEventListener('input', (e) => {
        if ((e.target as Element).closest('.emdash-block-edit-form')) return;
        const clone = el.cloneNode(true) as HTMLElement;
        clone.querySelectorAll(CONTROLS).forEach((n) => n.remove());
        const value = isHtml ? clone.innerHTML : (clone.textContent ?? '');
        wrap.dataset.blockProps = JSON.stringify({ ...readProps(wrap), [field]: value });
        unsaved();
      });
    }
  });

  function closeForm(wrap: HTMLElement): void {
    forms.get(wrap)?.el.remove();
    forms.delete(wrap);
  }

  function applyForm(wrap: HTMLElement): void {
    const before = readProps(wrap);
    const after = forms.get(wrap)!.read();
    closeForm(wrap);
    if (JSON.stringify(before) === JSON.stringify(after)) return;
    wrap.dataset.blockProps = JSON.stringify(after);
    if (after.html !== before.html) render(wrap, after.html);
    const fields = [wrap, ...wrap.querySelectorAll<HTMLElement>('[data-sl-edit]')];
    for (const el of fields) {
      const field = el.dataset.slEdit;
      if (!field || field === 'html' || after[field] === before[field]) continue;
      if (el === wrap) {
        const button = editButton(wrap);
        el.textContent = after[field];
        wrap.append(button);
      } else el.textContent = after[field];
    }
    unsaved();
  }

  function openForm(wrap: HTMLElement): void {
    if (forms.has(wrap)) return closeForm(wrap);
    const form = createBlockForm(wrap.dataset.blockType || '', readProps(wrap), {
      listFields: settings.listFields,
      onSave: () => applyForm(wrap),
      onCancel: () => closeForm(wrap),
    });
    forms.set(wrap, form);
    wrap.append(form.el);
  }

  content.addEventListener(
    'click',
    (e) => {
      const button = (e.target as Element).closest('.emdash-block-edit');
      const wrap = button?.closest<HTMLElement>('.emdash-block-wrap');
      if (!wrap) return;
      e.preventDefault();
      e.stopPropagation();
      if (wrap.dataset.blockType !== 'docs.diagram') return openForm(wrap);
      openDrawio(readProps(wrap).xml || '', (svg, xml) => {
        wrap.dataset.blockProps = JSON.stringify({ ...readProps(wrap), svg, xml });
        render(wrap, svg);
        unsaved();
      });
    },
    true,
  );

  if (settings.diagrams) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sl-insert-diagram';
    button.textContent = '+ Insert Diagram';
    button.addEventListener('click', () =>
      openDrawio('', (svg, xml) => {
        const block = { _type: 'docs.diagram', _key: `diagram-${Date.now()}`, svg, xml };
        const wrap = document.createElement('div');
        wrap.className = 'emdash-block-wrap docs-diagram';
        wrap.dataset.blockType = block._type;
        wrap.dataset.blockProps = JSON.stringify(block);
        render(wrap, svg);
        content.append(wrap);
        inserted.push(wrap);
        unsaved();
      }),
    );
    content.after(button);
  }

  /** The page's content with every edit applied, or null when nothing changed. */
  function editedContent(): Block[] | null {
    const edits: EditedBlock[] = [];
    let changed = inserted.length > 0;
    for (const [wrap, props] of initial) {
      const edited = wrap.dataset.blockProps !== props;
      changed ||= edited;
      const before = JSON.parse(props);
      const type = wrap.dataset.blockType || before._type;
      if (before._range) edits.push({ range: before._range, type, before, after: readProps(wrap) });
      else if (edited) throw new Error(`the ${type} block can't be matched to the stored page`);
    }
    if (!changed) return null;
    return [...mergeContent(settings.blocks, edits), ...inserted.map(readProps)];
  }

  // emdash's toolbar writes its own badge here on every `emdash:save`.
  const status = document.getElementById('emdash-tb-save-status');
  if (!status) return;
  let pending: { text: string; title: string } | null = null;

  function badge(state: string, text: string): HTMLElement {
    const el = document.createElement('span');
    el.className = `emdash-tb-badge emdash-tb-badge--${state}`;
    el.textContent = text;
    status!.replaceChildren(el);
    return el;
  }

  function saveButton(text = 'Save', title = ''): void {
    pending = { text, title };
    const button = document.createElement('button');
    button.id = 'sl-toolbar-save';
    button.textContent = text;
    button.title = title;
    button.className = `emdash-tb-badge emdash-tb-badge--${title ? 'error' : 'unsaved'}`;
    button.style.cssText = 'cursor:pointer;border:none;font:inherit;';
    button.addEventListener('click', save);
    status!.replaceChildren(button);
  }

  new MutationObserver(() => {
    if (pending && !status.querySelector('#sl-toolbar-save')) {
      saveButton(pending.text, pending.title);
    }
  }).observe(status, { childList: true, subtree: true });

  async function save(): Promise<void> {
    [...forms.keys()].forEach(applyForm);
    pending = null;
    badge('saving', 'Saving…');
    try {
      const blocks = editedContent();
      if (blocks) {
        await saveAndPublish(settings.collection, settings.id, settings.field, blocks);
        setTimeout(() => location.reload(), 500);
      }
      badge('saved', 'Saved');
    } catch (err) {
      console.error('Save failed:', err);
      const reason = err instanceof Error ? err.message : String(err);
      saveButton('Save failed, retry', reason);
    }
  }

  document.addEventListener('emdash:save', (e) => {
    if (!status.isConnected) return;
    if ((e as CustomEvent).detail?.state === 'unsaved') saveButton();
  });
  content.addEventListener('input', () => saveButton());
}

/** Start the editor the page has, once; view transitions bring in a new page's. */
export function startEditor(): void {
  const data = document.querySelector<HTMLElement>('script[data-sl-editor]:not([data-started])');
  if (!data) return;
  data.dataset.started = '';
  const settings: EditorSettings = JSON.parse(data.textContent || '{}');
  const content = document.querySelector<HTMLElement>(settings.content);
  if (content) start(settings, content);
}
