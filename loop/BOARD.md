# Board

**Gate:** open: M0 review (2026-11-25). The loop stops here until the owner writes under "From the owner" in `REVIEW.md`.
**Milestone:** M0 foundation, on branch `loop/m0`.

Task line: `T-id · type/difficulty · what · files · acceptance`. Status is the section it sits in.

## Queue

Nothing is queued until the M0 review. M1's tasks (one sandstone boulder and one cliff piece, stood in Terrain's first canyon) are written after it, from the owner's notes.

## Done

- T-001 · mesh/hard · Workspace copied from Foliage; core pipeline from recipe to closed mesh, four levels, unwrap and baked maps · `packages/core` · unit tests pass, every level closed
- T-002 · export/hard · GLB writer with `MSFT_lod` and embedded pictures, baseline JPEG encoder, `crag` command · `packages/export` · GLB reads back, within the size budgets
- T-003 · feature/normal · three.js adapter, stage and studio shell with the script API · `packages/three`, `apps/studio` · studio loads, edits, undoes, shares, exports
- T-004 · chore · Harness: loop files, agents, guard, gate with the rock checks · `loop/`, `scripts/`, `.claude/agents/` · `npm run gate` prints `GATE PASSED`

## Parked

Nothing.
