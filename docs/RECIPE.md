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
| `kind` | `boulder`, `cliff`, `outcrop`, `cave` or `dripstone`. |
| `seed` | A whole number from 0 to 4294967295. Every random choice comes from it. |

Each layer draws its random numbers from its own branch of the seed, so changing one layer does not reshuffle the others.

Fields are added when the milestone that makes them do something arrives. The full list planned is in `PLAN.md`, section 2; the ones below are the ones that exist.

## form: what piece is cut from the rock

| Field | Range (default: boulder, cliff) | Meaning |
|---|---|---|
| `width` | 0.05 to 12 m (1.6); cliff 4 to 16 m (10) | How wide the piece is. It is framed by whole blocks, so it comes out within about a block of this. |
| `height` | 0.05 to 12 m (1.1); cliff 2 to 12 m (7) | How far it stands above the ground line (y = 0). |
| `depth` | 0.05 to 12 m (1.3); cliff 1 to 6 m (3) | How far it runs front to back. A cliff's face is at z = 0 looking along +z; its depth runs back into the hill. |
| `bury` | 0 to 3 m (0.15, 0.6) | How far it reaches below the ground line, at least. |
| `batter` | cliff only, 0 to 30° (5) | How far the face leans back from upright. |
| `variants` | cliff only, 1 to 4 (1) | How many different wall pieces the recipe gives. With more than one it is a kit (the walls, a cap, a nose and a corner): see "A kit" below. |
| `tiers` | cliff kit only, 1 to 4 (1) | How many rows of a tall face the kit has pieces for. Each row above the first has walls, a nose and a corner of its own (`wall-a@1`, `nose@1`, ...), cut from the same rock higher and further back, so the beds run on from row to row: see "A kit" below. Not for columnar rock. |
| `relief` | cliff only, 0 to 1 (0.7) | How much the face stands forward and back: broad swells, pillars between joints that stand forward or back of their neighbours, and tops at different heights. |

A boulder's largest dimension sets its size class, which sets the budgets: under 1 m a **stone**, under 4 m a **boulder**, otherwise a **block**. A cliff piece is always budgeted as a **cliff**.

An **outcrop** is rock in place standing out of the ground (a knob, a tor): a stack of blocks, round in plan, every block above the ground standing on one below it. It has a boulder's fields, with a deeper `bury` (to 4 m, so that it can stand on a slope) and one of its own:

| Field | Range (default) | What it does |
|---|---|---|
| `taper` | outcrop only, 0 to 1 (0.55) | How much narrower it is at its top than at the ground: 0 a straight-sided stack, 1 a point. Each block is let in or left out a little by lot, so the outline is not a cone's. |

An outcrop is held to the budgets of a block (4 to 12 m) whatever its size.

A **cave** is a length of passage with the rock round it, seen from within: a thick shell about a hollow, closed like any other piece. Its origin is on the passage floor at the middle of its front opening, and the passage runs back along -z. One recipe gives ten pieces, all of one passage's width and height:

| Piece | What it is | Openings |
|---|---|---|
| `mouth` | Flares toward the open air, with rock standing wide round it | back |
| `tunnel` | A straight length | front, back |
| `chamber` | The passage swollen to about twice its width and height | front, back |
| `pillar` | A chamber with a column of rock left standing in it | front, back |
| `squeeze` | Narrows to a crawl in its middle | front, back |
| `rise` | Its floor climbs half the passage's height (walked the other way, a descent) | front, back (higher) |
| `end` | The passage closing in a rounded wall | front |
| `bend-left`, `bend-right` | A quarter turn | front, side |
| `fork` | A straight length with a side passage leaving to the left | front, back, left side |

Every opening is the same plain arch, square to the passage there, so any piece meets any other. A built cave piece carries its `ports`: where each opening's floor line is, and the way it looks out of the piece. A cave piece is held to a cliff piece's budgets. It has few fields:

| Field | Range (default) | What it does |
|---|---|---|
| `form.width`, `form.height` | 1.5 to 10 m (4.5), 1.5 to 8 m (3.2) | The passage's own width and height (they wander by up to a third along it). |
| `form.depth` | 4 to 12 m (8) | The length of each piece. |
| `form.bury` | 0.3 to 2 m (0.8) | The thickness of rock under the floor. |
| `fabric.beds` | 0.2 to 4 m (0.9) | Bed thickness: the walls stand in and out by beds. |
| `break.rough` | 0 to 1 (0.3) | Roughness of the walls at a hand's breadth. |
| `weather.recess` | 0 to 1 (0.5) | How far the soft beds are eaten back into slots along the walls. |
| `weather.solution` | 0 to 1 (0.6) | Scallops on the walls, baked into the maps. |

The surface fields are as for other rock.

**Dripstone** is the stone that grows where water drips in a cave. It is not broken rock, so it has no fabric and no weathering. One recipe gives three pieces: a `stalagmite`, standing on the floor; a `stalactite`, hanging from the roof (its origin is where it meets the roof, and it hangs below that); and a `column`, the two grown together, 1.3 heights tall. Standing forms reach `bury` below the floor line and hanging ones `bury` above the roof line. It is sized as a boulder is. Its fields:

| Field | Range (default) | What it does |
|---|---|---|
| `form.width` | 0.15 to 3 m (0.7) | A stalagmite's width at its foot. A stalactite is about six tenths of it. |
| `form.height` | 0.3 to 6 m (2.2) | A stalagmite's height. |
| `form.bury` | 0.05 to 1 m (0.3) | How far it goes into the floor or the roof. |
| `form.group` | 1 to 4 (1) | How many growths run together in each piece. 1 gives the three single pieces above. 2 to 4 gives two pieces instead: a `cluster` of that many stalagmites on one foot, and a `fringe` of that many stalactites along a line in the roof. A cluster or a fringe is held to a block's budgets, not a boulder's (the owner's word, 2026-11-28). A fringe of four did not keep its shape at its coarsest level in any trial: three is the most that has. |
| `break.rough` | 0 to 1 (0.6) | How ringed and lumpy it is. Above about 0.3 the coarsest level of detail may no longer keep its shape. |

## fabric: how the rock is built

| Field | Range (default: boulder, cliff) | Meaning |
|---|---|---|
| `beds` | 0.05 to 4 m (0.5, 1.5) | The thickness of the rock's layers. |
| `bedVary` | 0 to 1 (0.5, 0.9) | How unequal the beds are. |
| `dip` | 0 to 85° (8, 2) | How far the beds are tilted from level. Steep, with thin beds, it is slate's cleavage. |
| `strike` | 0 to 180° (20, 4) | The compass line the beds tilt about; the joints turn with it. |
| `jointA`, `jointB` | 0.1 to 6 m (1.3 and 1.6; 2.2 and 1.3) | The spacing of the two sets of steep joints. On a cliff the first set splits the face into pillars. |
| `jointAngle` | 50 to 90° (80, 82) | The angle between the two sets. |
| `jointVary` | 0 to 1 (0.5, 0.9) | How irregular the joint spacing is. |
| `lean` | 0 to 25° (6, 4) | How far the steep joints lean from upright, each set its own way. 0 gives upright, square-cut blocks. |
| `wander` | 0 to 1 (0.6, 0.8) | How far the beds and joints wander from flat planes; the joints also swing slowly over several blocks. |
| `columns` | 0 to 2 m (0) | Columnar rock (basalt): the width of its columns. 0 is rock without columns. With columns the rock is built another way (see "Kinds of rock"): `beds` is how far apart the columns break across, `dip` and `strike` tilt them, `wander` makes them sway, and the joint sets, `persist`, `lean`, `loss`, `chips`, `round` and `recess` are not used. |
| `columnVary` | 0 to 1 (0.5) | How far from a perfect honeycomb the columns are. |
| `persist` | 0 to 1 (0.3, 0.55) | How often a joint is really there between two blocks. Lower, and blocks join into larger pieces (at most four blocks) with no crack between. |

## break: what has fallen away

| Field | Range (default: boulder, cliff) | Meaning |
|---|---|---|
| `loss` | 0 to 1 (0.15, 0.25) | The share of outer blocks above the ground that have fallen away. A boulder's block falls only with nothing on top of it. |
| `depth` | 1 to 3 (1, 2) | How many blocks deep the loss may reach. |
| `rough` | 0 to 1 (0.4, 0.6) | How broken the faces are: every face is made of the scars of flakes that have come off it, at two sizes, the smaller in patches. 0 leaves smooth faces. |
| `chips` | 0 to 24 (12, 0) | How many faces the piece is broken to. On a boulder they go all the way round, so with a dozen nothing of the block it was cut from is left. |
| `chipDepth` | 0 to 1 (0.5, 0.3) | How deep those cuts go (never past two thirds of the way to the middle). |

## weather

| Field | Range (default: boulder, cliff) | Meaning |
|---|---|---|
| `round` | 0 to 1 (0.3, 0.7) | How far edges and corners have weathered round. Corners go first. Rounding finer than the mesh can hold is baked into the maps. |
| `open` | 0 to 1 (0.3, 0.8) | How far the joints have opened into cracks. A crack opens and pinches shut along its length. Mostly baked into the maps. |
| `recess` | 0 to 1 (0.2, 0.3) | How far the few soft beds stand back, leaving the harder ones as ledges. |
| `solution` | 0 to 1 (0) | How far water has dissolved the rock, as it does limestone: the steep joints widened into clefts (up to a tenth of the joint spacing; the partings between beds are left as they are), and on a cliff's face runnels cut down it, in patches. The runnels are finer than the mesh and are in the maps only. |
| `corestone` | 0 to 1 (0; outcrop 0.6) | How far each block has weathered into a rounded stone of its own, as granite's do in a tor: 0 leaves plain blocks, 1 makes every block a rounded stone joined to its neighbours by smooth hollows. As it rises the cracks along the joints and the step of the soft beds fade out, since a stone has neither. |

## surface

| Field | Range (default) | Meaning |
|---|---|---|
| `colour`, `colourDark` | `#rrggbb` (`#9a6a4c`, `#5b4033`) | The rock's lighter and darker colours, mottled together. |
| `tintVary` | 0 to 1 (0.35) | How much one bed or block differs in colour from the next. |
| `bands` | 0 to 1 (0.5) | How strong the fine colour bands along the beds are. |
| `stain` | 0 to 1 (0.5) | How much dark staining runs down the steep faces. |
| `speckle` | 0 to 1 (0) | How speckled with crystals the rock is, as granite is: dark and pale grains. They are drawn no smaller than about two and a half texels of the piece's maps, so on a large piece they are larger than life. |
| `sheen` | 0 to 1 (0) | How much smoother than plain stone the surface is, as slate's cleaved faces are. |
| `lichen` | 0 to 1 (0) | How much lichen grows on the rock: colonies of crust, each roughly round, grown out from where it settled until it met its neighbours along a dark line (cells after S. Worley, 1996; `packages/core/src/lichen.ts`). Each colony is one species by lot: yellow-green map lichen cracked into plates on a black rim, a pale grey crust with a whiter margin, a chalky white, a dark grey-green, and orange, mostly on the highest parts where birds perch; large grey and orange colonies die back in the middle into rings. It grows most on open faces and tops, less in hollows, little under overhangs, and fades out near the ground line. There is no north in a recipe, so it has no shaded side. Colour, finish and a little relief in the normal map only. |
| `lichenSize` | 0.03 to 0.6 m (0.14) | About how far apart the lichen's colonies are (most are smaller than this, a few larger). On a large piece they are drawn no smaller than its maps can hold: seven times two and a half texels of level 0's maps, about 0.1 to 0.2 m on a block or a cliff piece. |
| `clear` | 0 to 1 (0) | Ice: how far the rock lets light through. Its colour becomes pale blue and smooth where it is solid and milky white and rough where it is bubbly (in bands along its layers, and in patches) or cracked (in its hollows). The built rock carries it (`rock.clear`); the three.js adapter draws it with a physical material that lets light through (ice's index of refraction, 1.31, one thickness for the piece, half its least breadth, and a blue tint over a metre), and the exporter writes `KHR_materials_transmission`, `KHR_materials_ior` and `KHR_materials_volume` on its materials, which `loadRock` reads back. The preview, coloured at its vertices, is drawn opaque. A rock without it is written as before. |
| `pits` | 0 to 1 (0) | How pitted the surface is with small hollows, in patches, as limestone and bubbly basalt are. |

## Landforms: rock in a shape of its own

`kind: "landform"` (`packages/core/src/shape.ts`). The other kinds start from blocks and ask which are left; a landform starts from a shape and cuts the rock's fabric into it: beds as ledges (`weather.recess`), two sets of joints as steps and clefts (`fabric.jointA`, `jointB`, `weather.open`), blocks fallen out (`break.loss`), broken faces (`break.rough`). Everything is carved inward, so the shape's outline is the furthest the rock reaches. `form.shape` picks the shape:

| Shape | What it is | Fields of its own |
|---|---|---|
| `stack` | A pillar left standing: a sea stack, a buttress, a crag, a standing stone | `taper`, `lean`, `undercut` (the notch at its foot) |
| `spire` | A needle; with `group`, up to seven pinnacles on one foot | `taper`, `lean`, `group` |
| `fin` | A wall of rock on edge: a hogback, a ridge, a tilted slab | `lean`, `taper` |
| `ledge` | One hard bed standing out of a slope, its top running back into the ground | `undercut` |
| `dome` | A rounded mass: a whaleback, slickrock, a lava flow's surface | `lean` (one side steeper) |
| `pavement` | A flat bed of bare rock cut by its joints into clints, with deep clefts between | `weather.open`, `hollows` |
| `arch` | A fin with an opening through it | `hole` |
| `hoodoo` | A pillar under a cap; with a large `taper`, a balanced rock | `taper` |
| `cone` | A heap fallen from a cliff | |
| `face` | A length of cliff with what the cliff kits cannot do | `overhang`, `undercut`, `bench`, `gully`, `curve` |
| `cluster` | Up to twelve stones lying together; with `taper`, piled | `group`, `taper` |
| `split` | A boulder split in two | `hole` (the gap) |
| `column`, `column-length` | A basalt column standing (with `group`, several side by side), or a fallen length lying | `group` |
| `flowstone`, `curtain`, `terrace` | Grown stone: a cascade against a wall, a hanging sheet, rimmed pools | `group` (the pools) |
| `crystals`, `geode` | A cluster of six-sided crystals; a hollow stone lined with them, broken open | `group`, `hole` |
| `pools` | A shore platform with rock pools ground into its top | `group` (how many pools) |
| `grooves` | Spur and groove: fingers of reef running out along +z with channels between | `group` (how many spurs) |
| `bluehole` | The rim of a round shaft in a reef or a limestone floor, wider below its lip | `hole`, `undercut`, `bury` (how far down the shaft goes) |
| `blowhole` | A block of shore rock with a sea cave in its foot (+z) and a shaft from the cave's end to its top | `hole` |
| `pillows` | Pillow lava: rounded lobes piled into a mound, or with a small `taper` a wall | `taper`, `weather.recess` (how proud the lobes stand) |
| `tube` | A length of lava tube along z, open at both ends, with shelves along its walls | `hole` (how wide the passage is), `gully` (a skylight) |
| `chimneys` | The chimneys of a hot spring on the sea floor, on a mound; smooth and fluted, carbonate or tufa towers | `group`, `taper`, `break.rough` (how lumpy) |
| `armour` | A heap of large blocks: a breakwater's armour stone | `fabric.jointA` (the size of a block), `taper`, `weather.recess` (how proud the blocks stand) |
| `shell` | One valve of a sea shell lying hollow side down: a low ribbed fan (solid, so that coarse levels keep it) | none |

`weather.hollows` eats rounded hollows into any of them; `weather.flutes` runs grooves down them; `weather.scallops` cuts the shallow cups flowing water leaves side by side; `weather.borings` pits the surface as urchins and piddocks do between the tides (in the maps only). A landform is budgeted by its largest dimension as a boulder is (under 1 m a stone, under 4 m a boulder, to 12 m a block, over that a cliff piece). The gate's floor for flat faces is not applied to landforms.

## Worked stone

`kind: "masonry"` (`packages/core/src/masonry.ts`): stones laid in courses, each course breaking joint with the one below. `fabric.beds` is a course's height, `fabric.jointA` a stone's length, `form.depth` the wall's thickness; `weather.open` at 1 is a dry wall's deep joint, `break.loss` takes stones out of the face. `form.shape` `kit` gives six pieces of one wall from one recipe (`wall`, `corner`, `tower`, `battlement`, `slit`, `gate`); the others are single pieces (`ruin`, `steps`, `paving`, `bridge`, `plinth`, `crag-plinth`, or any one of the kit's).

### A wall on a crag

`form.shape` `crag-plinth` is two kinds of stone in one closed piece: the top of a crag, rock in place, with a wall built up from it (`rocks/masonry/crag-plinth`, `rocks/masonry/castle-crag`). The rock is jointed into blocks about 1.7 m long, bedded, broken rough, standing a hand to a foot forward of the wall's faces and spreading outward as it goes down; its shoulder falls away from the wall's foot. The courses stay level: where the rock stands higher a course's stones are scribed to it (their bottoms cut to the rock, their ends cut short against a step, a mortar joint following the rock), and a course left only a sliver high over the rock is filled with small levelling stones. The top is a level course at `form.height`, so a plain wall of the same `beds`, `jointA` and `depth` stands on it; its ends are cut square, to stand beside an outcrop or another piece.

| Field | Range | What it does |
|---|---|---|
| `form.rock` | 0 to 10 m (default 1.2) | How high the crag's top stands under the wall, on average, above the ground line. Kept at least 1.2 courses below `height`. |
| `form.rockVary` | 0 to 1 (default 0.5) | How far the crag's top rises and falls along the wall, in broad swells and steps from block to block: 0 level, 1 by a metre or more. |
| `surface.rockColour`, `surface.rockDark` | colours | The rock's lighter and darker colours. `colour` and `colourDark` are the worked stone's. |

The rock takes the rest of `surface` from the recipe (covers, speckle, lichen), with bands along its beds at least 0.45 strong; `surface.stain` also runs dark streaks down the rock from the foot of the wall. The fields do nothing on any other shape.

## Sets of stones

A boulder or a landform with `form.variants` of 2 to 4 gives that many different stones of the one recipe (`a`, `b`, `c`, `d`), each from a seed of its own: a set to scatter by the thousand. Each is held to the budgets by itself.

## Covers, veins and what the rock is made of

All in `surface`, all 0 (none) to 1, on any kind: `moss`, `snow`, `wet`, `varnish` (desert varnish), `salt`, `soot`, and `waterline` (metres above the ground line: dark below, a pale rim at it). `veins` with `veinColour`, and `ore` to make them shine. `pebbles` (conglomerate), `fold` (gneiss), `crossBed` (dune sandstone), `ropes` (pahoehoe), `flint` (chalk).

### Covers of rock in the sea

Also in `surface`, on any kind. `tide` is the height of high water in metres above the ground line, which is then low water; with it the covers lie in the bands they do on a shore, and with `tide` at 0 they lie all over, as on rock that never dries.

| Field | What it is | Where it lies with a tide |
|---|---|---|
| `splash` | The black lichen of the splash zone | Just above high water |
| `barnacles` | A pale crust of small shells | The upper half of the shore |
| `mussels` | Blue-black beds, a little glossy | Below the barnacles |
| `algae` | A green film on what faces up, and brown weed | Green to high water, brown lowest |
| `coralline` | Pink-white crusts, most in the shade | The lower half |
| `silt` | Fine pale mud on whatever faces up | Anywhere |
| `crust` | The black knobbly iron and manganese crust of the deep sea floor | Anywhere |

They are colour and finish only (and the crust's knobs in the normal map). Living things that stand off the rock (coral, kelp, anemones) are not made here. Like the other covers they stay with a shape when it is put in another rock.

## Any shape in any rock

The studio's **Rock type** menu (top of the inspector) gives the shape on show another kind of rock: a sea stack in marble, shale or gneiss, a cliff kit in chalk. In code it is `dress(shape, rock)` in `@crag/core`, which takes two recipes and returns the first with the second's rock on it. From the rock it takes the surface (colours, banding, speckle, sheen, pits, veins, pebbles and the like), how the beds lie and how regular the joints are, how thin the beds are beside the joints' spacing, the weathering and the roughness. The shape keeps its form, its seed, the sizes of its own blocks, and its covers (moss, snow, wet, varnish, salt, soot, lichen, the water line), which come of where a rock stands. Fields the shape's kind does not have are left out, so it works between any two kinds. The menu lists every boulder that is one stone of one kind of rock, and a few rocks taken from landforms. A rock put on a shape is not checked against the budgets until it is saved as a recipe and gated: a busy rock on a large shape may come out over the file size.

## A kit

A cliff recipe with `variants` above 1 gives several pieces, all cut from one rock (the same beds, at the same heights, in the same colours):

- **Walls** (`wall-a`, `wall-b`, ...), cut side by side along the formation. In that order each joins the next exactly; in any other order two walls meet at a joint. A wall's ends are joint faces, made to stand against a neighbour.
- **A cap**, cut next along from the last wall (so it joins that wall exactly). It is a wall for the rim of a face: its brow is rounder, and its top falls away behind the brow by 0.3 of its height, so that stood a little lower than a wall its back goes under the ground behind and the rim runs into the land.
- **A nose**, cut from further along, whose two ends turn back into the hill. It ends a row or stands by itself.
Columnar rock (basalt) has the same kit: its cap's columns end lower the further back they stand, and its corner's colonnade goes round.

- **A corner**, a half-round buttress: its face goes round a half-ellipse in plan and its body is deeper than a wall's. It stands where a face bends outward, whichever way the bend goes.

- **Pieces for the rows above** (with `tiers` above 1): for row t (1 the second) a `wall-a@t`, `wall-b@t`, ..., `nose@t` and `corner@t`, each cut at the same place along the formation as its first-row piece but 0.75 t of the height higher and t thirds of the depth further back in the rock. Only the rock's structure is read there (its beds, joints, blocks, colour bands, and the covers that go by height such as a water line); the piece's face, foot and ground line are its own, so each is a closed solid within the cliff budget like any other. `standLine(..., { tiers })` stands row t of such a kit from its `@t` pieces, 0.75 t of a height up and t thirds of a depth back, so a bed at the top of one row is at the same height at the foot of the next. Rows above the last that has pieces use the highest ones there are, and their beds do not run on.

Each piece is built, budgeted and exported by itself (`build(recipe, { piece: 'wall-b' })`; `kitOf(recipe)` lists them). A cliff of one variant is a single piece whose ends turn back, as a nose's do. A kit's face wants little `relief` (0.35 to 0.5): a face that stands far forward and back shows on a slope as separate teeth with ground between. For steep ground give a kit a deeper `bury` (the canyon kit has 1.5 m), so that no foot is left hanging where the slope falls away in front of it. A deeper foot costs bytes: at 2 m two of that kit's pieces went over the GLB budget.

## Kinds of rock

There is no "kind of rock" field: a kind is a set of values, and the recipes in `rocks/` are the examples to start from.

| Kind | What makes it | Examples |
|---|---|---|
| Sandstone | The defaults are a bedded sandstone: level beds, two joint sets, bands and stains, warm colours. A massive desert sandstone wall has beds and joints metres apart, so a piece is a few great panels with broad scars; a deep red; `stain` 1; `loss` 0 in a kit, since a fallen block that size leaves a gap through the row. | `canyon-wall`, `canyon-kit`; the boulders `cobble`, `block`, `sandstone-boulder`, `great-block` and `house-block` are bedded sandstone in the wall's colours |
| Granite | Thick beds standing in for sheeting, wide joints that lean and are mostly absent, `round` 1, no `recess`, no `bands`, `speckle`. | `granite-boulder`, `granite-kit` |
| Basalt | `columns`: the rock is a honeycomb of columns. A cliff is a colonnade: most columns run its whole height, some along the front are broken off low, a few have lost their tops. A boulder is a knob stepping up to its middle. Dark, `lichen`, a little pitted. | `basalt-kit` (10 m), `basalt-knob` (an outcrop 4.6 m across: smaller, its lowest level of detail could not keep its shape), `basalt-piece` (a fallen length of column, an ordinary block, for the talus) |
| Slate | Thin beds (0.28 m, standing for packets of cleavage) at a `dip` of 72 degrees, `recess` high so the plates stand unevenly, little rounding, `sheen`, blue-grey. | `slate-kit` |
| Limestone | Thick beds and wide joints, fewer than half of them present (`persist` 0.45: with most of them present the clefts rule the face into a grid), `solution`, `pits`, pale grey. | `limestone-block`, `limestone-kit` |

Boulders run from `pebble` (8 cm) through `cobble`, `sandstone-boulder`, `great-block` to `house-block` (11 m); the size class, and so the budgets, follows the largest dimension.
