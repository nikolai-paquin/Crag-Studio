// Standing pieces on land: from where Terrain says rock is, to a list of which piece stands where, how turned and
// how large. A pure function over plain arrays, the same shapes as the files of Terrain's world pack (its
// docs/WORLD.md, "Where rock goes"): the height grid, the cliff share of each sample, and the list of loose rocks.
//
// Loose rocks. Each of Terrain's rocks that is large enough becomes a boulder: scaled to its width, turned as it
// says, a little squashed or stretched to its height-over-width, its ground line on the ground.
//
// Cliffs. Pieces stand in rows along the face, each facing the way the ground falls, each a little under a width from
// the last so neighbours overlap. A kit's walls take turns along a row and its nose ends it. A slope is not a wall,
// so a piece is sunk until only its upper third stands above the ground behind it: what shows is a riser somewhat
// taller than the slope climbs over the piece's depth, and a ledge on top. Neighbours stand at one height where the
// ground allows, so the kit's beds run through. Rows stand a piece's depth apart up the slope, so a tall face is
// covered by rows stepping up it.
//
// What this does not yet do: dedicated corner and cap pieces (a bend is two pieces crossing), talus at the foot.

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
export interface StandPiece { id: string; kind: 'boulder' | 'cliff'; width: number; height: number; depth: number;
  /** A cliff piece of a kit: a wall, to stand in a row, or a nose, to end one (a wall if not given). */
  role?: 'wall' | 'nose' }

/** One piece stood: where its origin goes (x east, y up, z south), its turn about the upright (radians, by which
 * its own +z comes to face `turn` round from south toward east), and its scale along its own three axes. */
export interface Standing { piece: string; kind: 'boulder' | 'cliff'; x: number; y: number; z: number; turn: number; scale: [number, number, number];
  /** A cliff piece only: which row of pieces along a face it stands in. Listed in order along the row. */
  row?: number }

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
  const boulder = pieces.find((p) => p.kind === 'boulder');
  const walls = pieces.filter((p) => p.kind === 'cliff' && p.role !== 'nose'), nose = pieces.find((p) => p.kind === 'cliff' && p.role === 'nose');
  if (boulder) {
    const least = options.smallest ?? 0.8, shape = boulder.height / boulder.width;
    for (let r = 0; r + 6 < land.rocks.length; r += 7) {
      const x = land.rocks[r], z = land.rocks[r + 1], across = land.rocks[r + 3], on = land.rocks[r + 6];
      if (on === 5 || across < least || !inReach(x, z)) continue;
      const k = across / boulder.width, tall = Math.min(1.15, Math.max(0.85, land.rocks[r + 5] / shape));
      out.push({ piece: boulder.id, kind: 'boulder', x, y: heightAt(land, x, z), z, turn: land.rocks[r + 4], scale: [k, k * tall, k] });
    }
  }
  if (walls.length) {
    // Cliff pieces stand in rows along the face. A row starts at the most cliff-like sample not yet covered and is
    // walked both ways along the contour (square to the way the ground falls), a little under a piece's width at a
    // step; at each step the place is slid up or down the slope to where the cliff is strongest, so the row keeps
    // to the face as it bends. It ends where the cliff does, where the face turns sharply, or at another row.
    const W = walls[0].width, D = walls[0].depth, H = walls[0].height, step = 0.94 * W, s = land.size;
    const shareAt = (x: number, z: number) => { const i = Math.round((x + half) / cell), j = Math.round((z + half) / cell); return i < 2 || j < 2 || i >= s - 2 || j >= s - 2 ? 0 : land.cliff[j * s + i]; };
    // (the way the ground falls, from the heights two samples either side)
    const fallAt = (x: number, z: number): [number, number] | null => {
      const dx = heightAt(land, x - 2 * cell, z) - heightAt(land, x + 2 * cell, z), dz = heightAt(land, x, z - 2 * cell) - heightAt(land, x, z + 2 * cell), l = hyp(dx, dz);
      return l < 1e-6 ? null : [dx / l, dz / l];
    };
    const reach = Math.ceil((1.5 * D) / (cell / 2));
    interface Station { x: number; z: number; dx: number; dz: number }
    const placed: Station[] = [], most = options.most ?? 400, rows: Station[][] = [];
    const taken = (x: number, z: number) => placed.some((p) => { const ox = x - p.x, oz = z - p.z; return Math.abs(-ox * p.dz + oz * p.dx) < 0.8 * W && Math.abs(ox * p.dx + oz * p.dz) < D; });
    const cells: number[] = [];
    for (let j = 2; j < s - 2; j++) for (let i = 2; i < s - 2; i++) if (land.cliff[j * s + i] >= 128 && inReach(i * cell - half, j * cell - half)) cells.push(j * s + i);
    cells.sort((a, b) => land.cliff[b] - land.cliff[a] || a - b);
    for (const c of cells) {
      if (placed.length >= most) break;
      const x = (c % s) * cell - half, z = Math.floor(c / s) * cell - half, fall = fallAt(x, z);
      if (!fall || taken(x, z)) continue;
      const first: Station = { x, z, dx: fall[0], dz: fall[1] }, row = [first];
      placed.push(first);
      for (const way of [1, -1]) {
        for (let at = first; placed.length < most;) {
          // (a piece's own +x, turned as it stands, runs along (dz, -dx))
          const px = at.x + way * at.dz * step, pz = at.z - way * at.dx * step;
          let best = 0, bestO = 0;
          for (let k = -reach; k <= reach; k++) { const o = (k * cell) / 2, v = shareAt(px + at.dx * o, pz + at.dz * o); if (v > best || (v === best && Math.abs(o) < Math.abs(bestO))) { best = v; bestO = o; } }
          const nx = px + at.dx * bestO, nz = pz + at.dz * bestO, f = best >= 128 && inReach(nx, nz) ? fallAt(nx, nz) : null;
          if (!f || f[0] * at.dx + f[1] * at.dz < 0.5 || taken(nx, nz)) break;
          at = { x: nx, z: nz, dx: f[0], dz: f[1] };
          placed.push(at);
          if (way > 0) row.push(at); else row.unshift(at);
        }
      }
      rows.push(row);
    }
    rows.forEach((row, r) => {
      // A slope is not a wall, so each piece is sunk until a third of its height stands above the ground at its
      // back. Neighbours whose heights would differ by little are stood at one height (the lowest), so the beds
      // run through from piece to piece; where the ground steps by more, so does the row.
      const need = row.map((p) => Math.min(heightAt(land, p.x, p.z), heightAt(land, p.x - p.dx * D * 0.8, p.z - p.dz * D * 0.8) - 0.67 * H));
      const y = need.slice();
      for (let i = 0, from = 0; i <= row.length; i++) {
        const low = Math.min(...need.slice(from, i + 1));
        if (i === row.length || Math.max(...need.slice(from, i + 1)) - low > 1.2) { const level = Math.min(...need.slice(from, i)); for (let k = from; k < i; k++) y[k] = level; from = i; }
      }
      // (a row's two ends are noses, where the kit has one; between them the walls take turns, in the kit's order)
      row.forEach((p, i) => {
        const end = nose && (i === 0 || i === row.length - 1), piece = end ? nose : walls[(i + r) % walls.length];
        out.push({ piece: piece.id, kind: 'cliff', x: p.x, y: y[i], z: p.z, turn: Math.atan2(p.dx, p.dz), scale: [1, 1, 1], row: r });
      });
    });
  }
  return out;
}
