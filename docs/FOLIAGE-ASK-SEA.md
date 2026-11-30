# An ask for Foliage: the living things of the sea

Written on 2026-11-29 in the Crag repo, at the owner's word, for a session in the Foliage repo. Nothing in Foliage was touched from here. It is a prompt to paste there.

## What Crag does, and does not

Crag makes rock. It leaves living things to Foliage (`docs/ROCK-LIST.md`, "Rock in the sea"), because they are thin, branching or soft, not closed solids at rock's budgets. Crag only paints a few of them as colour: barnacles, mussels, green and brown weed, coralline crust (`packages/core/src/surface.ts`). They are flat; nothing stands out from the rock.

## What is asked of Foliage

Plants and animals as geometry, each with its own recipe in Foliage's way:

1. **Corals:** branching (staghorn, finger), plate (table), brain, and a small massive head. For reef walls, bommies and the coral rubble grounds.
2. **Kelp and wrack:** a stipe and blades that sway, and bladder wrack for the shore. Kelp holdfasts grip rock; wrack sits in the mid tide.
3. **Seagrass:** a meadow on sand, drawn many at a time, like Foliage's grass.
4. **Anemones and sponges:** soft, in tubes, cups and fans, for rock pools and walls.
5. **Barnacle and mussel clusters as geometry:** Crag paints them as colour only, in bands; a cluster of real shells would stand over the paint.

## What Crag can tell Foliage about a rock

So the things sit where they live. A rock's `surface.tide` is the range in metres between low and high water; its low water is the piece's ground line (height 0). Heights below are shares of that range, `at = height / tide`:

- coralline crust: below 0.45 (thickest low and shaded)
- brown weed: below 0.3; green weed: below 1.05, on faces that look up
- mussels: 0.2 to 0.62
- barnacles: 0.5 to 1.02
- splash zone (bare, pale): about 0.98 up to 1.1 and more

The face's direction helps: weed on the faces that look up (normal y over 0.1), crust and sponge in shade and under overhangs, mussels and barnacles on any face in their bands. Under water, a depth (`deep` on a ground) says how much light reaches: corals and kelp want shallow, sponges and anemones can go deep.

## What done looks like

A shore piece of Crag's, stood in Foliage's viewer with its tide bands and real kelp, wrack, and a mussel bed laid over the bands where the paint is, and a reef wall with coral heads on it, each with its triangle count and frame time.
