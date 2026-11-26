# The recipe

A rock is one small JSON file, `rocks/<kind>/<id>/recipe.json`, under 2 KB. The same recipe and seed always build the same bytes. Only values that differ from the defaults need to be written; `normalise()` fills in the rest, and `validate()` says in plain English what is wrong with a recipe.

```json
{ "version": 1, "id": "block", "name": "Block", "kind": "boulder", "seed": 7,
  "fabric": { "beds": 0.3, "jointA": 0.5, "jointB": 0.6 },
  "break": { "loss": 0.5 },
  "weather": { "round": 0.6 } }
```

| Top level | |
|---|---|
| `version` | 1 |
| `id` | Lower-case words joined by hyphens; the folder's name. |
| `name` | What the studio shows. |
| `kind` | `boulder`. The other kinds (`cliff`, `outcrop`, `cave`) arrive with their milestones. |
| `seed` | A whole number from 0 to 4294967295. Every random choice comes from it. |

Each layer draws its random numbers from its own branch of the seed, so changing one layer does not reshuffle the others.

Fields are added when the milestone that makes them do something arrives. The full list planned is in `PLAN.md`, section 2; the ones below are the ones that exist.

## form: what piece is cut from the rock

| Field | Range (default) | Meaning |
|---|---|---|
| `width` | 0.1 to 12 m (1.6) | How wide the piece is. It is built of whole blocks, so it comes out within about a block of this. |
| `height` | 0.1 to 12 m (1.1) | How far it stands above the ground line (y = 0). |
| `depth` | 0.1 to 12 m (1.3) | How far it runs front to back. |
| `bury` | 0 to 3 m (0.15) | How far it reaches below the ground line, at least. The lowest bed kept is whole, so it usually reaches further. |

The largest of width, height and depth sets the size class, which sets the budgets: under 1 m a **stone**, under 4 m a **boulder**, otherwise a **block**.

## fabric: how the rock is built

| Field | Range (default) | Meaning |
|---|---|---|
| `beds` | 0.05 to 4 m (0.45) | The thickness of the rock's layers. |
| `bedVary` | 0 to 1 (0.4) | How unequal the beds are. |
| `dip` | 0 to 60° (5) | How far the beds are tilted from level. |
| `strike` | 0 to 180° (20) | The compass line the beds tilt about; the joints turn with it. |
| `jointA`, `jointB` | 0.1 to 6 m (0.7, 0.9) | The spacing of the two sets of steep joints. |
| `jointAngle` | 50 to 90° (85) | The angle between the two sets: 90 gives square blocks. |
| `jointVary` | 0 to 1 (0.4) | How irregular the joint spacing is. |

## break: what has fallen away

| Field | Range (default) | Meaning |
|---|---|---|
| `loss` | 0 to 1 (0.35) | The share of outer blocks above the ground that have fallen away. |
| `depth` | 1 to 3 (1) | How many blocks deep the loss may reach. |
| `rough` | 0 to 1 (0.4) | How rough a face is: a low, broad unevenness in the mesh, and a fine grain in the normal map. |

## weather

| Field | Range (default) | Meaning |
|---|---|---|
| `round` | 0 to 1 (0.25) | How far edges and corners have weathered round. Corners go first. Rounding finer than the mesh can hold is baked into the maps. |
| `open` | 0 to 1 (0.3) | How far the joints have opened into cracks. Baked into the maps. |

## surface

| Field | Range (default) | Meaning |
|---|---|---|
| `colour` | `#rrggbb` (`#9a6a4c`) | The rock's lighter colour. |
| `colourDark` | `#rrggbb` (`#5b4033`) | Its darker colour, mottled with the lighter one. |
| `tintVary` | 0 to 1 (0.35) | How much one bed or block differs in colour from the next. |

The Natural Textures preset, staining, lichen and moss come with M1 and M5.

## What is built

`build(recipe)` gives a rock with one piece (kits of several come with the cliff kind). A piece has four levels of detail. Each level is a closed mesh (positions, normals, tangents, texture coordinates, indices) with its own four maps:

| Map | Holds |
|---|---|
| `colour` | Colour, sRGB. |
| `normal` | The fine surface's direction in the level's tangent frame, +Y up the picture, as glTF asks. |
| `orm` | Red ambient occlusion, green roughness, blue metalness. |
| `height` | Red the fine surface's height about the level's own surface (128 on it; `heightRange` metres either way), green the vein mask (empty until M5), blue the foot mask (255 at and below the ground line, fading out above it). |

Level 0's maps are 512, 1024 or 2048 pixels by size class; each lower level's are half the side of the one above, and the lowest level's are never over 128.

`build(recipe, { quality: 'preview' })` gives one mesh coloured at its vertices, in well under 300 ms, for following a slider.
