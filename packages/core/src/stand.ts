// Standing pieces on land: from where Terrain says rock is, to a list of which piece stands where, how turned and
// how large. A pure function over plain arrays, the same shapes as the files of Terrain's world pack (its
// docs/WORLD.md, "Where rock goes"): the height grid, the cliff share of each sample, and the list of loose rocks.
//
// Loose rocks. Each of Terrain's rocks that is large enough becomes a boulder: scaled to its width, turned as it
// says, a little squashed or stretched to its height-over-width, its ground line on the ground.
//
// Cliffs. Samples that are mostly cliff are taken steepest-share first; a piece is stood at each unless one already
// stands near (nearer than most of a piece's width along the face, or its depth up and down the slope). The piece
// faces the way the ground falls. A slope is not a wall, so the piece is sunk until only its upper third stands above
// the ground behind it: what shows is a riser somewhat taller than the slope climbs over the piece's depth, and a
// ledge on top. Slopes covered this way read as bands of rock stepping up, with the land's own surface between.
//
// What this does not yet do (M2): choose among pieces, line beds up from piece to piece, turn corners, cap tops.

import { hyp } from './kit';
/** Land as Terrain's pack gives it. Sample (i, j) is at index j * size + i; i runs east, j south; the middle of the
 * land is the origin; heights in metres. */
export interface Land {
  size: number;
  /** Metres along each side. */
  extent: number;
  height: Float32Array;
  /** How much of each sample is cliff, 0..255. */
  cliff: Uint8Array;
  /** Loose rocks, seven numbers each: metres east, metres south, ground height, width, turn (radians), height over
   * width, and what it lies on (5: an outcrop on a face). */
  rocks: Float32Array;
}

/** A piece that can be stood: its id and its size as built, metres. */
export interface StandPiece { id: string; kind: 'boulder' | 'cliff'; width: number; height: number; depth: number }

/** One piece stood: where its origin goes (x east, y up, z south), its turn about the upright (radians, by which
 * its own +z comes to face `turn` round from south toward east), and its scale along its own three axes. */
export interface Standing { piece: string; kind: 'boulder' | 'cliff'; x: number; y: number; z: number; turn: number; scale: [number, number, number] }

export interface StandOptions {
  /** Stand pieces only within `radius` metres of (x, z). */
  around?: { x: number; z: number; radius: number };
  /** The narrowest loose rock worth a boulder of its own, metres (default 0.8; smaller ones are Terrain's to draw). */
  smallest?: number;
  /** The most cliff pieces to stand (default 400). */
  most?: number;
}

/** The ground's height at a place, between samples. */
export function heightAt(land: Land, x: number, z: number): number {
  const cell = land.extent / (land.size - 1), fx = Math.min(land.size - 1.001, Math.max(0, (x + land.extent / 2) / cell)), fz = Math.min(land.size - 1.001, Math.max(0, (z + land.extent / 2) / cell));
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, h = land.height, s = land.size;
  return (h[j * s + i] * (1 - u) + h[j * s + i + 1] * u) * (1 - v) + (h[(j + 1) * s + i] * (1 - u) + h[(j + 1) * s + i + 1] * u) * v;
}

/** Which pieces stand where on a land. The same land and pieces always give the same list. */
export function stand(land: Land, pieces: readonly StandPiece[], options: StandOptions = {}): Standing[] {
  const out: Standing[] = [], cell = land.extent / (land.size - 1), half = land.extent / 2, around = options.around;
  const inReach = (x: number, z: number) => !around || hyp(x - around.x, z - around.z) <= around.radius;
  const boulder = pieces.find((p) => p.kind === 'boulder'), wall = pieces.find((p) => p.kind === 'cliff');
  if (boulder) {
    const least = options.smallest ?? 0.8, shape = boulder.height / boulder.width;
    for (let r = 0; r + 6 < land.rocks.length; r += 7) {
      const x = land.rocks[r], z = land.rocks[r + 1], across = land.rocks[r + 3], on = land.rocks[r + 6];
      if (on === 5 || across < least || !inReach(x, z)) continue;
      const k = across / boulder.width, tall = Math.min(1.15, Math.max(0.85, land.rocks[r + 5] / shape));
      out.push({ piece: boulder.id, kind: 'boulder', x, y: heightAt(land, x, z), z, turn: land.rocks[r + 4], scale: [k, k * tall, k] });
    }
  }
  if (wall) {
    const cells: number[] = [];
    for (let j = 2; j < land.size - 2; j++) for (let i = 2; i < land.size - 2; i++) if (land.cliff[j * land.size + i] >= 128 && inReach(i * cell - half, j * cell - half)) cells.push(j * land.size + i);
    cells.sort((a, b) => land.cliff[b] - land.cliff[a] || a - b);
    const placed: { x: number; z: number; dx: number; dz: number }[] = [], most = options.most ?? 400;
    for (const c of cells) {
      if (placed.length >= most) break;
      const i = c % land.size, j = Math.floor(c / land.size), x = i * cell - half, z = j * cell - half;
      // (the way the ground falls, from the heights two samples either side)
      let dx = land.height[c - 2] - land.height[c + 2], dz = land.height[c - 2 * land.size] - land.height[c + 2 * land.size];
      const l = hyp(dx, dz);
      if (l < 1e-6) continue;
      dx /= l; dz /= l;
      let free = true;
      for (const p of placed) {
        const ox = x - p.x, oz = z - p.z, fall = ox * p.dx + oz * p.dz, along = -ox * p.dz + oz * p.dx;
        if (Math.abs(along) < 0.8 * wall.width && Math.abs(fall) < wall.depth) { free = false; break; }
      }
      if (!free) continue;
      placed.push({ x, z, dx, dz });
      // (sunk until a third of its height stands above the ground at its back)
      const foot = heightAt(land, x, z), back = heightAt(land, x - dx * wall.depth * 0.8, z - dz * wall.depth * 0.8);
      out.push({ piece: wall.id, kind: 'cliff', x, y: Math.min(foot, back - 0.67 * wall.height), z, turn: Math.atan2(dx, dz), scale: [1, 1, 1] });
    }
  }
  return out;
}
