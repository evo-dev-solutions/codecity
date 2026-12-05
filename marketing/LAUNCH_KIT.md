# CodeCity — launch kit

> Draft materials. **Not published automatically**; review before posting.

## One-liner

CodeCity turns any public GitHub repository into an interactive 3D city: folders become districts, files become towers,
and a file's imports light up as streams across the skyline.

## GitHub release announcement (v1.0.0)

**CodeCity 1.0 — walk through your codebase.**
Paste `owner/repo` and get a 3D city in seconds: nested districts for folders, towers sized by file size, colours by
language, role or depth. Click a building to read the file and watch its local imports arc across the city.
Shareable URLs, one-click captioned screenshots, keyboard and touch controls. Static site, no backend, ~50 kB of
TypeScript + hand-written WebGL2. Try it: https://evo-dev-solutions.netlify.app/codecity/

## LinkedIn post

What does React _look_ like?
We built CodeCity to answer that: paste any public GitHub repository and explore it as a 3D city. Folders are districts,
files are towers, and when you click a file its imports light up across the skyline.
Under the hood: hand-written WebGL2 instancing, a nested squarified treemap, CPU ray picking (~3 ms for 100k files) and a
static-first architecture with zero backend. Open source (MIT).
👉 https://evo-dev-solutions.netlify.app/codecity/ · ⭐ https://github.com/evo-dev-solutions/codecity
#opensource #webgl #typescript #softwarearchitecture #devtools

## Show HN draft

**Title:** Show HN: CodeCity – explore any GitHub repo as a 3D city (WebGL2, no backend)
**Text:** Hi HN, CodeCity renders a repository's tree as a city: directories are raised districts (nested squarified
treemap), files are towers whose height follows file size on a log scale relative to the 98th percentile, so a few
generated bundles don't flatten the skyline. Clicking a file fetches it from raw.githubusercontent.com and resolves its
local imports (JS/TS incl. monorepo workspaces, SCSS partials, Python packages, Rust mod.rs, C includes), drawn as
animated arcs. It costs 3 GitHub API calls per repo, cached for an hour. Everything is ~50 kB: TypeScript, one instanced
cube, d3-hierarchy for the treemap. Feedback on the visual encoding very welcome.
https://evo-dev-solutions.netlify.app/codecity/

## Product Hunt

- **Tagline:** Your GitHub repository, as a 3D city
- **Description:** Paste any public repo and fly through its architecture. Folders become districts, files become towers,
  imports become light. Search, filter by language, inspect code, share a link to the exact view or export a captioned
  screenshot. Free, open source, runs entirely in your browser.
- **First comment:** We wanted a way to _feel_ the shape of a codebase in ten seconds… (tell the React screenshot story).

## 30-second video script

1. (0–3 s) Black screen, typing `facebook/react`. Hit Enter.
2. (3–8 s) Towers rise from the centre outwards; camera glides in at dusk. Caption: "7,295 files. One city."
3. (8–14 s) Orbit; switch colour mode Language → Role → Depth. Caption: "Read structure at a glance."
4. (14–22 s) Search "WorkLoop", click the tower; amber arcs fly to 40 imports. Caption: "Watch dependencies light up."
5. (22–27 s) Press S; captioned PNG downloads. Copy share link.
6. (27–30 s) Logo + "CodeCity · open source · evo-dev-solutions.netlify.app/codecity".
