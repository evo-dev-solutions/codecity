# Architecture

```
src/
├── main.ts            UI controller: loading, selection, search, URL state, screenshot, keyboard
├── github.ts          Typed GitHub REST client, input parsing, error mapping, localStorage cache
├── model.ts           File list → directory tree, statistics, formatting
├── languages.ts       Extension/name → language + Linguist colour, role categories
├── layout.ts          Nested squarified treemap → buildings & districts, height scales
├── deps.ts            Import extraction (JS/TS, CSS, Python, Rust, Go, C) and resolution
├── scene.ts           View options → GPU instance data, picking, dependency particles
├── share.ts           URL ⇄ view state with validation
├── render/
│   ├── math.ts        mat4, ray/AABB
│   ├── camera.ts      Damped orbit camera + pointer/touch/wheel controls
│   └── renderer.ts    WebGL2 programs, instanced cube, sky
└── ui/dom.ts          DOM helpers, escaping, toasts
```

## Data flow

1. `parseRepoInput` normalises user input into `{owner, name, branch?}`.
2. `GitHubClient.loadRepo` performs three requests (repo, recursive tree, languages) and caches the result.
3. `buildTree` creates a sorted directory tree with aggregated sizes; `computeStats` derives metrics.
4. `layoutCity` runs a squarified treemap over a 1000×1000 world. Lots are weighted `1 + log2(1+size)/6`, so footprints are
   nearly uniform while big files are still visible. Height = log-scaled size relative to the 98th percentile, with the
   ceiling proportional to the average lot side so towers stay slender in large repositories.
5. `Scene.applyView` writes 12 floats per building into a `Float32Array`; hover changes use `bufferSubData` on a single
   instance.
6. `Renderer.render` draws the sky (fullscreen triangle), districts, buildings and particles with one shared program.

## Rendering details

- Unit cube: x/z in [-0.5, 0.5], y in [0, 1]. The vertex shader scales by footprint and animated height
  (`uGrow`, staggered by distance to the centre for the intro).
- Facade windows: procedural grid sized from the building footprint, lit with a hash, faded by screen-space derivative.
- Edges: distance to the nearest face edge in world units, lightened for definition.
- Fog: exponential-squared towards the horizon colour.

## Picking

`camera.rayFromNdc` unprojects the cursor; `scene.pick` runs slab tests over all buildings and keeps the nearest hit.
Measured with `tsx` on a single cloud vCPU: 1.9 ms for 10k buildings, 3.3 ms for 100k. Layout: 96 ms (10k), 348 ms (100k).

## Testing strategy

- `tests/unit`: pure logic (parsing, tree, stats, layout invariants such as no overlaps, imports, URL state, ray tests) and
  an integration test of the GitHub client with a mocked `fetch`.
- `tests/e2e`: Playwright drives the production build in Chromium with GitHub mocked via `page.route`, covering first-visit
  fallback, loading, selection & imports, search, share links, error states, a 1,000+ building city and mobile layout.
