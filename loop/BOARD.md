# Board

**Gate:** closed. M3 was closed by the owner's "go ahead and do M4" (2026-11-28). The next gate is the M4 review, when outcrops and caves are both made.
**Milestone:** the owner's whole list of 2026-11-29, on branch `loop/more` (off `loop/game`). A review gate is open: everything made that night waits on the owner's eye.

Task line: `T-id · type/difficulty · what · files · acceptance`. Status is the section it sits in.

## Queue

- Nothing queued. What is left of the owner's list is under "Not done" in `docs/ROCK-LIST.md`.

Carried over, none of it blocking:
- Judging in Terrain's canyon, and the foot blend drawn there: waits on `docs/TERRAIN-ASK-RELIEF.md` being run in the Terrain repo.
- `stand()`'s limit of 400 cliff pieces; the bench was not measured with more.
- Granite's sheeting and spalling; stone sets and river-rounded stones (`docs/ROCK-LIST.md`).

## Done

- T-611 · feature/hard · The five not-built items (owner, 2026-11-29, "go ahead and build the not built items"): fuller lichen, clear ice, a wall on a crag, kits cut for rows, standing from a mask · three helpers and the main session · `packages/core/src/lichen.ts`, `masonry.ts`, `mass.ts`, `stand.ts`, `packages/three/src/ice.ts`, `packages/export/src/glb.ts` · gate result in `loop/LOG.md`
- T-610 · feature/hard · The follow-up list (owner, 2026-11-29): reef wall kit, shells as meshes, seabed boulders, forking ripples, ground export and CLI, many-sided crystals, phonolite and komatiite, fit to budget, scree depth, voussoirs, wet switch, prouder heaps, cheaper caustics, asks for Terrain and Foliage · three helpers (ground page and CLI; masonry; wet switch and asks) and the main session · gate result in `loop/LOG.md`
- T-609 · feature/normal · The level switch on the stage (Detailed, Game near, Game far, At its distance), after Foliage's · `apps/studio/src/levels.ts`, `packages/three/src/stage.ts` · checked in the browser on the sea stack: 7,600, 3,800 and 332 triangles, seen from 240 m; not in a `shot` page, so no screenshot changes
- T-608 · feature/hard · Rock in the sea (the owner's list, 2026-11-29, every decision left to the session): eight landform shapes, scallops and borings, sea covers, sea-bed ground (ripples, shells, branches, fines), a wet band, caustics and the underwater view, 45 recipes, 11 grounds · `packages/core/src/shape.ts`, `surface.ts`, `ground.ts`, `packages/three/src/caustics.ts`, `stage.ts`, `apps/studio/src/ground.ts`, `rocks/`, `grounds/` · unit tests pass; gate result in `loop/LOG.md`
- T-606 · feature/normal · Game items 3 to 6: a collision shape and average colour in every GLB; `standLine()` with tiers, `standCave()`; `createColumnField()`; a sea stack and column pieces · `packages/core/src/hull.ts`, `stand.ts`, `packages/three/src/columns.ts`, `packages/export/src/kit.ts` · unit tests
- T-605 · chore/normal · 96 recipes tuned to the budgets by script; a volume check in the gate; `docs/ROCK-LIST.md` says which recipe answers which need · `rocks/`, `scripts/gate.mjs` · gate
- T-604 · surface/normal · Covers (moss, snow, wet, varnish, salt, soot, water line), veins and ore, pebbles, folding, cross-bedding, ropes, flint · `packages/core/src/surface.ts`, `build.ts` · gate (old fingerprints unchanged)
- T-603 · feature/normal · Sets of stones: `variants` on a boulder or a landform · `packages/core/src/recipe.ts`, `build.ts` · unit test
- T-602 · fabric/hard · A `masonry` kind: a kit of wall, corner, tower, battlement, slit, gate; ruin, steps, paving, bridge, plinth · `packages/core/src/masonry.ts` · unit tests; closed at every level
- T-601 · fabric/hard · A `landform` kind of nineteen shapes (this also does T-403's ledge and fin, as landforms, and T-405's caves stood, as `standCave()`) · `packages/core/src/shape.ts` · unit tests; closed at every level
- T-501 · feature/hard · Built rock in a game, steps 1 and 2, basalt kit: `loadRock()` reads the exporter's GLB, `standMany()` draws many copies with one draw call a level, a line bench of 100 walls; a `detail` option, the studio's Game ready and Export buttons · `packages/three/src/load.ts`, `many.ts`, `packages/core/src/build.ts`, `packages/export/src/kit.ts`, `apps/bench/line.html`, `apps/studio` · unit tests; `scripts/line.mjs` prints draw calls and frame time; 65 pieces closed at 50% detail
- T-301 · surface/normal · Speckle, sheen and pits; crystals no finer than the maps can hold · `packages/core/src/surface.ts`, `mass.ts` · unit test; GLBs within budget
- T-302 · weather/normal · Solution: joints widened into clefts, runnels down a cliff's face in the maps · `packages/core/src/mass.ts`, `build.ts` · unit test
- T-303 · fabric/hard · Columnar rock: a body of its own · `packages/core/src/columns.ts`, `build.ts` · unit tests; closed at every level
- T-407 · fabric/normal · Dripstone clusters and fringes, held to a block's budgets by the owner's word · `packages/core/src/dripstone.ts`, `rocks/dripstone/dripstone-cluster` · unit tests; three growths hold their shape at 142 triangles
- T-406 · fabric/hard · A `dripstone` kind: stalagmite, stalactite, column · `packages/core/src/dripstone.ts`, `rocks/dripstone/cave-dripstone` · unit tests; closed; lowest level keeps outline, box and volume
- T-404 · fabric/hard · A `cave` kind of ten parts that all join, with ports; a limestone cave and a lava tube; an inside view · `packages/core/src/cave.ts`, `packages/three/src/stage.ts`, `rocks/cave` · unit tests (19 openings one arch); closed; within the cliff-or-cave budget
- T-402 · stand/normal · Outcrops stood from Terrain's rock list (records lying on `face`): facing down the slope, near their size, deep-rooted · `packages/core/src/stand.ts`, `apps/studio/src/slope.ts`, `rocks/outcrop` · unit test; pictures on the test slope, alone and among a kit
- T-401 · fabric/hard · An `outcrop` kind: a tapering stack of blocks, each weathered into a rounded stone (`corestone`); a granite tor and a sandstone knob · `packages/core/src/mass.ts`, `recipe.ts`, `build.ts`, `rocks/outcrop` · unit tests; closed at every level; within the block's budgets; beside four photographs
- T-312 · stand/hard · Kits cover the test slope: a piece's forward reach, corners only at sharp bends, a shorter step where the face turns, foot pieces stood out to the foot; `scripts/cover.mjs` in the gate at 1%; a slate slab · `packages/core/src/stand.ts`, `scripts/cover.mjs`, `scripts/gate.mjs`, `rocks/boulder/slate-slab` · unit tests; cover 0.0% to 0.3% above the foot on all five kits
- T-311 · fabric/normal · A cap's top runs its whole width; rim pieces stand further out so their faces show · `packages/core/src/mass.ts`, `stand.ts` · unit test; caps within budget; slopes redrawn
- T-310 · stand/normal · Sinking counts at most 3 m of a piece's depth, so deep kits show their faces on a steep slope · `packages/core/src/stand.ts` · unit test; slopes redrawn for all five kits
- T-309 · fabric/hard · Kits for granite, basalt, slate and limestone; a cap and corner for columnar rock; rows spaced by at most 3 m of depth · `rocks/cliff/*-kit`, `packages/core/src/columns.ts`, `stand.ts` · every piece closed and within budget; rows and slopes drawn
- T-308 · weather/normal · No grid on the limestone and granite walls: clefts on steep joints only, runnels in patches, fewer joints · `packages/core/src/mass.ts`, `build.ts`, `rocks/cliff/` · sheet rows redrawn; the list of rock still to make in `docs/ROCK-LIST.md`
- T-307 · chore · The sandstone boulders in the wall's rock · `rocks/boulder/` · within budget; sheet rows redrawn
- T-306 · fabric/normal · Sandstone against its photograph: a massive wall and kit · `rocks/cliff/canyon-wall`, `canyon-kit`, `packages/core/src/surface.ts` · sheet rows beside the photographs; every piece within budget
- T-305 · fabric/hard · Basalt against its photographs: a colonnade, lichen, a fallen piece · `packages/core/src/columns.ts`, `surface.ts`, `rocks/` · unit test; sheet rows beside the photographs
- T-304 · chore · Recipes: granite, basalt, slate and limestone walls and boulders, a pebble, a house block · `rocks/` · each passes the gate
- T-201 · fabric/hard · Cliff kits: walls cut side by side from one formation, and a nose; built and checked piece by piece · `packages/core`, `scripts/gate.mjs`, `packages/export/bin/crag.mjs` · every piece of `canyon-kit` passes the gate
- T-202 · feature/normal · The studio's "Whole kit" view and `createKit()` · `apps/studio`, `packages/three` · the kit's pieces draw in a row
- T-203 · stand/hard · Rows along a face: level, from the top down, walls taking turns, noses at the ends, neighbours at one height, feet on the ground · `packages/core/src/stand.ts` · unit tests on a made-up land
- T-204 · stand/normal · Talus: fallen stones below each piece, sizes by a power law · `packages/core/src/stand.ts` · unit test
- T-209 · stand/hard · After the owner's four picks: rows closer, a foot row that stands deeper, talus at the foot only, `vary`, a third wall, the studio's Piece menu · `packages/core/src/stand.ts`, `apps/studio`, `rocks/cliff/canyon-kit` · unit tests; slope pictures before and after
- T-208 · feature/hard · The foot blend: the land's ground faded onto each stood piece at the land's own ground line · `packages/three/src/foot.ts` · unit test; pictures with and without
- T-207 · fabric/hard · Cap and corner pieces, and where `stand()` uses them · `packages/core/src/mass.ts`, `recipe.ts`, `stand.ts` · unit tests; every piece within budget
- T-206 · stand/normal · A steep face covered top to bottom: rows spaced by a cover rule · `packages/core/src/stand.ts` · unit test; 5 full rows on the test slope
- T-205 · feature/normal · The test slope and the picture scripts · `apps/studio/slope.html`, `scripts/look.mjs`, `scripts/slope.mjs` · pictures in `loop/shots/slope/`
- T-107 to T-109 · fabric/hard · After the owner's notes on M1: the land's shadow on pieces, broken faces, a many-sided boulder, pillars, leaning joints, turned ends · `packages/core/src/mass.ts` · the owner: "Good, move on"
- T-101 · fabric/hard · Weathering works on the outer shape, not on every block: rounded outer edges, joints as cracks, soft beds weathered back, broken corners · `packages/core/src/mass.ts` · every level closed; the block no longer builds as separate rounded bricks
- T-102 · fabric/hard · The `cliff` kind: a wall piece with a free front face, and its budgets · `packages/core`, `scripts/gate.mjs` · a cliff recipe passes the gate
- T-103 · surface/hard · Sandstone surface: laminae and cross-bedding along the beds, stains running down · `packages/core/src/surface.ts` · maps whole, GLB within budget
- T-104 · stand/hard · `stand()`: pieces chosen, sized and stood from where Terrain says rock is · `packages/core/src/stand.ts` · unit tests on a made-up land
- T-105 · feature/hard · Canyon bench: Terrain's first canyon drawn by Terrain's own renderer, pieces stood on it, walked at 1.7 m · `apps/bench` · the bench loads and takes pictures from a script
- T-106 · chore · Review sheets from walking height, with a reference tile beside each · `scripts/review-sheets.mjs` · sheets written to `loop/shots/review/`
- T-001 · mesh/hard · Workspace copied from Foliage; core pipeline from recipe to closed mesh, four levels, unwrap and baked maps · `packages/core` · unit tests pass, every level closed
- T-002 · export/hard · GLB writer with `MSFT_lod` and embedded pictures, baseline JPEG encoder, `crag` command · `packages/export` · GLB reads back, within the size budgets
- T-003 · feature/normal · three.js adapter, stage and studio shell with the script API · `packages/three`, `apps/studio` · studio loads, edits, undoes, shares, exports
- T-004 · chore · Harness: loop files, agents, guard, gate with the rock checks · `loop/`, `scripts/`, `.claude/agents/` · `npm run gate` prints `GATE PASSED`

## Parked

Nothing.
