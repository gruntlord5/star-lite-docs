/**
 * The draw.io editor for `docs.diagram` blocks, used by both ways into it in
 * routes/page.astro: a block's Edit button and the Markdown editor's
 * "+ Diagram". It opens the diagrams.net embed over the page, configured with
 * the theme's palette (palette.ts `drawioConfig`), and hands back the saved
 * diagram's SVG, restyled for the page (`themeSvg`), and its draw.io XML.
 */
import { drawioConfig, themeSvg } from './palette';

const EMBED_URL = 'https://embed.diagrams.net/?embed=1&spin=1&proto=json&configure=1';
const SVG_DATA_URI = 'data:image/svg+xml;base64,';

function decodeSvg(data: string): string {
  if (!data.startsWith(SVG_DATA_URI)) return data;
  const bytes = Uint8Array.from(atob(data.slice(SVG_DATA_URI.length)), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Open the editor on `xml` (empty for a new diagram); `onSave` gets the SVG and XML. */
export function openDrawio(xml: string, onSave: (svg: string, xml: string) => void): void {
  const overlay = document.createElement('div');
  overlay.className = 'sl-drawio-overlay';
  const iframe = document.createElement('iframe');
  iframe.src = EMBED_URL;
  overlay.appendChild(iframe);
  document.body.appendChild(overlay);

  const close = () => {
    window.removeEventListener('message', handler);
    overlay.remove();
  };
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  function handler(e: MessageEvent) {
    if (e.source !== iframe.contentWindow) return;
    let msg: any;
    try {
      msg = JSON.parse(e.data);
    } catch {
      return;
    }
    const post = (m: object) => iframe.contentWindow!.postMessage(JSON.stringify(m), '*');
    if (msg.event === 'configure') post({ action: 'configure', config: drawioConfig() });
    else if (msg.event === 'init') post({ action: 'load', xml, autosave: 0 });
    else if (msg.event === 'save') post({ action: 'export', format: 'svg', spinKey: 'export' });
    else if (msg.event === 'export') {
      close();
      onSave(themeSvg(decodeSvg(msg.data || '')), msg.xml || xml);
    } else if (msg.event === 'exit') close();
  }
  window.addEventListener('message', handler);
}
