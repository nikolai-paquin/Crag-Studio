# Review

Where the loop and the owner talk. The loop writes under "For the owner"; the owner writes under "From the owner". The loop turns those notes into board tasks at its next run.

## Decisions waiting on the owner

- **The M0 review** (below). The gate is open; nothing more is built until you write under "From the owner".
- **Reference photographs for M1.** None are listed or fetched. M1 needs a few CC0 photographs of bedded sandstone (a boulder and a cliff face) to put beside the review sheets. Say when to list candidates (name, source, size, licence) for your go-ahead.
- **Running Terrain's pack command at M1** (`npm run terrain -- pack first-canyon --out <this folder>/loop/pack/first-canyon`). It runs Terrain's code and writes only here. The plan names it; say if you would rather run it yourself.
- **`loop/limits.json`** holds Foliage's numbers (2 runs a day, 1.5M tokens a week, stop at 60% usage). No scheduled task exists. Give other numbers if you want them.
- **The accent**, iron-stain red `#cf7a5c`. One token in `apps/studio/src/style.css`.

## For the owner

- 2026-11-25 · **M0, the foundation. The gate passes (183 checks). This entry makes no claim about looks.**

  **Open:** `npm run dev`, then http://localhost:5211. Three rocks, one per size class: Cobble (0.45 m), Block (1.6 m), Great block (6 m). The gate's pictures are `loop/shots/latest.png` and `tests/baseline/*.png`.

  **Try:** drag a slider (a quick preview follows it; the full build with maps lands when you stop). Keys 1 to 4 for the light (2, raking, shows relief), L for the level of detail, M to lay a baked map bare, W for wireframe, R for a new seed, Cmd-Z, Cmd-K. Hover a label for what the slider means. Share copies a link that carries the recipe. Export GLB downloads the file. From a script: `window.cragStudio` (`select`, `set`, `look`, `stats`, `screenshot`, `exportGLB`).

  **What the screenshots show.** A stack of brick-shaped blocks in two browns, with some of the upper and outer blocks missing, so there are steps and a few overhangs. Edges are rounded; joints show as dark lines with a baked crease. It reads as stacked masonry or cut blocks, not as natural rock: every block is a clean box, faces are nearly smooth, and nothing is tilted, split or worn unevenly. That is what M0 was meant to prove (the pipeline), and it is the starting point M1 has to move away from. The part of the piece below the ground line shows through the stage's floor as a dim lower tier.

  **Measured** (this machine, the gate's figures):

  | | Triangles, levels 0 to 3 | Maps | Full build | Preview | GLB | Lowest level alone |
  |---|---|---|---|---|---|---|
  | Cobble (stone) | 1,140 / 380 / 114 / 38 | 512 | 0.8 s of 6 | 48 ms of 300 | 342 KB of 410 | 13.5 KB of 60 |
  | Block (boulder) | 3,800 / 1,140 / 332 / 76 | 1024 | 3.0 s of 6 | 63 ms | 996 KB of 1,229 | 28.0 KB |
  | Great block (block) | 7,600 / 2,374 / 664 / 142 | 2048 | 10.1 s of 25 | 56 ms | 2,457 KB of 3,072 | 37.9 KB |

  Every level of every rock is closed (no open edge, no edge with more than two triangles, no pinched vertex), faces outward, and keeps at least 0.967 of level 0's outline from 14 directions (the floors are 0.97, 0.94, 0.88). Node and the browser's worker build the same bytes. Core and the adapter together are 19.4 KB gzipped of 120.

  **Where this differs from the plan.**
  1. **Each level has its own maps**, half the side of the level above, and the lowest level's are never over 128 pixels. The plan said all levels would share level 0's maps. A level of 80 triangles cannot keep its outline if it must keep level 0's chart seams, and the lowest level alone would not fit 60 KB with a share of a 2048 map. Cost: about a third more texels in the file.
  2. **One kind only, `boulder`, and only the recipe fields that do something** (20 of the plan's list). `shift`, `persist`, `conch`, `undercut`, the lithology presets, veins and the rest arrive with the milestones that build them. `docs/RECIPE.md` lists what exists.
  3. **No `meshoptimizer`.** The GLB is plain floats with no compression extension, and the packages have no third-party dependency at all. The size budgets are met without it.
  4. **The stage is a lean rewrite of Foliage's**, not an edit of it: its light rigs, floor, fitting and lost-context recovery are kept; wind, the hover brush, the push and the contact shadow are gone.
  5. **`review-sheets.mjs`, the reference scripts and the canyon bench are not here yet.** They belong to M1, when there is rock and land to judge.
  6. **Where two sheets of surface touch along an edge or at a point, the mesh is parted there**: the vertex is given once to each sheet. Every level is then closed in the strict sense the gate checks, but two vertices may sit at the same place. I first tried re-cutting on a shifted grid; it failed at full rounding, so it was replaced.

  **Known weak points, for M1.**
  - Charts by face direction make hundreds of slivers along rounded edges (336 charts on the Block), and about half of each map is empty.
  - Pieces are built of whole blocks, so they reach further underground than `bury` asks (Great block: 1.9 m for 0.5 m), and those faces take texels nobody sees.
  - Baked colour has no fine grain, by design (it is to come from a tiling ground pack at run time, which does not exist here yet), so close up the faces are flat-coloured.
  - The JPEG pictures are full-resolution colour at quality 84 (normal 90); the normal picture is the largest (about 220 KB at 1024).

  **Not checked:** frame rate on a real graphics card; the GLB in Blender, Godot, Unity or Unreal; Safari, Firefox, touch; a lost graphics context; the phone layout beyond "the stage shows and nothing runs off the side". Screenshots are drawn by the software renderer.

  **Downloaded:** the npm packages the plan listed, at Foliage's versions, except `meshoptimizer`, which was not needed. Playwright's Chromium was already on the machine. Nothing else.

## From the owner

- 2026-11-25 · "Start M1" (in the session, after reading the M0 entry). No notes on M0; the open decisions were not answered, so: no reference photographs are listed or fetched, and Terrain's pack command is not run (the bench asks Terrain's own code for the same numbers instead).

## Handled

## Parked
