<div align="center">

<img src="public/favicon.svg" width="72" alt="CodeCity logo">

# CodeCity

**Explore any public GitHub repository as an interactive 3D city.**

Folders become districts, files become towers, local imports become streams of light.

[**▶ Live demo**](https://evo-dev-solutions.netlify.app/codecity/) · [Try React](https://evo-dev-solutions.netlify.app/codecity/?repo=facebook/react) · [Try Vue](https://evo-dev-solutions.netlify.app/codecity/?repo=vuejs/core) · [Report a bug](https://github.com/evo-dev-solutions/codecity/issues)

[![CI](https://github.com/evo-dev-solutions/codecity/actions/workflows/ci.yml/badge.svg)](https://github.com/evo-dev-solutions/codecity/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-4cc9f0.svg)](LICENSE)
![Zero runtime frameworks](https://img.shields.io/badge/runtime-WebGL2%20%2B%20TypeScript-ffb703.svg)

<img src="docs/screenshot-city.jpg" alt="CodeCity rendering its own source code as a 3D city" width="100%">

</div>

## Why

Reading a file tree tells you _what_ is in a repository. Walking through it tells you _how it is shaped_: where the weight
is, which corners are deep, which parts are generated, which files everything else leans on. CodeCity turns that shape into
something you can see in ten seconds and share in one click.

## Features

|                                 |                                                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 🏙️ **Real repository analysis** | One request for metadata, one for the full recursive tree, one for languages (GitHub REST API).                     |
| 🧭 **Districts & towers**       | Nested squarified treemap. District plates rise with depth; tower height follows file size on a log scale.          |
| 🎨 **Three colour modes**       | Language (Linguist colours), role (code / tests / docs / config / assets) and directory depth.                      |
| 📐 **Two height modes**         | Size skyline, or a flat map for reading the layout.                                                                 |
| 🔍 **Search & filter**          | Instant substring search with a keyboard-navigable result list; click a language to dim it.                         |
| 🔗 **Dependency streams**       | Select a file to fetch it and draw its local imports as animated light arcs (JS/TS, CSS/SCSS, Python, Rust, C/C++). |
| 📊 **Repository statistics**    | Files, folders, size, depth, language share (from GitHub), largest files, roles.                                    |
| 🔗 **Shareable views**          | Repository, colour/height mode, search and selected file live in the URL.                                           |
| 📸 **Screenshot export**        | One-click PNG with a caption, ready for social media.                                                               |
| ⭐ **Famous repositories**      | React, Vue, Svelte, Vite, Express, Deno, VS Code, Linux, CPython, Rust in one click.                                |
| 📱 **Mobile ready**             | Touch orbit/pinch/pan, bottom sheets, safe-area aware.                                                              |
| ♿ **Accessible**               | Full keyboard control, ARIA roles, focus management, reduced-motion support.                                        |

<img src="docs/screenshot-inspector.jpg" alt="src/main.ts selected: its local imports are drawn as light arcs and listed in the inspector" width="100%">

## How it works

```mermaid
flowchart LR
    A[GitHub REST API] -->|repo · tree · languages| B[Model<br/>tree + stats]
    B --> C[Layout<br/>nested squarified treemap]
    C --> D[Scene<br/>instance buffers]
    D --> E[WebGL2 renderer<br/>1 instanced cube]
    F[raw.githubusercontent.com] -->|file contents| G[Import analyser]
    G -->|resolved local paths| D
```

- **Rendering** – a single unit cube drawn with `drawElementsInstanced`. Each building is 12 floats (footprint, height,
  base, intro delay, state flag, colour). Facades get procedural lit windows that fade out with `fwidth` to avoid
  shimmering; edges are computed analytically for a crisp silhouette.
- **Picking** – CPU ray/AABB slab tests against the layout (no GPU read-back): ~1.9 ms for 10k files and ~3.3 ms for
  100k files on a single cloud vCPU, so hovering stays smooth. Laying out 100k files takes ~350 ms.
- **Layout** – `d3-hierarchy` squarified treemap with depth-aware street widths. Heights use the 98th-percentile file size
  as reference so a few generated bundles cannot flatten the skyline.
- **Imports** – regex extraction per language family, then resolution against the repository's real file list
  (extensions, `index.*`, SCSS partials, Python packages, Rust `mod.rs`, C includes). Package imports are listed as external.
- **Rate limits** – unauthenticated GitHub allows 60 requests/hour per IP; each city costs 3. Results are cached for an hour
  in `localStorage`, and file contents come from `raw.githubusercontent.com`, which is not rate-limited the same way.

More detail in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Getting started

```bash
git clone https://github.com/evo-dev-solutions/codecity.git
cd codecity
npm install
npm run build          # bundles to dist/
npx serve dist         # or any static server
```

| Script                           | What it does                                                                               |
| -------------------------------- | ------------------------------------------------------------------------------------------ |
| `npm run dev`                    | Rebuilds on change (esbuild watch).                                                        |
| `npx tsx scripts/screenshots.ts` | Regenerates the README screenshots from the bundled self-snapshot (after `npm run build`). |
| `npm run typecheck`              | `tsc` in strict mode with `noUncheckedIndexedAccess`.                                      |
| `npm run lint`                   | ESLint + typescript-eslint.                                                                |
| `npm test`                       | Unit and integration tests (`node:test`).                                                  |
| `npm run test:e2e`               | Playwright end-to-end tests against the production build, GitHub mocked.                   |
| `npm run check`                  | Everything above, in order.                                                                |

## Usage

- Paste `owner/repo`, a `github.com` URL, a `.git` URL or a `/tree/<branch>` URL.
- Drag to orbit, right-drag or <kbd>Shift</kbd>-drag to pan, scroll or pinch to zoom.
- <kbd>/</kbd> search · <kbd>R</kbd> recenter · <kbd>S</kbd> screenshot · <kbd>Esc</kbd> deselect · <kbd>?</kbd> help.
- Deep link example: `?repo=vuejs/core&color=category&file=packages/runtime-core/src/renderer.ts`.

## Tech stack

TypeScript (strict) · WebGL2 (hand-written shaders) · d3-hierarchy · esbuild · node:test · Playwright · ESLint · Prettier ·
GitHub Actions · Netlify. No UI framework and a single small runtime dependency.

## Privacy & security

CodeCity is a static site. It talks only to `api.github.com` and `raw.githubusercontent.com`, from your browser, for public
data. No analytics, no cookies, no backend. A strict Content-Security-Policy is shipped with the site. See [SECURITY.md](SECURITY.md).

## Contributing

Issues and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md). Good first ideas: Go module resolution,
a "files changed recently" colour mode, VR mode.

## License

[MIT](LICENSE) © Evo Dev Solutions. Inspired by Richard Wettel's original _CodeCity_ research (2008).

<div align="center"><sub>Built by <a href="https://github.com/evo-dev-solutions">Evo Dev Solutions</a> — engineering the extraordinary.</sub></div>
