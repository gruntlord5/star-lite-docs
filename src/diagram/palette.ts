/**
 * The diagram palette: the theme's colours (src/style/props.css) as draw.io
 * colours, so a diagram drawn in the editor uses the same colours as the rest
 * of the page in both themes.
 *
 * draw.io stores and exports a colour as `light-dark(<light>, <dark>)`, which
 * the browser resolves by the page's `color-scheme` (src/style/reset.css sets it
 * per theme). `themeSvg` turns each palette pair in an SVG back into its
 * `var(--sl-color-*)`, so a site that overrides a token restyles its diagrams
 * too, and removes the SVG's own `color-scheme`, which would otherwise follow
 * the operating system instead of the theme toggle.
 *
 * Pure TS with no DOM: imported by the server render (DocsDiagram.astro), the
 * editor (drawio-editor.ts) and diagram generators in Node.
 */

type Hsl = [h: number, s: number, l: number];

/** Each token's value in the dark theme (`:root`) and the light theme, as in props.css. */
const TOKENS = {
  white: { dark: [0, 0, 100], light: [224, 10, 10] },
  'gray-2': { dark: [224, 6, 77], light: [224, 10, 23] },
  'gray-3': { dark: [224, 6, 56], light: [224, 7, 36] },
  'gray-4': { dark: [224, 7, 36], light: [224, 6, 56] },
  'gray-6': { dark: [224, 14, 16], light: [224, 20, 94] },
  'accent-low': { dark: [224, 54, 20], light: [234, 88, 90] },
  accent: { dark: [224, 100, 60], light: [234, 90, 60] },
  'orange-low': { dark: [41, 39, 22], light: [41, 90, 88] },
  orange: { dark: [41, 82, 63], light: [41, 90, 60] },
  'green-low': { dark: [101, 39, 22], light: [101, 85, 90] },
  green: { dark: [101, 82, 63], light: [101, 90, 46] },
  'red-low': { dark: [339, 39, 22], light: [339, 80, 90] },
  red: { dark: [339, 82, 63], light: [339, 90, 60] },
} satisfies Record<string, { dark: Hsl; light: Hsl }>;

export type DiagramToken = keyof typeof TOKENS;

function hex([h, s, l]: Hsl): string {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** A token's two colours and its CSS variable. */
export function diagramColor(token: DiagramToken): { light: string; dark: string; cssVar: string } {
  const t = TOKENS[token];
  return { light: hex(t.light), dark: hex(t.dark), cssVar: `--sl-color-${token}` };
}

/** A token as a draw.io colour value. */
export function lightDark(token: DiagramToken): string {
  const c = diagramColor(token);
  return `light-dark(${c.light},${c.dark})`;
}

/** The box kinds: the colour schemes the editor offers, and what generators draw. */
export const DIAGRAM_KINDS = {
  start: { label: 'Start', fill: 'accent-low', stroke: 'accent' },
  step: { label: 'Step', fill: 'gray-6', stroke: 'gray-4' },
  decision: { label: 'Decision', fill: 'orange-low', stroke: 'orange' },
  end: { label: 'End', fill: 'green-low', stroke: 'green' },
  stop: { label: 'Stop', fill: 'red-low', stroke: 'red' },
} as const satisfies Record<string, { label: string; fill: DiagramToken; stroke: DiagramToken }>;

export type DiagramKind = keyof typeof DIAGRAM_KINDS;

/** Text, connector and connector-label colours. */
export const DIAGRAM_TEXT: DiagramToken = 'white';
export const DIAGRAM_LINE: DiagramToken = 'gray-3';
export const DIAGRAM_LABEL: DiagramToken = 'gray-2';

/** The theme's system font stack (props.css `--sl-font-system`), for draw.io. */
export const DIAGRAM_FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', 'Noto Sans', Arial, sans-serif";

/** A box's draw.io style (without shape or geometry keys). */
export function kindStyle(kind: DiagramKind): string {
  const k = DIAGRAM_KINDS[kind];
  return `fillColor=${lightDark(k.fill)};strokeColor=${lightDark(k.stroke)};fontColor=${lightDark(DIAGRAM_TEXT)}`;
}

/** A connector's draw.io style colours. */
export function lineStyle(): string {
  return `strokeColor=${lightDark(DIAGRAM_LINE)};fontColor=${lightDark(DIAGRAM_LABEL)};labelBackgroundColor=none`;
}

/**
 * The embed's `configure` settings: the box kinds as the style panel's colour
 * schemes, new boxes and connectors in the step and line colours, connector
 * labels without draw.io's white label box, and the theme's font.
 */
export function drawioConfig(): Record<string, unknown> {
  return {
    css: '',
    defaultFonts: [DIAGRAM_FONT],
    defaultColorSchemes: [
      Object.values(DIAGRAM_KINDS).map((k) => ({
        title: k.label,
        fill: lightDark(k.fill),
        stroke: lightDark(k.stroke),
        font: lightDark(DIAGRAM_TEXT),
      })),
    ],
    defaultVertexStyle: {
      fillColor: lightDark('gray-6'),
      strokeColor: lightDark('gray-4'),
      fontColor: lightDark(DIAGRAM_TEXT),
      fontFamily: DIAGRAM_FONT,
      rounded: '1',
    },
    defaultEdgeStyle: {
      edgeStyle: 'orthogonalEdgeStyle',
      rounded: '0',
      endArrow: 'block',
      endFill: '1',
      strokeColor: lightDark(DIAGRAM_LINE),
      fontColor: lightDark(DIAGRAM_LABEL),
      labelBackgroundColor: 'none',
      fontFamily: DIAGRAM_FONT,
    },
  };
}

const PAIR = /light-dark\(\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\))\s*,\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\))\s*\)/gi;

function norm(c: string): string {
  const s = c.trim().toLowerCase();
  const rgb = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*1(?:\.0+)?\s*)?\)$/);
  if (rgb) return `#${rgb.slice(1, 4).map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`;
  if (/^#[0-9a-f]{3}$/.test(s)) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  return s;
}

let byPair: Map<string, string> | null = null;

/**
 * Restyle an SVG for the page: each palette `light-dark()` pair becomes its
 * `var(--sl-color-*)`, other colours are left as drawn, and the root's own
 * `color-scheme` is removed so the page's theme decides.
 */
export function themeSvg(svg: string): string {
  if (!byPair) {
    byPair = new Map();
    for (const token of Object.keys(TOKENS) as DiagramToken[]) {
      const c = diagramColor(token);
      byPair.set(`${c.light},${c.dark}`, `var(${c.cssVar})`);
    }
  }
  const pairs = byPair;
  return svg
    .replace(PAIR, (m, light: string, dark: string) => pairs.get(`${norm(light)},${norm(dark)}`) ?? m)
    .replace(/(<svg\b[^>]*?\sstyle="[^"]*?)\s*color-scheme:\s*[^;"]*;?/i, '$1');
}
