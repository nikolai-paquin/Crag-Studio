# What Crag would need from Terrain's world pack

Follow-up work in the Terrain repo, not done here. Terrain's pack (its `docs/WORLD.md`, "Where rock goes") says where rock stands. To choose, size and stand pieces well, Crag would also need:

0. **The surface the land is drawn with on steep rock (found in M1, and the most pressing).** Terrain pushes steep ground out from its height grid by its broken-rock relief, by up to 14 m in the first canyon. `height.png` does not hold that surface, so a piece stood by the pack is buried in the drawn ground or stands off it. Wanted, one of: the relief left off wherever `cliff.png` is set and a rock maker is in use (the pieces are then the near view and the grid the surface they stand on); or the displaced surface exported; or a mask and a fade, so the relief gives way to pieces near the eye and returns far off. The owner chose the fade on 2026-11-25; the ask is written out in full in `docs/TERRAIN-ASK-RELIEF.md`.
1. **The kind of rock, as a clean field.** Today `world.json` gives a ground-pack name and a free-text source. Wanted: a lithology (`sandstone`, `granite`, `basalt`, `slate`, `limestone`) and the Natural Textures preset id, at top level and, later, as a picture where a land has more than one rock.
2. **The beds.** Band height and offset at top level (today they are level, and only inside the embedded recipe), and a strike and dip, so beds line up along a canyon and across it.
3. **Joint directions for the land**, so faces across a valley share them.
4. **Faces as a list.** `cliff.png` says how much of each sample is cliff. Wanted: `faces.json` with each face's foot line, its top and foot heights and an id, or `cliffsIn` exported, so pieces need not be traced from a 5.9 m grid.
5. **`rock.bin`.** The ground's height interpolated (today the nearest sample's), the ground's normal, a seed per record for choosing a variant, and which outcrop a broken piece belongs to.
6. **Caves.** A profile for each, and either the hollow cut into `height.png` or a mask of where the land must be hidden.
7. **Wetness and shade usable for rock**, for moss, lichen and staining (`wet.png` may already do).
8. **Small things.** `rock.list.on` lists `cliff`, which never occurs; the normal's encoding in the docs (128 + 127 n) differs from the code (127.5 + 127.5 n); `turn` runs 0 to 2 pi and `facing` minus pi to pi; the pack on disk in `loop/shots/pack/first-canyon` predates `cliff.png` and `rock.bin`.

Until then Crag reads what the pack gives and derives the rest, as `PLAN.md` section 7 describes.
