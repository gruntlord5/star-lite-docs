# CLAUDE.md

`star-lite-docs` — a drop-in Starlight-style documentation theme for [EmDash CMS](https://github.com/emdash-cms/emdash). One Astro integration + one emdash plugin descriptor in a single npm package. Extracted and evolved from the in-tree `src/plugins/docs-theme/` of the [`buylist-docs-node`](../buylist-docs-node) project; **the two have diverged** and this repo is now the canonical version going forward.

## Commits

- **Never use git branches.** Commit straight to `main`; never create, switch to or push a branch.
- **Commit messages are `<Type>: short title`, a blank line, then a body with the details.** `<Type>` is the kind of change (`Feat`, `Fix`, `Test`, `Refactor`, `Docs`, `Chore`); the title says in a few words what changed; the body says why and what, in plain sentences. Nothing after the body: no `Claude-Session:`, `Co-Authored-By:` or any other session or attribution line. Never point at another repository's commits or at a commit hash; the message has to stand on its own.
- **Version bumps and `npm publish` are the maintainer's.** Commit the change; leave `version` in `package.json` alone.

## Status

- **Published** on [npm](https://www.npmjs.com/package/star-lite-docs) and [GitHub](https://github.com/gruntlord5/star-lite-docs).
- **emdash support:** peer range `>=0.13.0 <2.0.0`, checked against emdash 1.7.1. Its consumer `buylist-docs-node` runs it on emdash 1.x.
- **`create-star-lite-docs`** CLI is published on npm (`0.2.0`). It clones the starter from GitHub at runtime (`git clone --depth 1`), so pushing to `main` is enough to update what users get — no npm republish needed for starter changes.
- **Test bed** at `/tmp/my-docs/` (when present) — scaffolded via `bun create star-lite-docs`.

## Layout

```
star-lite-docs/
├── package.json          # type: module, exports the integration + helpers
├── tsconfig.json
├── README.md             # public-facing install/usage docs
├── LICENSE               # MIT
├── starter/              # Node/Docker scaffold (cloned by create-star-lite-docs)
│   ├── package.json      # deps (star-lite-docs from npm)
│   ├── astro.config.mjs  # pre-wired with starLiteDocs() + starLiteBlocks()
│   ├── Dockerfile
│   ├── tsconfig.json
│   ├── .gitignore
│   ├── README.md
│   └── src/pages/.gitkeep
├── starter-cloudflare/   # Cloudflare Workers scaffold (D1 + R2)
│   ├── package.json
│   ├── astro.config.mjs  # starLiteDocs() + starLiteBlocks() + d1/r2 adapters
│   ├── wrangler.jsonc
│   ├── tsconfig.json
│   ├── .gitignore
│   └── README.md
└── src/
    ├── index.ts          # public exports (TS-only — no .astro re-exports!)
    ├── integration.ts    # starLiteDocs() Astro integration
    ├── emdash-plugin.ts  # starLiteBlocks() emdash PluginDescriptor
    ├── middleware.ts     # pre-order middleware that runs ensurePagesCollection on every request
    ├── bootstrap.ts      # idempotent applySeed() of defaultSeed
    ├── seed.ts           # defaultSeed: pages collection + docs-sidebar menu
    ├── menu-loader.ts    # loadSidebarFromMenu() — emdash menu → SidebarConfig
    ├── preprocess.ts     # PT preprocessing (headings/HR/tables, image normalization)
    ├── types.ts          # SidebarConfig, SidebarEntry, buildSidebar(), markCurrent()
    ├── virtual.d.ts      # types for virtual:star-lite-docs/config
    ├── DocsLayout.astro  # full themed shell
    ├── HeaderActions.astro  # Copy-MD + Edit-as-MD buttons (plain HTML, no Polaris/etc)
    ├── Sidebar.astro
    ├── Search.astro      # Ctrl+K modal hitting /api/search
    ├── ThemeSelect.astro
    ├── Icon.astro
    ├── Icons.ts          # Starlight's icon set, copied verbatim
    ├── CodeBlock.astro
    ├── file-tree-icons.ts
    ├── night-owl-dark.jsonc / night-owl-light.jsonc
    ├── routes/
    │   ├── page.astro       # catch-all /[...slug] — empty-state splash, markdown editor mode, /pages/X redirects
    │   ├── search.ts        # public search API
    │   └── get-markdown.ts  # public PT→MD endpoint (powers Copy-MD, published pages only)
    ├── editor/              # on-page block editor (exported as star-lite-docs/editor)
    │   ├── index.ts         # Editor, MarkdownEditor, editableBlocks(), editorComponents for sites without the docs theme
    │   ├── Editor.astro     # settings, styles and script; used by page.astro too
    │   ├── MarkdownEditor.astro # ?editor=markdown; used by page.astro too
    │   ├── client.ts        # Edit buttons, toolbar Save, saveAndPublish()
    │   ├── fields.ts        # in-place fields: data-sl-edit, -html, -list, -items
    │   ├── markdown.ts      # Portable Text ↔ the Markdown editor's text
    │   ├── form.ts          # the form behind an Edit button
    │   └── blocks.ts        # edited HTML → Portable Text, merged into the stored content
    ├── diagram/
    │   ├── palette.ts       # diagram palette (exported as star-lite-docs/diagram): draw.io config, themeSvg
    │   └── drawio-editor.ts # openDrawio(): the diagrams.net embed, used by the block and Markdown editors
    ├── blocks/
    │   ├── index.ts         # blockComponents map (emdash registers these)
    │   ├── entry.ts         # admin field schemas (emdash plugin entry)
    │   ├── inline-markdown.ts
    │   ├── content.ts       # parses block content: markdown, fenced code, component tags
    │   ├── BlockContent.astro  # renders parsed content; component tags render as nested blocks
    │   ├── file-tree.ts     # markdown list → Starlight file-tree markup
    │   └── Docs*.astro      # all 15 block components
    ├── style/
    │   ├── props.css        # CSS custom props (sl-* tokens)
    │   ├── reset.css
    │   ├── markdown.css
    │   ├── asides.css
    │   └── util.css         # sl-flex, sl-hidden, etc.
    └── assets/
        ├── houston.webp     # Starlight's Houston, MIT — used on empty splash
        └── NOTICE.md        # attribution
```

## API surface

```ts
import {
  starLiteDocs,        // Astro integration factory
  starLiteBlocks,      // emdash PluginDescriptor
  preprocessBlocks,    // PT normalizer (headings → TOC, tables → HTML, images → docs.image)
  preprocessImages,    // image-only subset (always-on)
  loadSidebarFromMenu, // resolve emdash menu → SidebarConfig[]
  ensurePagesCollection, // idempotent applySeed wrapper
  defaultSeed,         // SeedFile shipped by the plugin
  buildSidebar, markCurrent,
} from "star-lite-docs";

import type { StarLiteDocsOptions, SidebarConfig, SidebarEntry, SidebarLink, SidebarGroup, StarLiteDocsConfig } from "star-lite-docs";

// `default starLiteDocs` so `astro add star-lite-docs` can locate the integration.

import { DIAGRAM_KINDS, kindStyle, lineStyle, diagramColor, lightDark, drawioConfig, themeSvg } from "star-lite-docs/diagram";

// In .astro pages only, for a site that doesn't use the docs theme (usage in editor/index.ts):
import { Editor, MarkdownEditor, editableBlocks, editorComponents } from "star-lite-docs/editor";
```

`starLiteDocs(options)`:
- `title?: string` — fallback site title; emdash's live `getSiteSettings().title` overrides at request time.
- `sidebar?: SidebarConfig[]` — static sidebar; omit to read from `docs-sidebar` emdash menu.
- `expressiveCode?: AstroExpressiveCodeOptions | false` — opt out of bundled Expressive Code, or pass options.

## Block types (all `star-lite.*` namespace)

`docs.hero`, `docs.image`, `docs.html`, `docs.diagram`, `code` (Expressive Code), `star-lite.tabs`, `star-lite.card`, `star-lite.cardGrid`, `star-lite.linkCard`, `star-lite.aside`, `star-lite.badge`, `star-lite.fileTree`, `star-lite.icon`, `star-lite.linkButton`, `star-lite.steps`, `star-lite.example`.

### Nested blocks carry no editing wrapper
Block content (asides, cards, card grids, steps, tabs, examples) renders component tags with the same `Docs*.astro` components, passed `nested`. A nested component renders without `emdash-block-wrap`, `data-block-props` and `data-sl-edit`: the on-page editor treats every `.emdash-block-wrap[data-block-props]` on the page as one stored block, so a nested wrapper would get an Edit button whose changes can't be saved, and a nested `data-sl-edit` would write its field into the enclosing block.

The blocks plugin (`blocks/entry.ts`) declares the `content:read` capability. emdash 1.x still accepts the old `read:content` but warns on every boot, so new capabilities use the current `noun:verb` names.

## Critical invariants

### `src/index.ts` must NOT export `.astro` files
`astro.config.mjs` is loaded by Node, which can't parse `.astro`. If `index.ts` re-exports a `.astro` file, the consumer's config crashes at load with "invalid JS syntax". Pure TS only at the top level. `.astro` components live at subpath imports (`star-lite-docs/layout` etc.).

### Vite SSR `noExternal`
`integration.ts` adds `vite.ssr.noExternal: ["star-lite-docs"]` so Astro's `.astro` plugin processes the files we ship from `node_modules`. Without it, Vite externalizes the package and `.astro` files are passed through to Rollup as raw JS — same crash.

### `astro:config:setup` integration injection
We auto-register `astro-expressive-code` Starlight-style: scan `config.integrations` for `name === "astro-expressive-code"`, splice ours in right after `star-lite-docs` if absent. Skipped entirely if `expressiveCode: false`. See `integration.ts`.

### Middleware ordering
`middleware.ts` is registered with `order: "post"` so it runs **inside** emdash's request context. Run before it (`pre`), emdash's `getDb()` has no request context and falls back to one module-level database instance; on Cloudflare that D1 connection is reused across requests and pages fail with "This promise was created by a request that has since ended". While emdash redirects a fresh install to `/setup` the bootstrap doesn't run; the first page or search request after setup runs it (`page.astro` and `search.ts` call `ensurePagesCollection` themselves). The bootstrap is wrapped in try/catch and gates on a module-level `ensured` flag that stays false on failure → on a cold boot, the FIRST request can fail ("no such table: _emdash_collections") because emdash hasn't migrated yet, and a later request succeeds. Logged as "bootstrap seed failed" then "applied default seed: { menus: 1 }" — the noisy first error is benign. `ensurePagesCollection` must not share an in-flight promise between requests: on Cloudflare a promise from a request that ended never settles, so one cancelled request would hang every later one.

### Bootstrap is non-destructive
`applySeed()` is called with the default `onConflict: "skip"`, so any pre-existing collection / menu (e.g. emdash's auto-seeded `pages` and `posts`) is left alone. Only missing pieces are added. Result: the only piece star-lite reliably *creates* on a fresh emdash install is the `docs-sidebar` menu — `pages` is usually already there.

### Site title resolution
`routes/page.astro` calls `await getSiteSettings()` on every request and uses `settings.title` if present, falling back to the build-time `starLiteDocs({ title })` option. Means the operator can rename the site in the admin without rebuilding. Mirrors the official emdash starter's `Base.astro`.

### Empty-state homepage
Catch-all returns 404 + a themed `DocsLayout` even when `ec_pages` is empty. For slug `index` specifically, it constructs a synthetic `docs.hero` block (with Houston as the image) and Calls-to-Action linking to `/_emdash/admin/content/pages/new` and `/_emdash/admin/menus/docs-sidebar`. Splash mode kicks in automatically because the first block is `docs.hero`. **Don't return a bare `Response(null, { status: 404 })`** — Astro falls through to the default 404 and the user perceives it as "the theme isn't loading".

### Friendly slug redirects
In the catch-all's not-found path, we strip `pages/`, `page/`, `posts/`, `post/` prefixes and 301-redirect if the bare slug exists. Saves users from typing the admin path as a public URL.

### Diagrams follow the theme through one palette
`docs.diagram` stores draw.io's SVG export and its XML. `diagram/palette.ts` is the one definition of the diagram colours: each token's light and dark value from `props.css` (keep them in step when a token changes) and the five box kinds. The editor (`diagram/drawio-editor.ts`) sends draw.io that palette in its `configure` message, so its colours are `light-dark()` pairs; on save, `themeSvg` turns each palette pair into its `var(--sl-color-*)` and removes the SVG root's `color-scheme`, which would otherwise make `light-dark()` follow the operating system instead of the theme toggle (`reset.css` sets `color-scheme` per theme). `DocsDiagram.astro` runs `themeSvg` at render too, for diagrams saved before. Both ways into the editor go through `openDrawio`: the Markdown editor (`editor/MarkdownEditor.astro`) and the block editor (`editor/client.ts`) both import it.

### The on-page editor changes only what was edited
In edit mode `preprocessBlocks(blocks, { editable: true })` gives every block a `_range`, the indexes of the stored blocks it stands for, which reaches the browser in `data-block-props`. `Editor.astro` also gets the content as stored, copied before preprocessing. Save (`editor/blocks.ts` `mergeContent`) starts from the stored content and replaces only the edited ranges, so a block without a wrapper (code, file tree, icon) and an unedited one keep every field. Inside an edited group of paragraphs or a list, the lines that didn't change keep their stored blocks too. `editable` also writes marks HTML has no tag for, and full link definitions, into `data-sl-mark` / `data-sl-def`. Without `editable` the output is unchanged: nothing of this reaches a visitor's page. The editors' styles are `is:inline` for the same reason: a component's normal `<style>` loads on every page of the route, edited or not.

The Markdown editor saves the same way (`editor/markdown.ts` `mergeMarkdown`): it converts the text before and after the edit and replaces only the blocks that differ, because Markdown has no underline, alignment, link settings or media references.

A custom block's wrapper must carry its whole node in `data-block-props` (`JSON.stringify(node)`). Without `_range` an edit to it is refused with an error instead of being saved in the wrong place.

### `docsFrame` in consumers depends on `page.astro`
`buylist-docs-node` and sites synced from it replace the layout by intercepting `routes/page.astro`'s import of exactly `../DocsLayout.astro`, and import `src/style/*.css` and `src/Search.astro` by path. Keep those paths and that import.

### Everything `page.astro` renders goes inside `DocsLayout`
emdash 1.x inserts its visual-editing toolbar before the **last** `</body>` in an HTML response (`lastIndexOf`; 0.x used the first). So no markup may follow the layout's own closing body tag, and no script or comment may contain the text `</body>`. The edit-mode styles and scripts are therefore children of `<DocsLayout>` (its default slot, inside `<main>`), not siblings after it. When they followed it, they rendered after `</html>`, the block-edit script's comment held the last `</body>`, and the toolbar's HTML landed inside that script: a syntax error, so in edit mode no block got an Edit button and the diagram editor could not open. A consumer that replaces `DocsLayout` (buylist-docs-node's `ContentLayout.astro`) gets the same placement through the slot.

### Save response quirk
Both editors save through `saveAndPublish()` in `editor/client.ts`. **emdash returns HTTP 200 with `{ success: false, error: {...} }` on failed writes**, not a 4xx/5xx. It must check `body.success === false` AND `res.ok`, on the save and on the publish, otherwise the UI silently shows "Saved" and reloads to unchanged content.

## Workflow

```bash
# Edit code, then push
git push

# Starter changes take effect immediately (create-star-lite-docs clones from GitHub)
# For npm package changes, bump version in package.json and:
npm publish

# Test locally:
bun create star-lite-docs /tmp/my-docs
cd /tmp/my-docs
rm -rf dist data.db*         # fresh start if testing seed/migrations
bun run dev
```

## Known gotchas

- **`emdash@0.3.0` removed the `./migrations` subpath export** that buylist-docs-node's patched fork added back. Star-lite doesn't import `emdash/migrations`, so it works against unpatched 0.3.0 — but its first request on a cold DB throws "no such table" because emdash hasn't migrated yet (then succeeds on the retry). See "Middleware ordering" above.
- **emdash's built-in `sqlite()` adapter** used better-sqlite3 before 1.x, which doesn't work under the Bun runtime; in 1.x it uses `node:sqlite` (Node 22.16+). Buylist-docs-node ships its own `node:sqlite` dialect; star-lite is db-adapter agnostic.
- **emdash 1.x content `PUT` takes an edit lock.** A save refused because someone else holds the entry's lock comes back non-2xx, which `saveAndPublish()` treats as a failure.
- **`bun add` then `bun remove`** in the test dir sometimes wipes `dependencies` in `package.json` to a near-empty state. Just re-scaffold from `starter/` if it happens.

## Next steps (TODO)

- None at this time — GitHub, npm, and `create-star-lite-docs` CLI are all live.
