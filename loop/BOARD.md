# Board

**Gate:** open: M1 review (2026-11-25). The loop stops here until the owner writes under "From the owner" in `REVIEW.md`.
**Milestone:** M1, one sandstone boulder and one cliff piece stood in Terrain's first canyon, on branch `loop/m1`.

Task line: `T-id · type/difficulty · what · files · acceptance`. Status is the section it sits in.

## Queue

Nothing is queued until the M1 review.

## Done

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
