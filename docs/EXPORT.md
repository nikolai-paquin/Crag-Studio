# Export

```bash
npm run build
```

```bash
npm run crag -- export rocks/boulder/block/recipe.json -o out/
```

writes `out/block.glb`. `--separate` also writes each level alone (`block_LOD0.glb` ...), `--levels 0,2` picks levels, `--png` embeds lossless pictures (several times the size). `npm run crag -- check <recipe.json>` builds and prints the figures without writing a file. From code: `exportGLB(rock, recipe, options)` in `@crag/export`. The studio's Export GLB button downloads the same file.

## What is in the file

glTF 2.0 binary, metres, y up, the ground line at y = 0.

- A root node named after the rock, the recipe in its `extras`.
- One node per piece holding level 0. Its lower levels are nodes listed by the `MSFT_lod` extension, with `MSFT_screencoverage` in the node's extras (0.35, 0.14, 0.05, 0.012). A loader that does not know the extension shows level 0.
- Each level: one mesh with `POSITION`, `NORMAL`, `TANGENT`, `TEXCOORD_0`, and one material with base colour, normal, and occlusion / roughness / metalness in one picture as glTF expects.
- The height picture is in the file too, named in the material's `extras.crag.height` (a texture index), with `extras.crag.heightRange` in metres. Red is height (128 on the level's surface), green the vein mask, blue the foot mask.
- Pictures are baseline JPEG (quality 84, the normal picture 90) from the project's own encoder, written from the standard; the same rock always gives the same bytes.

Geometry is plain 32-bit floats, with no compression extension, so every loader reads it. Quantising it (as Foliage's writer does) is left for when a size budget needs it.

## Not checked yet

The file has been read back by the project's own tests and its pictures opened in Chromium. It has not been opened in Blender, Godot, Unity or Unreal; that is M6.

## A kit

A cliff recipe that gives a kit (`form.variants` above 1) is written as one GLB per piece, named `<id>-<piece>.glb`, and `kit.json`:

```json
{ "generator": "crag", "id": "canyon-kit", "width": 10, "height": 7, "depth": 3, "bury": 2,
  "joins": "...how the pieces stand together, in words...",
  "pieces": [ { "name": "wall-a", "file": "canyon-kit-wall-a.glb", "role": "wall", "at": 0, "min": [..], "max": [..] }, ... ] }
```

`width`, `height`, `depth` and `bury` are the recipe's (pieces are built a little beyond them, and `min` and `max` are each piece's real box). Each piece's `role` is `wall`, `cap`, `nose` or `corner`. Walls stand in a row along x, a width apart, faces along +z; stand every piece of a row at one height and the beds run through. A cap is a wall for the top row of a face, stood lower; a nose ends a row; a corner stands at an outward bend. Give `stand()` each piece's `front`, its `max[2]` (how far its rock reaches in front of its origin), so that it sinks the kit no deeper than it must. `stand()` in `@crag/core` does this on a land (rows along a face from its foot to its rim, caps along the rim, a corner at each outward bend, a nose at each end, fallen stones at the foot; with `vary`, no two pieces stood quite alike).

A cave's `kit.json` lists its ten pieces (`docs/RECIPE.md`) and gives each its `ports`: for every opening, the middle of its floor line (`x`, `y`, `z` in the piece's own space) and `out`, the way it looks over the ground. To join two pieces, put the next piece's origin at a port and turn it so that its own front (which looks along +z) looks back the way the port looks out.
