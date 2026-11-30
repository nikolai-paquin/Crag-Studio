# An ask for Terrain: the sea, so sea rock can stand on real land

Written on 2026-11-29 in the Crag repo, at the owner's word, for a session in the Terrain repo. Nothing in Terrain was touched from here. It is a prompt to paste there.

## What Crag now makes

Rock in the sea (`docs/ROCK-LIST.md`, "Rock in the sea, made on 2026-11-29"): shore and under-water landforms (stacks, arches, reef walls, blue holes, blowholes, pillow mounds), covers painted in bands by `surface.tide`, sea-bed grounds (rippled sand, shingle, shell hash, silt, coral rubble) with `deep` (metres of water over them), and `createCaustics()`, the moving net of light the sun makes under water. A rock or ground can be stood and drawn right now; what it cannot do is know where the sea is.

## What is asked of Terrain

1. **A sea level and a tide range for each world**, in `world.json`: the height of mean water and the metres between low and high tide. Crag takes a piece's low water as its ground line and `tide` as the range, so a piece stood at the shore needs both to place it. *Crag has:* `surface.tide` per recipe. *Asked:* the two numbers per world.
2. **Water depth at a place**, as a function like the height one: sea level minus land, never below 0. It picks the sea-bed ground and sets `deep` on it. *Crag has:* grounds with `deep`. *Asked:* the function.
3. **Where the shore line and the kinds of sea floor lie**, as a mask picture like Terrain's others (a channel each for sand, shingle, reef, mud, or one picture of kind ids, whichever matches `streams.png`'s style). *Crag has:* a ground for each kind, and `createScatter()` reads a mask. *Asked:* the picture and the docs of its channels, so a ground can be chosen by place.
4. **Cut the land away under a blue hole and a blowhole.** Crag's pieces end at their own foot, so the shaft stops there. *Asked:* a hole in the land under a listed footprint, deep enough for the shaft (its depth is in the piece's bounds), so it goes on down.
5. **Draw the water.** The surface seen from below, light shafts, haze and the colour of depth. *Crag has only:* rock, the baked ground and the caustic light (`createCaustics`, which takes a place on the ground each frame); the studio's `underwater` lighting is for judging rock, not a water renderer. *Asked:* the water in Terrain's own renderer, with a spot light from `createCaustics` over the sea floor near the eye (and its fog colour the haze's).
6. **Stand landforms from a mask.** Stacks, arches and reef walls are pieces to be put along a shore or a reef edge. *Crag has:* `stand()` and `standMany()` for pieces at listed places. *Not done:* choosing the places from a mask picture. *Asked:* a mask of where such landforms go (and which kind), with a place list made from it written to `rock.bin` as the others are; Crag's `stand()` then stands them as boulders are.

## What done looks like

Terrain's first canyon, or a coast of its own, with a sea level: a shore of tide-banded rock, a sand and a reef floor under clear water, a blue hole cut through, with the frame time printed before and after.
