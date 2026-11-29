# An ask for Terrain: draw Crag's stone ground

Written on 2026-11-29 in the Crag repo, at the owner's word, for a session in the Terrain repo. Nothing in Terrain was touched from here. It is a prompt to paste there.

## What Crag now makes

Crag bakes stone-covered ground from its own stone recipes (`docs/EXPORT.md`, "Stone ground"):

- `npm run crag -- ground <recipe.json> -o <folder> [--least m] [--most m] [--span m] [--pattern rake|tracks]` writes four pictures that repeat without a seam and a JSON file: `<id>_ground_colour.jpg` (sRGB), `<id>_ground_normal.jpg` (x right, y down the rows, z up), `<id>_ground_orm.jpg` (occlusion red, roughness green), `<id>_ground_height.jpg` (red, 0 to `heightRange` metres), and `<id>_ground.json` with `size` (pixels), `span` (metres the square covers) and `heightRange`.
- `createScatter()` in `@crag/three` stands real stones round the camera on top of that ground. It needs two things of the land, as functions of a place: the ground's height, and how much of the ground there is stone (0 to 1).

## What is asked of Terrain

1. **Take a Crag ground as a ground pack.** Terrain already draws each kind of ground (rock, scree, soil, grass, sand, snow, mud, ice) from a ground pack named in `world.json`. Let a pack be one of Crag's: the four pictures and the `span` from the JSON file, laid by the place in metres over `span`. Scree is the first to want it; gravel, shingle and riverbed cobbles follow.
2. **Say which stone goes where.** In `world.json`, for each kind of ground that is stone, the id of the Crag recipe its ground was baked from, so that the stones stood on it are the same stones.
3. **Give the scatter its mask.** The share of each sample that is scree (and each other stone ground) is already in the pack's pictures; say in the docs which picture and channel, so `createScatter()`'s `mask` can read it. The river's bed (`streams.png`) is a mask for riverbed cobbles in the same way.
4. **Nothing else changes.** The stones Terrain lists in `rock.bin` and `stones.bin` are still stood by Crag's `stand()` as boulders; the scatter is for the stones too many to list.

## What done looks like

In Terrain's studio, a scree slope and a riverbed of the first canyon drawn with a Crag ground pack, and the same view in Crag's canyon bench with stones stood on it by `createScatter()`, both at walking height, with the frame time printed before and after.
