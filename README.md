# Crag

An open-source WebGL generator for rock: boulders, cliff faces, outcrops, cave walls and ore veins, built from a small recipe. Every mesh and texture is made in code; nothing is scanned. It sits beside three tools by the same author: Natural Textures (materials), Foliage (plants) and Terrain (land). Terrain says where rock goes; Crag makes the rock that goes there.

**State: M0, the foundation.** One kind (`boulder`) goes the whole way: a recipe, a rock mass cut into blocks by beds and joints, a closed mesh, four levels of detail, baked maps, a GLB. What it looks like has not been judged; cliffs, the other kinds of rock and standing pieces on Terrain's land are the next milestones (`PLAN.md`).

```bash
npm install
```

```bash
npm run dev
```

The studio opens at http://localhost:5211. `npm run gate` runs every check.

| | |
|---|---|
| `packages/core` | `@crag/core`: recipe in, closed meshes with levels of detail and baked maps out. Pure TypeScript, no three.js, no DOM. |
| `packages/three` | `@crag/three`: a built rock as three.js meshes, and the stage. |
| `packages/export` | `@crag/export`: GLB with levels of detail, and the `crag` command. |
| `apps/studio` | The editor and test bench. |
| `rocks/<kind>/<id>/recipe.json` | One folder per rock (`docs/RECIPE.md`). |

```ts
import { build } from '@crag/core';
import { createRock } from '@crag/three';

scene.add(createRock(build(recipe)));
```

MIT. The methods and their papers are cited above the code that implements them and listed in `PLAN.md`, section 3.
