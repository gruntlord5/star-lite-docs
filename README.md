# Star-Lite Docs

The [Starlight](https://starlight.astro.build/) documentation experience, powered by [EmDash CMS](https://github.com/emdash-cms/emdash). Edit docs visually in the browser - no MDX files, no Git commits, no rebuilds.

## Get Started

[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/gruntlord5/star-lite-docs/tree/main/starter-cloudflare)

Install [Bun](https://bun.sh) if you don't have it:

```bash
curl -fsSL https://bun.sh/install | bash
```

Then create your project:

```bash
bun create star-lite-docs
```

The CLI scaffolds your project and offers three deployment targets: **Local**, **Docker**, or **Cloudflare Workers** (with automatic D1/R2 provisioning and deploy).

> [!TIP]
> Star-Lite also works with any existing emdash site - just run `bunx astro add star-lite-docs`. Block components, the welcome page, and route conflict warnings are all handled automatically at build time.

## Why Star-Lite?

**Starlight is great for developers.** But non-technical contributors can't edit MDX files, and every change requires a commit + rebuild. Star-Lite gives you the same Starlight layout and components, backed by a CMS with visual editing - click text on the page, edit it, hit Save.

<table>
<tr>
<td width="33%" valign="top">

### Visual Editing

Toggle Edit in the toolbar, click any text, and edit in place. A Save button appears - click it and your changes are live.

</td>
<td width="33%" valign="top">

### Block Editor

Hover any block to reveal an Edit button. Opens an inline property editor for all fields - no admin panel needed.

</td>
<td width="33%" valign="top">

### Markdown Mode

Click "Edit as MD" to switch to a full-page markdown textarea. All blocks round-trip as markdown. Same workflow as Starlight.

</td>
</tr>
</table>

## Features

- **Starlight layout** - collapsible sidebar, table of contents, Ctrl+K search, dark/light/auto theme
- **16 block types** - hero, tabs, cards, asides, steps, badges, file trees, icons, link buttons, live examples, code, images, diagrams, and raw HTML
- **Theme-aware diagrams** - draw.io editing with the theme's palette; diagrams follow the light/dark toggle
- **Zero config** - one integration, no schema setup. First request seeds the `pages` collection, sidebar menu, and welcome page
- **Menu-driven sidebar** - edit navigation from the admin UI, no rebuild needed
- **Expressive Code** - syntax highlighting with bundled Night Owl themes
- **Copy Page MD** - one-click clipboard export of any page as markdown

## Deploy

### Cloudflare Workers

Use the one click deploy button [![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/gruntlord5/star-lite-docs/tree/main/starter-cloudflare)

Or let the CLI handles everything - D1, R2, deploy, admin user creation, and seed content:

```bash
bun create star-lite-docs   # choose Cloudflare Workers → Start now
```

### Docker

```bash
bun create star-lite-docs   # choose Docker → Start now
```

Or manually:

```bash
docker build -t <project-name> .
docker run -d --restart unless-stopped -p 4321:4321 \
  -v <project-name>-data:/app/data \
  -v <project-name>-uploads:/app/uploads \
  <project-name>
```

### Node.js

```bash
bun create star-lite-docs   # choose Local development → Start now
```

## Configuration

```ts
starLiteDocs({
  title: "My Docs",

  // Omit for menu-driven sidebar (editable from admin UI)
  sidebar: [
    {
      label: "Guide",
      items: [
        { label: "Getting Started", link: "/getting-started" },
        { label: "Installation", link: "/install" },
      ],
    },
  ],

  // Set to `false` to disable bundled Expressive Code
  expressiveCode: { /* AstroExpressiveCodeOptions */ },
});
```

## Block Types

| Block | Description |
| --- | --- |
| `docs.hero` | Splash hero with title, tagline, image, and action buttons |
| `docs.image` | Standalone image with editable src and alt |
| `docs.html` | Raw HTML passthrough (also used for preprocessed text blocks) |
| `code` | Expressive Code syntax-highlighted block |
| `star-lite.tabs` | Tabbed content panels, with tab icons and a `syncKey` to keep tab groups in step |
| `star-lite.card` | Content card with optional icon and color |
| `star-lite.cardGrid` | Grid layout for cards, optionally staggered |
| `star-lite.linkCard` | Navigation card with title, description, and link |
| `star-lite.aside` | Callout box - note, tip, caution, or danger, with an optional custom icon |
| `star-lite.badge` | Inline status badge |
| `star-lite.fileTree` | File and directory tree, written as a markdown list |
| `star-lite.icon` | Inline icon from the Starlight icon set |
| `star-lite.linkButton` | Styled link rendered as a pill button |
| `star-lite.steps` | Numbered step-by-step instructions |
| `star-lite.example` | Live example: a Preview tab rendering its content and a Code tab showing it |
| `docs.diagram` | draw.io diagram, edited in place and stored as SVG with its draw.io source |

### Components in block content

The content of asides, cards, card grids, steps, tabs, and examples is markdown that can also hold fenced code (highlighted by Expressive Code) and Starlight-style component tags: `<Aside>`, `<Badge>`, `<Card>`, `<CardGrid>`, `<FileTree>`, `<Icon>`, `<LinkButton>`, `<LinkCard>`, `<Steps>`, `<Tabs>`/`<TabItem>`, and `<Example>`. A step can hold a code block or a set of tabs, and a badge can sit inline in a list item:

```mdx
<Steps>

1. Install the package:

   <Tabs syncKey="pkg">
   <TabItem label="bun">bun add star-lite-docs</TabItem>
   <TabItem label="npm">npm install star-lite-docs</TabItem>
   </Tabs>

2. Mark it <Badge text="done" variant="success" />

</Steps>
```

### Diagrams

A diagram's Edit button (or "+ Diagram" in Markdown mode) opens draw.io over the page. The editor is set up with the theme's palette: its style panel offers five box styles (start, step, decision, end, stop) in the theme's colours, new shapes and connectors take the theme's colours and font, and every colour is a light/dark pair. On save, each palette colour becomes its `--sl-color-*` variable, so the diagram follows the light/dark toggle and any colour you override in your theme. Colours picked outside the palette keep draw.io's own light/dark pair.

To build diagrams in code, `star-lite-docs/diagram` exports the same palette: `kindStyle(kind)` and `lineStyle()` give draw.io styles, `diagramColor(token)` a token's two colours and CSS variable, and `themeSvg(svg)` restyles an SVG the way a save does.

## Add to an Existing EmDash Site

```bash
bunx astro add star-lite-docs
```

This wires `starLiteDocs()` into your `astro.config.mjs`. If installing from GitHub instead of npm:

```bash
bun add github:gruntlord5/star-lite-docs
```

Then add the integration manually:

```ts
import { starLiteDocs } from "star-lite-docs";

// add to your integrations array:
starLiteDocs({ title: "My Docs" }),
```

Block components, the welcome page, and route conflict warnings are all handled automatically at build time.

## API

```ts
import {
  starLiteDocs,        // Astro integration (blocks auto-registered at build)
  starLiteBlocks,      // emdash plugin descriptor (only needed for advanced setups)
  preprocessBlocks,    // PT normalizer (headings, tables, images, text → docs.html)
  preprocessImages,    // image-only subset
  loadSidebarFromMenu, // resolve emdash menu → SidebarConfig[]
  ensurePagesCollection, // idempotent seed bootstrap
  defaultSeed,         // the SeedFile shipped by the plugin
  buildSidebar,        // build sidebar tree from flat config
  markCurrent,         // mark the active sidebar item by slug
} from "star-lite-docs";

import type {
  StarLiteDocsOptions,
  StarLiteDocsConfig,
  SidebarConfig,
  SidebarEntry,
  SidebarLink,
  SidebarGroup,
} from "star-lite-docs";
```

Astro components are available at subpath imports:

```ts
import DocsLayout from "star-lite-docs/layout";
```

The diagram palette (pure TS) is at `star-lite-docs/diagram`; see [Diagrams](#diagrams).

### The on-page editor without the theme

`star-lite-docs/editor` is the visual editor on its own, for an EmDash site with its own design. Leave `starLiteDocs()` and `starLiteBlocks()` out of the config and use it in a page:

```astro
---
import { PortableText } from "emdash/ui";
import { Editor, MarkdownEditor, editableBlocks, editorComponents } from "star-lite-docs/editor";
// `content` is the entry's stored Portable Text.
const isEditing = !!Astro.locals.user && Astro.cookies.get("emdash-edit-mode")?.value === "true";
const asMarkdown = isEditing && Astro.url.searchParams.get("editor") === "markdown";
---

<div class="page-content">
  {asMarkdown
    ? <MarkdownEditor blocks={content} id={entry.id} />
    : isEditing
      ? <PortableText value={editableBlocks(content)} components={editorComponents} />
      : <PortableText value={content} />}
</div>
{isEditing && !asMarkdown && (
  <Editor blocks={content} id={entry.id} content=".page-content" listFields markdown />
)}
```

Headings, paragraphs, quotes and lists are editable as they are. To give your own block an Edit button and form, wrap it in `<div class="emdash-block-wrap" data-block-type="my.block" data-block-props={JSON.stringify(node)}>`. To edit its props in place, mark the elements that show them:

| Attribute | On | Edits |
|---|---|---|
| `data-sl-edit="title"` | any element | the prop as plain text |
| `data-sl-edit-html="content"` | any element | the prop as HTML |
| `data-sl-edit-list="featuresJson"` | a `<ul>` or `<ol>` | an array of strings, one per `<li>` |
| `data-sl-edit-items="sectionsJson"` | an element with one child per object | an array of objects; inside a child, `data-sl-key="heading"` marks that key's text, or on a `<ul>`/`<ol>` its list of strings |

An array prop can be an array or a JSON string of one.

Both components take `collection` (default `pages`) and `field` (default `content`). `Editor` also takes `listFields` (props named `…Json` as rows in the form) and `markdown` (a link to `?editor=markdown`). Saving either one changes only the blocks you edited and publishes the entry. Diagrams need the docs theme: its `docs.diagram` block shows them and its `--sl-color-*` variables colour them.

## License

MIT License

Copyright (c) 2026 Star-Lite Docs contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
