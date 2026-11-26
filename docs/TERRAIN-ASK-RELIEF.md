# An ask for Terrain: leave the rock relief off where a rock maker's pieces stand

Paste what is below the line into a session opened in the Terrain repo (`~/World Builder | Terrian builder`). It was written on 2026-11-25 in the Crag repo (`~/Stone-Cliff Generator`), at the end of Crag's M1, and changes nothing in Terrain by itself.

---

I want one change to how Terrain draws steep rock, so that the rock maker (Crag, `~/Stone-Cliff Generator`, read-only from here) can stand its pieces on the land. Plan it first and wait for my approval before building.

## What was found

Crag's M1 stood one cliff piece and one boulder on the first canyon, drawn by Terrain's own renderer (`apps/bench` in the Crag repo; its review sheet is `loop/shots/review-m1.png` there). The pieces came out buried in the ground or standing off it. The cause is in Terrain:

- On steep rock the land's drawn surface is not the height grid. The broken-rock relief (`packages/three/src/glsl/lod.ts`: `CRAG`, `landPieces`, `landPiecesMesh`, `landCrag`) pushes the surface out along the ground's normal by cellular pieces at three sizes, standing out 6 m, 1.8 m and 0.4 m, from 31 degrees and fully by 50.
- In the first canyon, `terrain.heightAt()` differs from `data.height` by up to **14.4 m** on ground that `cliffShare()` marks as cliff.
- `height.png` in the world pack is the grid, so a tool that stands pieces from the pack puts them where the land is not drawn. Standing them on `heightAt()` sampled at the grid's 5.9 m is better but still coarser than the relief's own blocks (the smallest are 1.5 m), so pieces and relief cut through each other.
- That relief was kept in T-712 as the far view, and it does that job. The trouble is only near the eye, where a piece is meant to be the rock.

## What I want

The relief gives way where a rock maker's pieces stand, and stays everywhere else.

1. **An option on the land**, off by default so nothing changes for anyone not using a rock maker. Something like `TerrainOptions.pieces` (name it as fits the code): when set, on ground where the cliff share is above zero, the relief's **displacement of the mesh** fades to nothing within a set distance of the eye (say fully off inside 150 m, back to full by 400 m; make both numbers options), so near the eye the drawn surface is the height grid again. The relief's **shading** may stay, as a painted far view under and between the pieces, or fade too; show me both.
2. **`heightAt()`, `floorAt()` and `standAt()` agree with what is drawn** when the option is on: near the eye they return the grid's surface on cliff ground. A walker and a stood piece must be on the same ground.
3. **The finer mesh on steep rock near the eye** (`TerrainOptions.fine`, 150,000 triangles) is not needed under pieces. With the option on, spend none of it where the relief is faded out.
4. **The world pack says so.** `world.json` gains a line under `rock.cliff` saying that `height.png` is the surface pieces stand on, and that a renderer drawing its own relief on cliff ground should leave it off where pieces stand. `docs/WORLD.md`, "Where rock goes", says the same in a sentence or two.

## What must not change

- With the option off, every picture is as it is now: the gate's screenshots must pass without `--update`.
- The relief far from the eye, with the option on.
- `cliff.png`, `rock.bin`, `height.png` and every other file of the pack, byte for byte, apart from the new line in `world.json`.
- The budgets. If one cannot be met, stop and ask me for a number.

## How I will judge it

- Terrain's own studio, first canyon, walk view, with the option on by an address flag (as `?rockwork` is): the steep ground near the eye is the plain graded slope of the height grid, with the relief returning in the distance and no visible line where it does.
- From Crag's side: its canyon bench turns the option on and drops its own workaround (it samples `heightAt()` into a copy of the grid; see `apps/bench/src/main.ts` there). Its pieces should then sit on the ground at their feet. That check is done in the Crag repo, not here.
- Say what a screenshot shows; do not claim it looks right. That is my call.

## Also worth doing in the same sitting, if small

These came out of the same work and are listed in Crag's `docs/TERRAIN-ASKS.md`:

- `rock.list.on` in `world.json` lists `cliff`, which never occurs in `rock.bin`.
- `docs/WORLD.md` gives the normal's encoding as 128 + 127 n; the code writes 127.5 + 127.5 n.
- The pack on disk in `loop/shots/pack/first-canyon` predates `cliff.png` and `rock.bin`.

The larger asks there (the kind of rock as a field, the beds' strike and dip, faces as a list, more in `rock.bin`, cave profiles) are for a later sitting; do not start them now.

## My rules, as always here

No copied code; cite papers above the code. Nothing downloaded without my go-ahead. Never push, publish or loosen a budget. Work on a local branch, commit as you go, and stop at the review gate.
