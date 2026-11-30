# What rock there is still to make

Written on 2026-11-27 at the owner's request, and brought up to date on 2026-11-29 (what has been made since is struck through or moved to "What exists today"; what the owner's game task asks for is marked **game**): the shapes, the kinds of rock and the uses a large open-world game needs (cliffs, caves, castle walls, rivers, mountains, dried-up riverbeds and the rest), set against what Crag makes today. It is a list to choose from, not a plan: nothing here is scheduled, and the order at the end is a suggestion.

Each line says what it would take:

- **recipe**: new values in a recipe file; no new code.
- **stand**: a new rule in `stand()` for where and how pieces go on a land.
- **code**: new code in `packages/core` (a new way of shaping or colouring rock).
- **kind**: a new kind of piece, with its own schema, checks and (the owner's to set) budgets.

## What exists today

| | |
|---|---|
| Kinds of piece | `boulder` (5 cm to 12 m), `cliff` (a wall piece; with `variants`, a kit of walls, cap, nose and corner), `outcrop` (a tapering stack weathered to rounded stones), `cave` (ten parts that join at ports), `dripstone` (single growths, a cluster, a fringe) |
| Kinds of rock | Sandstone (bedded and massive), granite, basalt (columnar), slate, limestone |
| Recipes (23) | Boulders: pebble, cobble, block, sandstone boulder, great block, house block, granite boulder, limestone block, basalt knob, basalt piece, slate slab. Cliffs: canyon wall; kits (walls, cap, nose, corner) in sandstone, granite, basalt, slate and limestone. Outcrops: granite tor, sandstone knob. Caves: limestone cave, lava tube. Dripstone: single growths, a cluster and fringe |
| Standing | Rows of cliff pieces along a face from foot to rim, caps on the rim, corners at sharp outward bends, talus at the foot, a foot blend; outcrops on Terrain's face records |
| Surface | Bands, stains, speckle, sheen, pits, a first lichen |
| For a game | Built rock loaded from GLB (`loadRock`), many copies in one draw call a level (`standMany`), lighter levels on request (`detail`, the studio's Game ready button) |

## What was made on 2026-11-29, and what was not

The owner asked for the whole list in one night. This says which recipe answers which line, so that each can be judged; the tables further down are the list as it stood before. "Made" means it builds as a closed solid at four levels; whether it looks right is the owner's call. Most are single pieces of a new kind, `landform` (a shape first, the rock's fabric cut into it), not kits.

| Asked for | Recipe (in `rocks/`) |
|---|---|
| Overhang and undercut wall | `overhang-wall`, `undercut-wall`, `rock-shelter` |
| Inward corner | `inward-corner` |
| Ledge and bench | `bench-face`, `ledge-outcrop` |
| Buttress, pillar, fin | `buttress`, `rock-pillar`, `hogback-fin` |
| Natural arch | `natural-arch` |
| Chimney and gully | `chimney-face`, `couloir-headwall` |
| Talus cone as one piece | `talus-cone` |
| Dry waterfall | `dry-waterfall` |
| Column field for distant basalt | `createColumnField()` in `@crag/three` (not a recipe) |
| Tall faces in tiers | `standLine(..., { tiers })` with a kit built with `form.tiers`: each row from pieces cut where it stands, the beds running on from row to row (no recipe in `rocks/` uses it yet) |
| Crag, ledge outcrop, fin and hogback, tilted slab, pavement, whaleback | `slate-crag`, `quartzite-crag`, `gneiss-crag`, `ledge-outcrop`, `hogback-fin`, `schist-fin`, `tilted-slab`, `limestone-pavement`, `whaleback` |
| Stone sets | `scree-stones`, `gravel-stones`, `desert-pavement-stones` (four stones each) |
| River-rounded boulders and cobbles | `river-boulders`, `river-cobbles` |
| Slabs, flags, shards | `flagstones`, `slate-shards` |
| Split boulder, balanced rock, boulder cluster, jam | `split-boulder`, `balanced-rock`, `boulder-cluster`, `boulder-jam` |
| Column lengths and a standing column | `basalt-column-lengths`, `basalt-column`, `basalt-column-group` |
| Larger caverns, sea cave | `great-cavern`, `sea-cave` (the cave kit's ten parts each) |
| Flowstone and curtains | `flowstone`, `cave-curtain` |
| Spire, needle, pinnacle | `granite-spire`, `rock-needle`, `pinnacles`, `tuff-cones` |
| Ridge and arête; headwall and couloir | `ridge-arete`, `couloir-headwall` |
| Ice-polished slab, erratic, moraine boulders, snow on ledges | `ice-polished-slab`, `erratic`, `moraine-boulders`, `snowy-crag` |
| Gorge wall, cut bank, waterfall step | `gorge-wall`, `cut-bank`, `waterfall-step` |
| Mid-stream boulders with a water line, gravel bar | `midstream-boulders`, `gravel-bar` |
| Potholes and fluted bedrock | `potholed-bedrock`, `fluted-bedrock` |
| Sea cliff with a notch, sea stack, wave-cut platform | `sea-cliff`, `sea-stack`, `wave-cut-platform` |
| Tide-line rock, beach boulders, shingle | `tide-rock`, `beach-boulders`, `shingle` |
| Ashlar wall kit | `ashlar-wall-kit` (wall, corner, tower, battlement, slit, gate) |
| Rubble and dry-stone wall, plinth, ruin | `rubble-wall`, `dry-stone-wall`, `bedrock-plinth`, `castle-ruin` |
| Quarry face, steps and paving, bridge arch | `quarry-face`, `stone-steps`, `flag-paving`, `cobbled-road`, `bridge-arch` |
| Standing stone and cairn | `standing-stone`, `cairn` |
| Ore veins, crystal cluster, geode | `ore-vein-wall`, `quartz-vein-boulder`, `crystal-cluster`, `geode` |
| Quartzite, marble, dolomite, shale, scoria, chalk, schist, tuff | `quartzite-crag`, `marble-block`, `dolomite-ledges`, `shale-bank`, `scoria-heap`, `chalk-cliff`, `schist-fin`, `tuff-cones` |
| Slickrock, conglomerate, gneiss, aa and pahoehoe, obsidian | `slickrock-dome`, `conglomerate-boulder`, `gneiss-crag`, `aa-lava`, `pahoehoe-lava`, `obsidian-block` |
| Travertine, badlands and hoodoos, coral | `travertine-terrace`, `badlands-hoodoos`, `badlands-ridge`, `reef-rock` |
| Glacier ice and packed snow | `glacier-serac`, `ice-wall`, `packed-snow` (recipes of the landform kind, in ice's colours; not a kind of their own) |
| Covers | `surface.moss`, `snow`, `wet`, `waterline`, `varnish`, `salt`, `soot` on any rock; shown on `mossy-boulder`, `varnished-wall` and others |
| A collision shape for each piece | In every GLB and `kit.json` (`docs/EXPORT.md`) |
| Standing a kit along a line or mask | `standLine()` (a line), `standMask()` (a mask: loose pieces scattered, a kit along its edge) |
| Caves stood on a land | `standCave()` from a cave record; not tried in Terrain's canyon |

Not done, or done only in part:

- **Budgets for the new kinds were not set**, since they are the owner's. Every new piece is held to the existing numbers for its size (stone, boulder, block, cliff piece), and several were made plainer to fit them.
- **A fuller lichen**: done on 2026-11-29 (`lichen.ts`): round colonies in five kinds that meet along dark lines, more on open faces and tops, `surface.lichenSize`. No bias to a shaded side, since a recipe has no north.
- **Tide-line weed, a wet and a dry state as a switch, a bedrock plinth joined to a crag**: the covers are fields of a recipe, not states; the plinth was a battered wall; a wall scribed to a crag is now its own work (`crag-plinth`, recipes `crag-plinth` and `castle-crag`), one closed piece, not yet tried beside an outcrop kit.
- **The new shapes stood on a land by `stand()`**: only cliff kits, boulders and outcrops are stood from Terrain's land. A landform is stood by `standMask()` from a game's own mask, or by hand.
- **Masonry's arch has no voussoirs**: the courses run straight through to the opening.
- **Ice** was rock in ice's colours; `surface.clear` now lets light through it (`clear-ice-block`; the three older ice recipes are as they were). It still has no crevasses of its own.

## Rock in the sea, made on 2026-11-29

The owner asked for a list of what rock under water and in the ocean needs, then for all of it. Decided without asking, as told: living things (coral, kelp, anemones) are left to Foliage; concrete (tetrapods, sea-wall blocks) is not rock and is left out; sand ripples are in; the underwater view is the studio's own and simple.

- **Shapes** (landform): `pools`, `grooves`, `bluehole`, `blowhole`, `pillows`, `tube`, `chimneys`, `armour`. **Weathering**: `scallops`, `borings`. **Covers**: `tide`, `splash`, `barnacles`, `mussels`, `algae`, `coralline`, `silt`, `crust`.
- **Shore**: rock-pool platform, tidal notch cliff, blowhole, skerry, reef flat, beachrock slabs, shore boulders (a set of four), bored shore rock, lava sea-entry cliff.
- **Under water**: reef wall, spur and groove, bommie, seamount pinnacle, swim-through arch, blue hole rim, pillow lava mound and wall, lava tube length and skylight, drowned basalt columns, black smoker chimneys, carbonate towers, tufa towers, stromatolites, submarine canyon wall, trench wall, seep carbonate pavement, manganese crust slab, scalloped channel wall, dropstone.
- **Worked stone**: harbour wall, drowned steps, sunken ruin, pier footing, breakwater armour stone.
- **Kinds of rock**: reef limestone, beachrock, pillow basalt, vent sulphide, seep carbonate; and small stones for grounds: manganese nodules, maerl, coral rubble, shell fragments, sand pebbles. (Coquina, hyaloclastite, tufa, a sea cave and a lava tube cave were there already.)
- **Grounds** (`grounds/`): rippled sand, current-rippled sand, shell hash, coral rubble, pebble seabed, cobble seabed, silt floor, manganese nodule field, pillow lava floor, maerl bed, tidal shingle (with a wet band).
- **Under water in the studio**: lighting 5 on the rock page; any ground with `deep` on the ground page.

Not done, and why:
- **The reef wall is one face, not a kit of joining walls.** A cliff kit must pass the slope's bare-ground check, and a wall with an overhang and a bench is the landform's work; a reef kit would be the limestone kit with the reef's surface.
- **A blowhole's shaft and a blue hole's shaft end at the piece's own foot.** The land under them has to be cut by Terrain for the hole to go on down.
- **Barnacles and mussels are colour only**, not bumps; **flow scallops are not on the cave kind** (cave.ts has its own walls); **curved ripples that fork** are not made (ripples bend but each runs right across the square).
- **No water surface from below, no light shafts, no particles.** Terrain's to draw.
- **Shells and coral branches are in the baked ground only.** The stones stood round the eye on those grounds are small rounded stones, since a shell is too thin to be a closed mesh at these budgets.

## The follow-up of 2026-11-29 (the owner: "go ahead and do all of this")

Done: a reef wall kit (the limestone kit's walls in the reef's surface); sea shells as stood meshes (`shell`); seabed boulders for the grounds under water; ripples that bend more and fork; an export button on the ground page and `crag ground` reading a ground file; many-sided crystals in place of square ones; phonolite and komatiite made less ragged; a file fitted to its budget when a shape is put in another rock; the scree's depth eased so its stones' sides stretch less; voussoirs in masonry's arches; a wet and dry switch at run time; the heaps' stones a little prouder (`weather.recess`); cheaper caustics on the ground page; written asks for Terrain (`docs/TERRAIN-ASK-SEA.md`) and Foliage (`docs/FOLIAGE-ASK-SEA.md`).

Still not done, and why:
- **Coral branches as stood meshes.** A thin rod loses about 8% of its volume at a stone's lowest level (40 triangles) whatever its seed or proportions, and the limit is 5%. They stay in the baked ground; the stones stood on that ground are small rounded coral rubble.
- **Heaps much prouder than they are.** The same limit: past about a quarter of a stone standing out, the lowest level fails.
- **Holes that go on down, and living things**: asked of Terrain and Foliage, not done here.
- **From the earlier list**: budgets of their own for the new kinds (the owner's to set). Built on 2026-11-29: a fuller lichen; a wall on a crag (`crag-plinth`); a kit cut for rows (`form.tiers`, recipe `canyon-kit-tall`) so beds and joints run on from row to row along `standLine`; `standMask` (loose pieces and kits stood from a mask); clear ice (`surface.clear`). Left in them: `stand()` does not stack a tiered kit's rows (its rows follow the ground); `standMask` and tiered rows are not shown anywhere in the studio or bench; lichen has no shaded side.

## 1. Shapes still to make

### Cliffs and faces

| Shape | For | Needs |
|---|---|---|
| ~~A kit for each kind of rock~~ (made 2026-11-27) | Any cliff not of sandstone | done |
| Tall face: pieces made to stack in tiers with the beds running through | Faces over 12 m, canyon walls, mountain walls | stand, a little code |
| Overhang and undercut wall | Shelters, the foot of soft-bedded cliffs, river-cut banks | code |
| Inward corner of its own (today two walls crossing) | Alcoves, the heads of side canyons | code |
| Ledge and bench | Paths along a face, places to stand things | code |
| Buttress, pillar, fin | Free-standing rock in front of a face | recipe, some code |
| Column field: many-sided prisms of stepped height, drawn as copies, in the built basalt's colours (**game**) | Long basalt cliffs far off, and the gaps between built pieces | code in the adapter |
| Natural arch, window | Landmarks | code |
| Chimney and gully | Climbable breaks in a face; where water comes down | code |
| Talus cone and scree apron as one piece | The foot of every cliff seen from far off | kind |
| Dry waterfall (pour-off) and plunge-pool wall | Dried riverbeds, canyon heads | code |

### Outcrops (planned for M4)

| Shape | For | Needs |
|---|---|---|
| ~~Knob, tor~~ (made 2026-11-28); crag | Hilltops, moorland | the kind exists; a crag is a recipe |
| Ledge outcrop: one bed standing out of a slope | Hillsides, forest | kind |
| Fin, hogback, tilted slab | Dipping beds breaking the ground in lines | kind |
| Bedrock pavement and whaleback | Glaciated ground, riverbeds, clifftops | kind |

### Loose rock

| Shape | For | Needs |
|---|---|---|
| Stone sets: a handful of variants per size, made to be scattered by the thousand | Scree, gravel, riverbeds | recipe, stand |
| River-rounded boulders and cobbles | Rivers, beaches, dried riverbeds | recipe (rounding exists; a wet line and smoother skin are code) |
| Slabs, flags and shards | Slate and flagstone country, stepping stones | recipe |
| Split boulder, balanced rock, boulder cluster | Landmarks, cover | recipe, stand |
| Boulder jam | Narrow canyons and dry riverbeds | stand |
| True many-sided column lengths, and a standing column piece (**game**) | Basalt talus (today a plain block), causeways | code |

### Caves (planned for M4)

| Shape | For | Needs |
|---|---|---|
| ~~Mouth, tunnel (straight, bend, fork), end~~ (made 2026-11-28) | Cave systems | made; still to stand from Terrain's cave lines |
| ~~Chamber~~ (made 2026-11-28, with a pillared one, a squeeze and a rise); larger caverns | Large caverns | made up to about twice the passage's size |
| ~~Stalactite, stalagmite, column~~ (made 2026-11-28, with a cluster and a fringe); flowstone, curtain | Limestone caves | the kind exists; flowstone and curtains are new code |
| Rock shelter | Overhangs people can stand under | code (with the overhang above) |
| ~~Lava tube~~ (made 2026-11-28) | Volcanic ground | done |
| Sea cave | Coasts | recipe once tunnels exist |

### Mountains

| Shape | For | Needs |
|---|---|---|
| Summit crag, spire, needle, pinnacle | Peaks and skylines | recipe, some code |
| Ridge and arête pieces | Mountain crests | kind or stand |
| Headwall and couloir walls | Cirques, gullies | stand (tall faces above) |
| Ice-polished slab and perched erratic | Glaciated valleys | code (polish, striations) |
| Moraine boulders | Valley floors | recipe |
| Snow lying on ledges and tops | Anything above the snow line | code (a cover, with moss and lichen) |

### Rivers and dried-up riverbeds

| Shape | For | Needs |
|---|---|---|
| Gorge wall: water-smoothed and undercut at the foot | River canyons | code |
| Bedrock bank and cut bank | River edges | recipe, stand along Terrain's rivers |
| Waterfall lip and step | Falls and rapids | code |
| Mid-stream boulders with a water line | Rapids | recipe, a water-line cover |
| Gravel bar and cobble bed | Shallows, dry beds | stone sets above |
| Potholes and fluted bedrock | Bedrock riverbeds, dry or wet | code |
| Desert pavement and wash-bank of pebbly rock | Wadis | recipe once conglomerate exists |

### Coast

| Shape | For | Needs |
|---|---|---|
| Sea cliff with a wave-cut notch, sea stack (**game**), wave-cut platform | Shorelines | code (the notch), recipe |
| Tide-line rock: dark, pitted, with a weed line | Shore | a cover |
| Beach boulders and shingle | Beaches | stone sets |

### Worked stone: castle walls and the like

This is a different thing from natural rock and wants its own kind. It is worth saying that the first version of Crag's cliffs came out looking like masonry by accident; made on purpose it is the same machinery, with courses and mortar.

| Shape | For | Needs |
|---|---|---|
| Ashlar wall kit: straight, corner, curved (tower), battlement, arrow slit, gate arch, buttress | Castles, town walls | kind (`masonry`) |
| Rubble and dry-stone wall | Field walls, poorer buildings, ruins | kind |
| Bedrock plinth: where a wall stands on a crag | Castles on rock | stand, a join between kinds |
| Ruin pieces: broken wall end, fallen blocks, rubble heap | Ruins | kind, stone sets |
| Quarry face with benches and tool marks | Quarries | code |
| Cut steps, paving, cobbled road | Paths | kind |
| Bridge arch | River crossings | kind |
| Standing stone, cairn, boundary stone | Landmarks | recipe |

### Inside the rock (planned for M5)

| Shape | For | Needs |
|---|---|---|
| Ore veins, in any piece | Mining | code (planned) |
| Crystal cluster, geode | Caves, loot | kind |

## 2. Kinds of rock still to make

| Rock | What marks it out | Where a game uses it | Needs |
|---|---|---|---|
| Slickrock sandstone (domes, cross-bedding) | Smooth rounded masses, sweeping curved laminae, few joints | Desert | code (rounding of whole masses) |
| Shale and mudstone | Thin, weak, crumbling to slopes of small plates | Badlands, the soft layer under a cliff | recipe, stone sets |
| Conglomerate | Pebbles set in a matrix, knobbly | Old riverbeds, wash banks | code (pebbles in the surface) |
| Chalk | White, soft, with lines of dark flint | Sea cliffs, downland | recipe, a little code |
| Thin-bedded limestone and dolomite | Many thin level beds, stepped | Mountains, canyons | recipe |
| Travertine and tufa | Rippled, terraced, porous | Springs, waterfalls | code |
| Clay badlands and hoodoos | Fluted soft slopes, capped pillars | Deserts | code |
| Massive lava: aa and ropy pahoehoe | Rubbly or rope-textured black flows | Volcanic fields | code |
| Scoria and cinder | Red-black, full of holes | Cinder cones | recipe (pits) |
| Obsidian | Black glass, shell-shaped fracture | Volcanic ground, loot | code (conchoidal fracture, gloss) |
| Tuff | Pale, soft, carved into cones and caves | Cave towns | recipe, code |
| Gneiss | Banded, folded | Mountain cores, shields | code (folded bands) |
| Schist | Foliated, glittering, splits into wavy plates | Mountains | recipe, a little code |
| Quartzite | Hard, pale, angular blocks | Ridges, scree | recipe |
| Marble | White or veined, weathers like limestone | Mountains, quarries, worked stone | recipe |
| Glacier ice and packed snow | Blue-white, crevassed | High mountains | kind (Terrain already marks ice) |
| Coral and reef rock | Rough, holed, pale | Tropical shores | code |

Covers that go on any rock, most of them planned for M5: moss, a fuller lichen, a wet and a dry state, a water line, snow, desert varnish, salt crust, soot.

## 3. Uses, and what each would be built from

| Use | Built from | Have today |
|---|---|---|
| Desert canyon | Sandstone kit, tall faces, talus, pour-offs, boulders | The kit, talus, boulders, a knob |
| Mountain range | Granite, gneiss or limestone kit; tall faces; spires; ridges; scree sets; snow | Granite and limestone kits, a boulder each |
| Cave system | Cave kind; dripstone; cave floor stones | Two caves of ten parts, dripstone; not yet stood on a land |
| River valley | Gorge walls, banks, rounded boulders, gravel sets, waterfall steps | Nothing made for water |
| Dried-up riverbed | Rounded cobble sets, boulder jams, polished and potholed bedrock, cut banks | Cobble and pebble, one each |
| Castle on a crag | Outcrop kit, masonry kit, the plinth between them | Nothing |
| Ruins | Masonry ruin pieces, rubble, standing stones | Nothing |
| Coastline | Sea cliff, stack, platform, shingle | Nothing made for the sea |
| Volcanic ground | Basalt colonnade, lava flows, cinder, lava tube | The basalt kit, a lava tube |
| Karst upland | Limestone pavement, runnels, cave mouths | Limestone kit and block, a cave mouth |
| Slate and quarry country | Slate kit, shards, quarry face | Slate kit and slab |
| Forest and moor | Mossy boulders, tors, ledge outcrops | Boulders and a tor, without moss |
| Glaciated valley | Polished slabs, erratics, moraine, headwalls | Nothing |
| Badlands | Clay slopes, hoodoos, shale | Nothing |

## 4. What every use needs that is not a rock

- ~~**Many pieces drawn cheaply.**~~ Made 2026-11-29 for one piece at a time (`standMany`); a whole stood kit still goes through `standRock`, one object a piece.
- **Something to collide with** (**game**). No collision shape is exported yet: a box or a convex hull for each piece, written beside it.
- **Placing along a line or a mask** (**game**). `stand()` reads Terrain's cliff picture; a game with its own land wants to give a line and a side and have a kit's walls stood along it.
- **Terrain telling Crag more:** the kind of rock at a place, the beds' direction, faces as a list, caves as profiles (`docs/TERRAIN-ASKS.md`), and its own relief standing down where pieces stand (`docs/TERRAIN-ASK-RELIEF.md`).
- **Budgets for new kinds.** Outcrops, cave pieces and dripstone have numbers. Masonry, stone sets, the column field and ice have none; they are the owner's to set.

## 5. A suggested order

1. **The game task's remaining items:** collision shapes, standing along a line, the column field, a sea stack and a standing column piece. They make what exists usable in the owner's island.
2. **Finish M4:** ledge and fin outcrops; cave pieces stood from Terrain's cave lines.
3. **Loose rock by the thousand:** stone sets, river-rounded stones, slabs and shards. Mostly recipes.
4. **Tall faces and overhangs:** the two things most cliffs in a game need that Crag cannot do.
5. **Water and coast:** gorge walls, banks, waterfall steps, the sea-cliff notch, the water line.
6. **M5 as planned:** veins, and the covers (moss, snow, wet).
7. **More kinds of rock,** cheapest first: quartzite, marble, thin-bedded limestone, shale, scoria and chalk are recipes or nearly; conglomerate, gneiss, lava, obsidian, slickrock and badlands are new code.
8. **Masonry:** castle walls and ruins, as a kind of its own.
9. **The rest by need:** mountains' spires and ridges, ice, travertine, coral.

Items 3 to 5 and 7 to 9 are beyond the approved plan. Each wants the owner's yes, and for new kinds a budget, before it is built.
