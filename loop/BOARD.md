# Board

**Gate:** open: M3 review (2026-11-27). The loop stops here until the owner writes under "From the owner" in `REVIEW.md`.
**Milestone:** M3, kinds of rock, on branch `loop/m3`.

Task line: `T-id · type/difficulty · what · files · acceptance`. Status is the section it sits in.

## Queue

Nothing is queued until the M3 review. Carried over, none of it blocking:
- Judging in Terrain's canyon, and the foot blend drawn there: waits on `docs/TERRAIN-ASK-RELIEF.md` being run in the Terrain repo.
- `stand()`'s limit of 400 cliff pieces; the bench was not measured with more.
- Left out of M3 (see REVIEW.md): granite's sheeting and spalling; kits for the new kinds of wall; a slate or granite pebble.

## Done

- T-301 · surface/normal · Speckle, sheen and pits; crystals no finer than the maps can hold · `packages/core/src/surface.ts`, `mass.ts` · unit test; GLBs within budget
- T-302 · weather/normal · Solution: joints widened into clefts, runnels down a cliff's face in the maps · `packages/core/src/mass.ts`, `build.ts` · unit test
- T-303 · fabric/hard · Columnar rock: a body of its own · `packages/core/src/columns.ts`, `build.ts` · unit tests; closed at every level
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
