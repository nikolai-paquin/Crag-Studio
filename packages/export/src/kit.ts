// kit.json: what each piece of a recipe's kit is and how the pieces stand together (docs/EXPORT.md, "A kit"). Written
// beside the pieces' GLBs by the `crag` command and by the studio's "Export for game", so a game has one file to read.
import { collide, type KitPiece, type Piece, type Recipe, type Rock } from '@crag/core';

const JOINS = 'Walls stand in a row along x, each a width from the last, faces along +z. In the order listed they are cut side by side from one rock and join exactly; in any other order two walls meet at a joint and want about a tenth of a width of overlap. A cap is a wall for the rim of a face: stand it lower, its brow just above the ground behind, and its top goes under that ground at its back. A nose ends a row or stands by itself. A corner, a half-round buttress, stands where a face bends outward. Stand every piece of a row at the same height and the beds run through.';

/** What a game wants to know of a piece besides its mesh: a shape to collide with (its box, and a convex hull of a
 * few dozen corners, in millimetres' precision) and its average colour (sRGB, 0 to 255), for whatever is drawn in
 * its place far off. Written into the piece's GLB and into kit.json. */
export function gameFacts(piece: Piece) {
  // (the nought added turns a minus nought into a plain one, which is what a JSON file gives back)
  const three = (v: number) => +v.toFixed(3) + 0, c = collide(piece), maps = piece.levels[piece.levels.length - 1].maps;
  let colour: number[] | undefined;
  if (maps) { const sum = [0, 0, 0], n = maps.colour.length / 4; for (let i = 0; i < maps.colour.length; i += 4) { sum[0] += maps.colour[i]; sum[1] += maps.colour[i + 1]; sum[2] += maps.colour[i + 2]; } colour = sum.map((v) => Math.round(v / n)); }
  return { collision: { box: { min: c.box.min.map(three), max: c.box.max.map(three) }, hull: { positions: Array.from(c.hull.positions, three), indices: Array.from(c.hull.indices) } }, ...(colour ? { colour } : {}) };
}

/** One line of a kit file for a built piece: its name and file, its role, its box, and a cave piece's openings. */
export function kitEntry(part: KitPiece, rock: Rock) {
  const piece = rock.pieces[0], three = (v: number) => +v.toFixed(3);
  return {
    name: part.name, file: `${piece.name}.glb`, role: part.role, at: part.at, min: piece.bounds.min.map(three), max: piece.bounds.max.map(three),
    triangles: piece.levels.map((l) => l.triangles),
    ...gameFacts(piece),
    ...(piece.ports ? { ports: piece.ports.map((q) => ({ x: three(q.x), y: three(q.y), z: three(q.z), out: q.out })) } : {}),
  };
}

/** The kit file for a (normalised) recipe and its pieces' entries. */
export function kitFile(recipe: Recipe, pieces: ReturnType<typeof kitEntry>[]) {
  return { generator: 'crag', id: recipe.id, width: recipe.form.width, height: recipe.form.height, depth: recipe.form.depth, bury: recipe.form.bury, joins: JOINS, pieces };
}
