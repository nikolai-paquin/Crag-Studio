# Board

**Gate:** closed. M2 was accepted by the owner on 2026-11-27 ("Close M2"). Nothing is being built: M3 waits on the owner's word to start.
**Milestone:** next is M3, kinds of rock (granite, basalt, slate, limestone; boulders from pebble to house-sized block), on a new branch `loop/m3` from `loop/m2`.

Task line: `T-id · type/difficulty · what · files · acceptance`. Status is the section it sits in.

## Queue

Nothing is queued until the owner says to start M3. Carried over from M2, none of it blocking M3:
- Judging in Terrain's canyon, and the foot blend drawn there: waits on `docs/TERRAIN-ASK-RELIEF.md` being run in the Terrain repo.
- `stand()`'s limit of 400 cliff pieces covers less of a canyon at M2's closer spacing; the bench draws every piece as its own object and was not measured with more.

## Done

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
