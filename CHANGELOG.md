# Changelog

## 0.1.0 (2026-11-30, not published)

- The three packages are version 0.1.0 and no longer marked private; `@crag/three` and `@crag/export` ask for `@crag/core` `^0.1.0`. Each carries a README and the licence. `@crag/export` now ships its type declarations (it pointed at source that was not in the package).
- The README says what the tool makes today. Packed, installed into an empty project outside the repository, and used from there: a build, a GLB, the adapter and the `crag` command, with types checked.

## M3, kinds of rock (2026-11-27, in review)

- Columnar rock (`fabric.columns`, `columnVary`): a body of its own, columns as the cells of a jittered honeycomb, each ending at its own height.
- `weather.solution` (widened joints; runnels down a cliff's face, in the maps), `surface.speckle`, `sheen` and `pits`. Dip up to 85 degrees. Boulders down to 5 cm.
- After the reference photographs (2026-11-27): a basalt cliff is a colonnade (columns the full height, stubs at the foot); `surface.lichen`; `basalt-piece`.
- After the reference photographs: the sandstone wall and kit are massive (thick beds, wide joints, broad scars, a deeper red, darker stains).
- After review: `solution` widens the steep joints only, and runnels come in patches; the limestone and granite walls no longer show a grid.
- Kits (walls, cap, nose, corner) for granite, basalt, slate and limestone, in place of their single walls; columnar rock has a cap and a corner; rows are spaced by no more than 3 m of a piece's depth.
- Standing: a piece is sunk by at most 3 m of its depth, so the faces of deep kits show on a steep slope.
- A cap keeps the blocks that reach into its window, so its top runs its whole width; pieces on the rim of a face stand up to 1.5 m further out.
- Standing: `front` (how far a kit's pieces reach in front of their origins) sets how deep they are sunk; a corner only at a bend of 60 degrees or more and never beside another; a shorter step where the face turns; pieces at the foot of a face stood out to where the steep ground ends; no top more than a tenth of a height above the ground behind.
- `scripts/cover.mjs`: how much of the test slope shows as bare ground through a kit; in the gate, at most 1% above the foot.
- A slate slab, for the slate kit's talus.
- A new kind, `outcrop`: rock in place standing out of the ground, a stack of blocks narrowing by `taper`. `weather.corestone` weathers each block into a rounded stone joined smoothly to its neighbours (any kind may use it). A granite tor and a sandstone knob.
- Standing: an outcrop piece on each rock of the land's list that lies on a face. The slope page takes `&outcrop=`.
- A new kind, `cave`: a passage with the rock round it, in ten parts that all join (mouth, tunnel, chamber, pillar, squeeze, rise, end, two bends, a fork), each carrying its `ports`. A limestone cave and a lava tube.
- A new kind, `dripstone`: a stalagmite, a stalactite and a column; with `group`, a cluster and a fringe.
- The stage can draw a frame from inside a piece (`lookFrom`); `createKit` takes places along z and y as well as x.
- For games: `loadRock()` reads the exporter's GLB with its levels of detail, so nothing is built at load; `standMany()` draws every copy of a level in one draw call, with a dithered cross-fade between levels and near copies kept in the shadow map; `standRock()` takes a loaded rock. The line bench measures both ways.
- `detail` (a build option, the command's `--detail`, the studio's Detail menu): a share of each level's triangle budget, for lighter rock. The studio's Export button writes every piece of a kit with its `kit.json`, and a Game ready button beside it shows the lighter rock. The lowest level is kept whole at any detail, so the far outline holds.
- A new kind, `landform`: rock in a shape of its own, nineteen shapes (stack, spire, fin, ledge, dome, pavement, arch, hoodoo, cone, face, cluster, split, column, column-length, flowstone, curtain, terrace, crystals, geode), with `undercut`, `overhang`, `bench`, `gully`, `curve`, `hollows` and `flutes`.
- A new kind, `masonry`: worked stone in courses; a kit of wall, corner, tower, battlement, slit and gate, and ruin, steps, paving, bridge and plinth.
- Sets of stones: `variants` on a boulder or a landform gives up to four stones from one recipe.
- Covers on any rock: moss, snow, wet, desert varnish, salt, soot, a water line. Veins and ore. Pebbles, folding, cross-bedding, ropes, flint.
- For games: a collision shape (box and convex hull) and an average colour in every GLB and in `kit.json`; `standLine()` stands a kit along a line; `standCave()` stands a cave from a record; `createColumnField()` draws far basalt as instanced prisms.
- Stone ground: `buildGround()` bakes a tiling square of gravel, cobbles or scree from a recipe's stones (`crag ground` writes it), `createGroundMaterial()` draws it, and `createScatter()` stands real stones round the eye with a cap on their number. The ground is drawn with depth and never repeats (patches with a throw each, joined by stone height). Five grounds are in `grounds/` and in the studio's list: a gravel lot, raked gravel, a dry riverbed, a shingle beach and a scree slope.
- Any shape in any rock: `dress(shape, rock)` in core and the studio's Rock type menu put one recipe's rock on another's shape.
- 82 boulders of rock types from Wikipedia's list of rock types (andesite to taconite).
- Rock in the sea: eight more landform shapes (`pools`, `grooves`, `bluehole`, `blowhole`, `pillows`, `tube`, `chimneys`, `armour`); `weather.scallops` and `weather.borings`; sea covers (`tide`, `splash`, `barnacles`, `mussels`, `algae`, `coralline`, `silt`, `crust`); 45 recipes of shore, sea-floor and harbour rock.
- Sea-bed ground: `buildGround()` takes wave and current ripples, shells or coral branches in place of stones, and a lightness and colour for the fine stuff; the ground material takes a wet band; eleven grounds of sea floor and shore.
- Under water: `createCaustics()` in the adapter; the stage's fifth lighting, `underwater`; a ground with `deep` is shown under water on the ground page.
- The studio's level switch, as Foliage has: Detailed, Game near and Game far over the stage (the Detail and Level menus under three names, with level 2 or 3 for far), and "At its distance", which stands the camera at eye height at the range that form is meant for (`Stage.setRange()`). Scripts: `cragStudio.setForm()`, `setAtDistance()`.
- Follow-up: a reef wall kit, sea shells and seabed boulders; ripples that fork and bend; the ground page's Export and `crag ground <ground.json>`; many-sided crystals (`surface.speckle`); `exportGLB`'s `most` and `crag export --fit`; voussoirs in masonry's gate and bridge; `setWet()` on a built rock and a Wet slider in the studio; `weather.recess` sets how proud a heap's stones stand; asks for Terrain and Foliage on the sea.
- Recipes: about ninety more, in `rocks/landform`, `rocks/masonry`, `rocks/boulder` and `rocks/cave` (`docs/ROCK-LIST.md` says which answers which need).
- Recipes: granite, basalt, slate and limestone walls (now kits); granite, basalt and limestone boulders; a pebble and a house-sized block.
- The five items left over (2026-11-29): lichen in colonies (`lichen.ts`, `surface.lichenSize`; the 18 recipes that had lichen change); clear ice (`surface.clear`, the glTF transmission, ior and volume extensions); a wall scribed to a crag (masonry's `crag-plinth`, `form.rock`, `form.rockVary`, `surface.rockColour`, `rockDark`); kits cut for rows (`form.tiers`: `wall-a@1` and so on, raised in the same rock, stood by `standLine`); `standMask`. The basalt kit's lichen eased 0.4 to 0.3 to keep its corner within 3.5 MB.

## M2, the cliff kit (2026-11-26 to 2026-11-27)

- Cliff kits: `form.variants` gives walls cut side by side from one formation, a cap for the rim of a face, a nose, and a corner for outward bends. Each piece is built, checked and exported by itself; `crag export` writes one GLB a piece and `kit.json`.
- `stand()` lays cliff pieces in level rows along a face, from the top down, walls taking turns, caps along the rim, corners at outward bends and a nose at each end, neighbours at one height, close enough that a steep face is rock from top to bottom; fallen stones below (`talus`).
- After review (2026-11-27): rows closer, so fewer gaps; a row always at the very foot of a face, standing deeper; talus at the foot only; `vary`, so pieces differ as stood; the canyon kit has three walls; the studio's Piece menu.
- The foot blend (`createFoot()` in `@crag/three`): the land's ground faded onto each stood piece where it meets the land.
- The studio's Piece menu (the first piece, the whole kit in a row, or any one piece), and a test slope (`slope.html`). `scripts/look.mjs` and `scripts/slope.mjs` take pictures of both.

## M1, a boulder and a cliff piece in the first canyon (2026-11-25)

- Weathering on the outer shape: rounded outer edges, joints as cracks, soft beds standing back, corners broken by flat cuts, beds and joints that wander.
- The `cliff` kind. Pieces cut flat below their bury depth.
- Sandstone bands and stains.
- `stand()` and `standRock()`; the canyon bench (`npm run bench`); review sheets (`npm run review`).
- Core's own sine, cosine and length, so Node and every browser build the same bytes.
- After review (2026-11-26): faces made of the scars of what has broken off them; a boulder broken to a many-sided lump; a wall's face in pillars; joints that lean (`fabric.lean`) and swing.

## M0, foundation (2026-11-25)

- Project setup copied from Foliage: workspaces, TypeScript, Vite, Vitest, the studio's shell, the loop's files, the guard, the gate.
- `@crag/core`: the rock mass as a field (beds and two joint sets, irregular spacing, blocks kept and lost, rounding and opened joints), dual contouring to a closed mesh, four levels by quadric error, charts by face direction, baked colour, normal, occlusion/roughness and height maps.
- `@crag/three`: rock meshes with their maps and levels, and the stage.
- `@crag/export`: GLB with `MSFT_lod`, a baseline JPEG encoder, the `crag` command.
- Studio at port 5211 with `window.cragStudio`.
- Three rocks: `cobble`, `block`, `great-block`, one per size class.
