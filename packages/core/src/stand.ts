// Standing pieces on land: from where Terrain says rock is, to a list of which piece stands where, how turned and
// how large. A pure function over plain arrays, the same shapes as the files of Terrain's world pack (its
// docs/WORLD.md, "Where rock goes"): the height grid, the cliff share of each sample, and the list of loose rocks.
//
// Loose rocks. Each of Terrain's rocks that is large enough becomes a boulder: scaled to its width, turned as it
// says, a little squashed or stretched to its height-over-width, its ground line on the ground.
//
// Cliffs. Pieces stand in rows along the face, each facing the way the ground falls, each nine tenths of a width from
// the last so neighbours overlap. A kit's walls take turns along a row and its nose ends it. A slope is not a wall,
// so a piece is sunk until only its upper third stands above the ground behind it: what shows is a riser somewhat
// taller than the slope climbs over the piece's depth, and a ledge on top. Neighbours stand at one height where the
// ground allows, so the kit's beds run through. Rows are close enough up the slope that a steep face is rock from
// top to bottom, each row's foot behind the top of the one below; a gentler slope is stepped with ledges.
//
// A face's lowest pieces stand deeper, so no underside shows. Talus, when asked for, is boulders scattered at the foot
// of a face. With `vary`, pieces differ a little as stood, so a row does not repeat.
//
// Outcrops. Each of Terrain's rocks that lies on a face (a mass 4 to 10 m across standing out of a steep dry face)
// becomes an outcrop piece: facing down the slope, scaled to the rock's width but by no more than a quarter either
// way (so its blocks keep their size), and sunk until its buried part reaches the ground at its front edge, so
// that it stands out of the face with its back in the hill and nothing of its underside showing. An outcrop's
// recipe gives it a deep root for this.

import { cos, hyp, RAD, sin } from './kit';
import { unit3 } from './noise';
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
/** (a landform or a piece of masonry is stood only by standMask(), or by hand) */
export interface StandPiece { id: string; kind: 'boulder' | 'cliff' | 'outcrop' | 'landform' | 'masonry'; width: number; height: number; depth: number;
  /** A cliff piece of a kit: a wall, to stand in a row; a cap, a wall for the rim of a face; a nose, to end a row; a
   * corner, for an outward bend (a wall if not given). */
  role?: 'wall' | 'cap' | 'nose' | 'corner';
  /** How far it reaches below its ground line, metres (0.5 if not given). Read for cliff and outcrop pieces, and by
   * standMask() for every piece. */
  bury?: number;
  /** A cliff piece only: how far its rock reaches in front of its origin, metres (the built piece's greatest z). If
   * not given, it is taken to reach half its depth, counting no more than 3 m of depth. */
  front?: number;
  /** A cliff kit's piece for a row above the first (kitOf's `tier`, `up` and `back`): which row it was cut for, and
   * how far higher and further back in the rock than the first row's, metres. standLine() stands it in that row, at
   * that rise and set-back, so the beds run on; stand() and everything else leave it out. */
  tier?: number; up?: number; back?: number }

/** One piece stood: where its origin goes (x east, y up, z south), its turn about the upright (radians, by which
 * its own +z comes to face `turn` round from south toward east), and its scale along its own three axes. */
export interface Standing { piece: string; kind: 'boulder' | 'cliff' | 'outcrop' | 'cave' | 'landform' | 'masonry'; x: number; y: number; z: number; turn: number; scale: [number, number, number];
  /** A cliff piece only: which row of pieces along a face it stands in. Listed in order along the row. */
  row?: number }

export interface StandOptions {
  /** Stand pieces only within `radius` metres of (x, z). */
  around?: { x: number; z: number; radius: number };
  /** The narrowest loose rock worth a boulder of its own, metres (default 0.8; smaller ones are Terrain's to draw). */
  smallest?: number;
  /** The most cliff pieces to stand (default 400). */
  most?: number;
  /** How much fallen rock lies at the foot of a face, 0 (none, the default) to 1: boulders of the boulder piece,
   * small ones mostly, on the ground a few metres down the slope from the lowest pieces. */
  talus?: number;
  /** How much the cliff pieces differ as stood, 0 (not at all, the default) to 1: which wall stands where is by lot,
   * and each piece is turned a few degrees and made a little wider or narrower and a little deeper. */
  vary?: number;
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
  // (a kit's pieces for the rows of a tall face above the first are standLine()'s only: here rows follow the ground)
  const cliffs = pieces.filter((p) => p.kind === 'cliff' && !p.tier), walls = cliffs.filter((p) => !p.role || p.role === 'wall');
  const nose = cliffs.find((p) => p.role === 'nose'), cap = cliffs.find((p) => p.role === 'cap'), cornerPiece = cliffs.find((p) => p.role === 'corner');
  if (boulder) {
    const least = options.smallest ?? 0.8, shape = boulder.height / boulder.width;
    for (let r = 0; r + 6 < land.rocks.length; r += 7) {
      const x = land.rocks[r], z = land.rocks[r + 1], across = land.rocks[r + 3], on = land.rocks[r + 6];
      if (on === 5 || across < least || !inReach(x, z)) continue;
      const k = across / boulder.width, tall = Math.min(1.15, Math.max(0.85, land.rocks[r + 5] / shape));
      out.push({ piece: boulder.id, kind: 'boulder', x, y: heightAt(land, x, z), z, turn: land.rocks[r + 4], scale: [k, k * tall, k] });
    }
  }
  const outcrops = pieces.filter((p) => p.kind === 'outcrop');
  if (outcrops.length) {
    for (let r = 0, n = 0; r + 6 < land.rocks.length; r += 7, n++) {
      const x = land.rocks[r], z = land.rocks[r + 1], across = land.rocks[r + 3];
      if (land.rocks[r + 6] !== 5 || !inReach(x, z)) continue;
      // (which outcrop, where there are several: by the rock's place in the list, so it never changes)
      const piece = outcrops[Math.floor(unit3(n, 1, 2, 0x0c7e11) * outcrops.length) % outcrops.length];
      // (the way the ground falls, from the heights two samples either side; on level ground, the rock's own turn)
      const dx = heightAt(land, x - 2 * cell, z) - heightAt(land, x + 2 * cell, z), dz = heightAt(land, x, z - 2 * cell) - heightAt(land, x, z + 2 * cell), l = hyp(dx, dz);
      const fx = l < 1e-6 ? Math.sin(land.rocks[r + 4]) : dx / l, fz = l < 1e-6 ? Math.cos(land.rocks[r + 4]) : dz / l;
      const k = Math.min(1.25, Math.max(0.75, across / piece.width)), front = 0.45 * piece.depth * k, bury = (piece.bury ?? 0.5) * k;
      // (no higher than the ground it stands on, nor than its buried part can reach the ground at its front edge.
      // On a steep face that asks for a deep root: an outcrop's recipe wants a `bury` of about half its depth times
      // the slope. With a shallow one the piece must be sunk until only the front tip of its round foot shows low
      // down, and it looks like a teardrop pinned to the face.)
      const y = Math.min(heightAt(land, x, z), heightAt(land, x + fx * front, z + fz * front) + bury - 0.1);
      out.push({ piece: piece.id, kind: 'outcrop', x, y, z, turn: Math.atan2(fx, fz), scale: [k, k, k] });
    }
  }
  if (walls.length) {
    // Cliff pieces stand in rows along the face. A row starts at the most cliff-like sample not yet covered (see
    // the order below: the foot of a face, then from its top down) and is walked both ways square to the way
    // the ground falls, a little under a piece's width at a step; at each step the place is slid up or down the
    // slope to the height the row began at, so a row keeps level as the face bends and rows never cross. It ends
    // where the cliff does at that height, where the face turns sharply, or at another row.
    const W = walls[0].width, D = walls[0].depth, H = walls[0].height, bury = walls[0].bury ?? 0.5, step = 0.9 * W, s = land.size;
    const shareAt = (x: number, z: number) => { const i = Math.round((x + half) / cell), j = Math.round((z + half) / cell); return i < 2 || j < 2 || i >= s - 2 || j >= s - 2 ? 0 : land.cliff[j * s + i]; };
    // (the way the ground falls, from the heights two samples either side)
    const fallAt = (x: number, z: number): [number, number] | null => {
      const dx = heightAt(land, x - 2 * cell, z) - heightAt(land, x + 2 * cell, z), dz = heightAt(land, x, z - 2 * cell) - heightAt(land, x, z + 2 * cell), l = hyp(dx, dz);
      return l < 1e-6 ? null : [dx / l, dz / l];
    };
    const reachBack = Math.min(D, 3);
    const jut = cliffs.some((p) => p.front === undefined) ? 0.5 * reachBack : Math.max(0, ...cliffs.map((p) => p.front!)) * 1.12 + 0.25;
    const reach = Math.ceil(Math.max(1.5 * D, 0.7 * W) / (cell / 2));
    interface Station { x: number; z: number; dx: number; dz: number; h: number }
    const placed: Station[] = [], most = options.most ?? 400, rows: Station[][] = [], vary = Math.min(1, Math.max(0, options.vary ?? 0));
    // A place is covered when a piece already stands near it along the face and, up or down the slope, both nearer
    // than half a piece's depth (counting no more than 3 m of it: a deeper piece shows no more face than a
    // shallower one, and rows spaced by its whole depth left bare ground between them) and less than 0.4 of its
    // height above or below. Rows are begun at the
    // highest place not covered, so on a steep face they come 0.4 of a height apart and each row's foot is hidden
    // behind the top of the row below: the face is rock from top to bottom. On a gentler slope the depth rule
    // bites first and the rows step down it as ledges. (Once begun, a row gives way only to a piece very near it.)
    const covered = (x: number, z: number, h: number, near = 1) => placed.some((p) => { const ox = x - p.x, oz = z - p.z; return Math.abs(-ox * p.dz + oz * p.dx) < 0.6 * near * W && Math.abs(ox * p.dx + oz * p.dz) < 0.5 * near * reachBack && Math.abs(h - p.h) < 0.4 * near * H; });
    const cells: number[] = [];
    for (let j = 2; j < s - 2; j++) for (let i = 2; i < s - 2; i++) if (land.cliff[j * s + i] >= 128 && inReach(i * cell - half, j * cell - half)) cells.push(j * s + i);
    cells.sort((a, b) => land.cliff[b] - land.cliff[a] || land.height[b] - land.height[a] || a - b);
    const begin = (c: number, footOnly: boolean) => {
      if (placed.length >= most) return;
      const x = (c % s) * cell - half, z = Math.floor(c / s) * cell - half, fall = fallAt(x, z);
      const level = heightAt(land, x, z);
      if (!fall || covered(x, z, level)) return;
      if (footOnly && shareAt(x + fall[0] * 2 * cell, z + fall[1] * 2 * cell) >= 128) return;
      const first: Station = { x, z, dx: fall[0], dz: fall[1], h: level }, row = [first];
      placed.push(first);
      for (const way of [1, -1]) {
        for (let at = first; placed.length < most;) {
          // (a piece's own +x, turned as it stands, runs along (dz, -dx))
          // Where the face turns between one piece and the next, their fronts meet at a corner further from each
          // than half the way between them: two pieces a full step apart and turned 40 degrees from each other do
          // not reach it, and the ground shows there. So the step is shortened until the two are no further
          // apart than a step times the cosine of half the angle between their faces (three tries at most).
          let nx = 0, nz = 0, best = Infinity, f: [number, number] | null = null, h = 0;
          for (let attempt = 0, reachOn = step; attempt < 4; attempt++) {
            const px = at.x + way * at.dz * reachOn, pz = at.z - way * at.dx * reachOn;
            let bestO = 0;
            best = Infinity;
            for (let k = -reach; k <= reach; k++) {
              const o = (k * cell) / 2;
              if (shareAt(px + at.dx * o, pz + at.dz * o) < 128) continue;
              const off = Math.abs(heightAt(land, px + at.dx * o, pz + at.dz * o) - level);
              if (off < best) { best = off; bestO = o; }
            }
            nx = px + at.dx * bestO; nz = pz + at.dz * bestO;
            f = best <= 0.45 * H && inReach(nx, nz) ? fallAt(nx, nz) : null;
            h = heightAt(land, nx, nz);
            if (!f) break;
            const cosine = f[0] * at.dx + f[1] * at.dz, apart = hyp(nx - at.x, nz - at.z), allowed = step * Math.sqrt(Math.max(0.25, (1 + cosine) / 2));
            if (apart <= allowed + 0.05) break;
            reachOn *= (0.97 * allowed) / apart;
          }
          if (!f || f[0] * at.dx + f[1] * at.dz < 0.3 || covered(nx, nz, h, 0.5)) break;
          at = { x: nx, z: nz, dx: f[0], dz: f[1], h };
          placed.push(at);
          if (way > 0) row.push(at); else row.unshift(at);
        }
      }
      rows.push(row);
    };
    // The foot of each face first (cliff samples with no cliff two samples further down the slope, the lowest
    // first), so that a face always has a row at its very foot whatever its height; then everything else, from the
    // top down. The row above the foot row comes as near it as the cover rule allows.
    for (const c of cells.slice().sort((a, b) => land.height[a] - land.height[b] || a - b)) begin(c, true);
    for (const c of cells) begin(c, false);
    rows.forEach((row, r) => {
      // A slope is not a wall, so each piece is sunk until a third of its height stands above the ground at its
      // back. Neighbours whose heights would differ by little are stood at one height (the lowest), so the beds
      // run through from piece to piece; where the ground steps by more, so does the row.
      // (and no higher than its own buried part can reach the ground half a depth in front of it, where its face
      // comes down: a piece's foot is never left hanging over a steep slope. A kit for steep ground wants a deep foot.)
      // Which piece stands at each place. A row's two ends are noses. Where the face bends outward by 60 degrees or
      // more from the piece before to the piece after, a corner (see below). Along the rim of a face, a cap. Otherwise the walls take turns, in the kit's order.
      // (the rim of a face: places with no piece standing above them within two depths up the slope)
      // (a place counts as rim, or as foot, only with a neighbour in the row that does too: one place by itself,
      // as at a row's end that overshoots the row above or below, would step out of line with its neighbours)
      const together = (flags: boolean[]) => flags.map((f, i) => f && (flags.length === 1 || (i > 0 && flags[i - 1]) || (i < flags.length - 1 && flags[i + 1])));
      const rim = together(row.map((p) => !placed.some((q) => { const ox = q.x - p.x, oz = q.z - p.z, up = -(ox * p.dx + oz * p.dz); return q.h > p.h + 1 && up > 0 && up < 2 * D && Math.abs(-ox * p.dz + oz * p.dx) < 0.6 * W; })));
      let last = -1;
      const cornerAt = new Set<number>();
      const chosen = row.map((p, i) => {
        if (nose && (i === 0 || i === row.length - 1)) return nose;
        if (cornerPiece && i > 0 && i < row.length - 1) {
          const a = row[i - 1], b = row[i + 1], cosine = a.dx * b.dx + a.dz * b.dz;
          // (outward: the faces either side look apart, the later one more toward the row's own onward direction)
          // (only at a sharp bend, 60 degrees or more between the faces either side, and never beside another
          // corner. A corner's face goes round a half-ellipse, far back at its ends: at a gentle bend, or two of
          // them together, that leaves a deep notch in the row, and on a steep face the notch is bare ground.
          // A gentle bend is taken by walls, each turned a little from the last, their ends overlapping.)
          if (cosine < 0.5 && (b.dx - a.dx) * p.dz - (b.dz - a.dz) * p.dx > 0 && !cornerAt.has(i - 1)) { cornerAt.add(i); return cornerPiece; }
        }
        if (cap && rim[i]) return cap;
        // (the walls take turns; with `vary`, by lot instead, never the same one twice running)
        if (!vary || walls.length < 2) return walls[(i + r) % walls.length];
        const lot = Math.floor(unit3(r, i, 3, 0x51ab7) * walls.length);
        last = lot === last ? (lot + 1) % walls.length : lot;
        return walls[last];
      });
      // (the foot of a face: places with no piece standing below them within two depths down the slope)
      const lowest = together(row.map((p) => !placed.some((q) => { const ox = q.x - p.x, oz = q.z - p.z, down = ox * p.dx + oz * p.dz; return q.h < p.h - 1 && down > 0 && down < 2 * D && Math.abs(-ox * p.dz + oz * p.dx) < 0.6 * W; })));
      // (a cap stands lower than a wall: its brow a tenth of its height above the ground behind, not a third. So does
      // a nose or a corner that stands on the rim among caps, so that it does not stand up above them.)
      // (and at the foot of a face lower still: its buried part must reach the ground nearly a whole depth in front,
      // since nothing stands below to hide the underside of whatever of it juts out)
      // ("depth" here counts no more than 3 m of it, as for the rows' spacing: a piece's face stands at its own origin
      // whatever its depth, the rest of a deep piece being behind it, and sinking a deep piece by its whole depth put
      // most of its face under a steep slope)
      // A piece at the foot of a face stands where the lowest cliff sample is, which may be a metre or two up the
      // steep ground: the strip of slope below its face then shows, more of it where the row runs higher, as a
      // ragged line of bare ground along the foot. So it is stood further out, down the slope, to where the steep
      // ground ends (the ground half a metre on is no longer more than half a metre lower: under 45 degrees), by
      // 4 m at most. Where a cliff stands above a long slope there is no such place near, and it stays.
      row.forEach((p, i) => {
        if (!lowest[i]) return;
        let o = 0;
        while (o < 4 && heightAt(land, p.x + p.dx * o, p.z + p.dz * o) - heightAt(land, p.x + p.dx * (o + 0.5), p.z + p.dz * (o + 0.5)) > 0.5) o += 0.25;
        if (o > 0 && o < 4 && inReach(p.x + p.dx * o, p.z + p.dz * o)) row[i] = { ...p, x: p.x + p.dx * o, z: p.z + p.dz * o };
      });
      // (how far in front of its origin a piece's buried part must reach the ground: as far as its rock reaches, with
      // the eighth it may be deepened by `vary` and a quarter of a metre to spare. A piece that juts out little
      // need not be sunk as far as one that juts out much; sunk as if it did, it showed too little face to reach
      // the foot of the row above. At the foot of a face, 0.9 of the depth counted, if that is more.)
      // (one reach for the whole kit, its pieces' greatest: neighbours sunk by different amounts would step up and
      // down along a row, and their beds would not run through)
      const juts = row.map(() => jut);
      const ahead = row.map((_, i) => (lowest[i] ? Math.max(0.9 * reachBack, juts[i]) : juts[i]));
      const need = row.map((p, i) => Math.min(heightAt(land, p.x, p.z), heightAt(land, p.x + p.dx * ahead[i], p.z + p.dz * ahead[i]) + bury - 0.1, heightAt(land, p.x - p.dx * D * 0.8, p.z - p.dz * D * 0.8) - (cap && rim[i] ? 0.9 : 0.67) * H,
        // (and no piece's top stands more than a tenth of its height above the highest ground within three depths
        // behind it: just under a rim, a wall's top comes level with the caps', not above them)
        Math.max(heightAt(land, p.x - p.dx * D, p.z - p.dz * D), heightAt(land, p.x - p.dx * 2 * D, p.z - p.dz * 2 * D), heightAt(land, p.x - p.dx * 3 * D, p.z - p.dz * 3 * D)) - 0.9 * H));
      const y = need.slice();
      for (let i = 0, from = 0; i <= row.length; i++) {
        const low = Math.min(...need.slice(from, i + 1));
        if (i === row.length || Math.max(...need.slice(from, i + 1)) - low > 1.2) { const level = Math.min(...need.slice(from, i)); for (let k = from; k < i; k++) y[k] = level; from = i; }
      }
      // A piece on the rim stands high on the face, where the ground climbs steeply behind it: little of its front
      // shows, and whatever of it is set back (a corner's rounded ends, a nose) is under the ground, leaving gaps
      // along the rim. So it is stood further out, down the slope, at the same height, until 0.6 of its height
      // shows at its origin: by no more than half the depth counted above, and never so far that its buried part
      // would no longer reach the ground in front of it. It then stands out over the row below as a brow does.
      const outward = row.map((p, i) => {
        if (!cap || !rim[i]) return 0;
        let o = 0;
        for (let next = 0.25; next <= 0.5 * reachBack + 1e-9; next += 0.25) {
          if (heightAt(land, p.x + p.dx * o, p.z + p.dz * o) <= y[i] + 0.4 * H) break;
          if (y[i] > heightAt(land, p.x + p.dx * (next + juts[i]), p.z + p.dz * (next + juts[i])) + bury - 0.1) break;
          if (!inReach(p.x + p.dx * next, p.z + p.dz * next)) break;
          o = next;
        }
        return o;
      });
      row.forEach((at, i) => {
        const piece = chosen[i], p = outward[i] ? { ...at, x: at.x + at.dx * outward[i], z: at.z + at.dz * outward[i] } : at;
        // (with `vary`, no two stand quite alike: each is turned a few degrees, and made a little wider or narrower
        // and a little deeper. Never taller or shorter, which would put its beds out of line with its neighbours'.)
        const turned = vary * (unit3(r, i, 5, 0x51ab7) - 0.5) * 0.21, wide = 1 + vary * (unit3(r, i, 6, 0x51ab7) - 0.5) * 0.16, deepen = 1 + vary * unit3(r, i, 7, 0x51ab7) * 0.12;
        out.push({ piece: piece.id, kind: 'cliff', x: p.x, y: y[i], z: p.z, turn: Math.atan2(p.dx, p.dz) + turned, scale: [wide, 1, deepen], row: r });
        // Talus: what has fallen from the face lies at its foot (below the lowest pieces only: a stone part way up
        // a face would be inside the rock below it), more of it near the foot, small stones far outnumbering large
        // (their sizes by a power law, as broken rock's are: D. L. Turcotte, "Fractals and fragmentation", Journal
        // of Geophysical Research, 1986). Every choice is from the piece's place in its row, so it never changes.
        if (!boulder || !(options.talus! > 0) || !lowest[i]) return;
        const count = Math.floor(options.talus! * 12 * unit3(r, i, 1, 0x7a1c5) + 2 * options.talus!);
        for (let k = 0; k < count; k++) {
          const u = unit3(r, i, 10 + k, 0x7a1c5), v = unit3(r, i, 40 + k, 0x7a1c5), t = unit3(r, i, 70 + k, 0x7a1c5), a = unit3(r, i, 100 + k, 0x7a1c5);
          const down = 1.2 + 6 * u * u, along = (v - 0.5) * W, x = p.x + p.dx * down + p.dz * along, z = p.z + p.dz * down - p.dx * along;
          // (across from 0.4 m to about 2.4 m, the larger ever rarer)
          const across = 0.4 / Math.sqrt(1 - 0.972 * t), size = across / boulder.width;
          if (inReach(x, z)) out.push({ piece: boulder.id, kind: 'boulder', x, y: heightAt(land, x, z), z, turn: a * 2 * Math.PI, scale: [size, size * (0.85 + 0.3 * u), size] });
        }
      });
    });
  }
  return out;
}

export interface LineOptions {
  /** The ground's height at a place, metres (level ground at 0 if not given). */
  ground?: (x: number, z: number) => number;
  /** True if the line's last point joins its first (an island's shore, a mesa's rim). */
  closed?: boolean;
  /** How far each piece is from the last, as a share of its width (default 0.9, so neighbours overlap a little). */
  step?: number;
  /** How much the pieces differ as stood, 0 (the default) to 1, as in stand(). */
  vary?: number;
  /** How far each piece is sunk below the ground at its place, metres (default 0). */
  sink?: number;
  /** A tall face: how many rows stand one above another (default 1). Each row above the first stands higher by
   * `rise` of a piece's height (default 0.75, so a row's foot is hidden behind the top of the row below) and further
   * back by `back` metres (default a third of a piece's depth), and its pieces are slid half a step along, so no
   * joint between two pieces runs up through two rows. Only the top row has noses and corners' tops showing.
   * Each row's walls take turns starting one further on than the row below's, so no row is the row below again.
   * A kit built with tiers (a recipe's `form.tiers`) has pieces of its own for the rows above the first, cut from the
   * rock as far up and back as their row stands: those rows are stood from them, at the rise and set-back they were
   * cut for (`rise` and `back` are then not read), and the beds run on from row to row. */
  tiers?: number; rise?: number; back?: number;
}

/**
 * Stands a kit's walls along a line: for a game that has its own land and knows where its cliffs run. `points` are
 * the line's corners (x east, z south), and the faces look to its `side` as the line is walked from its first point
 * (so a shore walked with the sea on the right takes 'right'). Walls take turns along it, each most of a width from
 * the last, each at the height of the lower ground under its two ends; a nose ends each end of an open line; a
 * corner piece stands at every bend that turns the face outward by 60 degrees or more.
 */
export function standLine(points: readonly (readonly [number, number])[], side: 'left' | 'right', pieces: readonly StandPiece[], options: LineOptions = {}): Standing[] {
  // (the pieces of each row: a kit built with tiers has its own for rows above the first; a row above the highest
  // that has any takes the highest's, and one with none of its own takes the first row's)
  const rowOf = (tier: number) => {
    const mine = pieces.filter((p) => p.kind === 'cliff' && (p.tier ?? 0) === tier && (p.role ?? 'wall') === 'wall');
    return { walls: mine, nose: pieces.find((p) => p.kind === 'cliff' && (p.tier ?? 0) === tier && p.role === 'nose'), corner: pieces.find((p) => p.kind === 'cliff' && (p.tier ?? 0) === tier && p.role === 'corner') };
  };
  const { walls, nose, corner } = rowOf(0), cut = pieces.filter((p) => p.kind === 'cliff' && (p.tier ?? 0) > 0 && (p.role ?? 'wall') === 'wall').map((p) => p.tier!), cutTiers = cut.length ? Math.max(...cut) : 0;
  const rowsOf = new Map<number, ReturnType<typeof rowOf>>([[0, { walls, nose, corner }]]);
  const piecesFor = (tier: number) => { const t = Math.min(tier, cutTiers); if (!rowsOf.has(t)) { const r = rowOf(t); rowsOf.set(t, r.walls.length ? r : rowsOf.get(0)!); } return rowsOf.get(t)!; };
  const out: Standing[] = [];
  if (!walls.length || points.length < 2) return out;
  const ground = options.ground ?? (() => 0), share = options.step ?? 0.9, vary = options.vary ?? 0, sink = options.sink ?? 0, sign = side === 'left' ? 1 : -1;
  const pts = options.closed ? [...points, points[0]] : points, legs: { x: number; z: number; ux: number; uz: number; len: number }[] = [];
  for (let i = 0; i + 1 < pts.length; i++) { const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1], len = hyp(dx, dz); if (len > 1e-6) legs.push({ x: pts[i][0], z: pts[i][1], ux: dx / len, uz: dz / len, len }); }
  if (!legs.length) return out;
  // (the side a face looks to: the line's direction turned a quarter turn. With x east and z south, walking along
  // +x has +z, south, on the right.)
  const facing = (l: { ux: number; uz: number }) => [sign * l.uz, -sign * l.ux];
  const put = (piece: StandPiece, x: number, z: number, fx: number, fz: number, k: number) => {
    // (the ground under its two ends, the lower of them: a piece on falling ground stands on the low side, its
    // other end going into the hill)
    const half = 0.5 * piece.width, ax = -fz, az = fx, y = Math.min(ground(x, z), ground(x + ax * half, z + az * half), ground(x - ax * half, z - az * half)) - sink;
    const lot = unit3(k, 3, 7, 0x51ed270b), wide = 1 + vary * 0.12 * (lot - 0.5), deep = 1 + vary * 0.2 * (unit3(k, 5, 1, 0x2f8a6d15) - 0.5);
    out.push({ piece: piece.id, kind: 'cliff', x, y, z, turn: Math.atan2(fx, fz) + vary * 0.08 * (unit3(k, 9, 2, 0x7c3b9e61) - 0.5), scale: [wide, 1, deep], row: 0 });
  };
  let k = 0;
  // (a kit cut for tiers stands each row where its pieces were cut: the rise and set-back of its lowest raised wall)
  const raised = cutTiers ? pieces.filter((p) => p.kind === 'cliff' && (p.tier ?? 0) > 0 && (p.role ?? 'wall') === 'wall').sort((a, b) => a.tier! - b.tier!)[0] : null;
  const tiers = Math.max(1, Math.round(options.tiers ?? 1)), rise = raised ? (raised.up ?? 0) / raised.tier! : (options.rise ?? 0.75) * walls[0].height, setBack = raised ? (raised.back ?? 0) / raised.tier! : options.back ?? walls[0].depth / 3;
  // (the first row's heights, place by place, for the rows above that carry its beds on)
  const firstY: number[] = [];
  for (let tier = 0; tier < tiers; tier++) {
    const { walls, nose, corner } = piecesFor(tier), own = tier > 0 && walls !== rowsOf.get(0)!.walls;
    // Which wall stands at each place. A row with pieces of its own takes them in the first row's order, place for
    // place: each is cut from the rock above the one below it (half a step along in a row slid half a step), so
    // its beds and joints are that piece's carried on, and the row differs from the one below by being other rock.
    // A row with none of its own takes the first row's walls starting one further on, so it is not the row below
    // again. (`place` counts the row's pieces in order; in the first row it is the same count as `k`.)
    let place = 0;
    const turnOf = own ? 0 : tier;
    legs.forEach((l, i) => {
      const [fx, fz] = facing(l), first = i === 0 && !options.closed, last = i === legs.length - 1 && !options.closed;
      // A bend: how far the face turns outward from this leg to the next (positive when the line turns away from the side the faces look to, so the rock's corner points outward).
      const next = legs[(i + 1) % legs.length], bends = (i + 1 < legs.length || options.closed) && next !== l, crossed = bends ? sign * (l.ux * next.uz - l.uz * next.ux) : 0, cosine = bends ? l.ux * next.ux + l.uz * next.uz : 1;
      const sharp = bends && crossed > 0 && cosine < 0.5 && !!corner;
      // (and stands at the height of the piece below it, raised by its row, so the beds meet: not by the ground
      // under its own ends, which on ground falling along the line is lower or higher than the piece below)
      const lift = (stood: Standing) => { if (tier === 0) firstY.push(stood.y); else if (own && place < firstY.length) stood.y = firstY[place]; stood.y += rise * tier; stood.row = tier; place++; };
      // (walls are spaced evenly so the leg is covered end to end, never by more than the step)
      const width = walls[0].width, count = Math.max(1, Math.ceil((l.len - 0.2 * width) / (share * width))), gap = l.len / count;
      for (let j = 0; j < count; j++) {
        // (an upper row is slid half a step along, and stands back and up by its tier)
        const at = Math.min(l.len, (j + 0.5 + (tier & 1 ? 0.5 : 0)) * gap), end = (first && j === 0) || (last && j === count - 1);
        const piece = end && nose ? nose : vary > 0 ? walls[Math.floor(unit3(own ? place : k, i, j, 0x4cf5ad43) * walls.length) % walls.length] : walls[(place + turnOf) % walls.length];
        put(piece, l.x + l.ux * at - fx * setBack * tier, l.z + l.uz * at - fz * setBack * tier, fx, fz, k++);
        lift(out[out.length - 1]);
      }
      if (sharp) { const [nx, nz] = facing(next), bx = fx + nx, bz = fz + nz, bl = hyp(bx, bz) || 1; put(corner!, next.x - (bx / bl) * setBack * tier, next.z - (bz / bl) * setBack * tier, bx / bl, bz / bl, k++); lift(out[out.length - 1]); }
    });
  }
  return out;
}

/** A picture of where a kind of thing belongs on a land: for a game that has its own land and its own rule for where
 * rock goes. Sample (i, j) is at index j * width + i; i runs east, j south; the middle of the picture is the origin,
 * as with a Land. */
export interface Mask {
  /** Samples across (east) and down (south). */
  width: number; height: number;
  /** How much each sample belongs, 0 (not at all) to 1. */
  share: ArrayLike<number>;
  /** Metres the picture covers east to west, and north to south (the same as east to west if not given). */
  extent: number; extentZ?: number;
  /** The ground's height at each sample, metres (level ground at 0 if not given). */
  heights?: ArrayLike<number>;
  /** The ground's normal at each sample, three numbers each (x east, y up, z south). Taken from the heights if not given. */
  normals?: ArrayLike<number>;
}

export interface MaskOptions {
  /** The seed: the same mask, pieces, options and seed always give the same list. Default 1. */
  seed?: number;
  /** Loose pieces: how many stand on each 100 square metres where the mask is 1, before any are left out for want of
   * room or for steep ground (default 1). Where the mask is less, proportionally fewer. */
  density?: number;
  /** Loose pieces: how far their sizes differ, 0 (all as built) to 1 (the default: from 0.75 to 1.25 of it, as stand()
   * scales an outcrop). Uniform, so a piece's blocks keep their shape. */
  vary?: number;
  /** Loose pieces: 'lot' (the default) turns each by a seeded lot; 'slope' faces each down the slope (by lot on
   * level ground). */
  turn?: 'lot' | 'slope';
  /** Loose pieces: the steepest ground any piece stands on, degrees (default 35). A piece is also left out where the
   * ground falls across its footprint by more than its bury, which would leave its underside showing. */
  steepest?: number;
  /** Loose pieces: the most to stand (default 2000). */
  most?: number;
  /** A cliff kit: options for standLine(), which stands it along the mask's edge (all but `ground` and `closed`,
   * which come from the mask). */
  line?: Omit<LineOptions, 'ground' | 'closed'>;
}

// Reading the picture between samples (bilinear), and the place of a sample.
const maskReader = (mask: Mask) => {
  const W = mask.width, H = mask.height, ex = mask.extent, ez = mask.extentZ ?? mask.extent, cx = ex / (W - 1), cz = ez / (H - 1);
  const read = (data: ArrayLike<number>, x: number, z: number, stride = 1, offset = 0) => {
    const fx = Math.min(W - 1.000001, Math.max(0, (x + ex / 2) / cx)), fz = Math.min(H - 1.000001, Math.max(0, (z + ez / 2) / cz));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, at = (a: number, b: number) => data[(b * W + a) * stride + offset];
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
  const inside = (x: number, z: number) => x >= -ex / 2 && x <= ex / 2 && z >= -ez / 2 && z <= ez / 2;
  const share = (x: number, z: number) => (inside(x, z) ? read(mask.share, x, z) : 0);
  const ground = (x: number, z: number) => (mask.heights ? read(mask.heights, x, z) : 0);
  // (the ground's normal: from the normals given, or from the heights a sample either side)
  const normal = (x: number, z: number): [number, number, number] => {
    let nx: number, ny: number, nz: number;
    if (mask.normals) { nx = read(mask.normals, x, z, 3, 0); ny = read(mask.normals, x, z, 3, 1); nz = read(mask.normals, x, z, 3, 2); }
    else if (mask.heights) { nx = (ground(x - cx, z) - ground(x + cx, z)) / (2 * cx); nz = (ground(x, z - cz) - ground(x, z + cz)) / (2 * cz); ny = 1; }
    else return [0, 1, 0];
    const l = hyp(nx, ny, nz);
    return l > 1e-12 ? [nx / l, ny / l, nz / l] : [0, 1, 0];
  };
  return { W, H, ex, ez, cx, cz, read, share, ground, normal, heights: !!mask.heights, shares: mask.share };
};

/**
 * Stands pieces where a mask says they belong: for a game with a land of its own and a picture of where a kind of
 * rock goes (a field of boulders, the tors on a moor, sea stacks off a shore, a mesa's rim).
 *
 * Loose pieces (boulders, outcrops, landforms, masonry, the stones of a set) are scattered over the mask. Places are
 * drawn one to each cell of a square grid, at a seeded spot within the cell (the jittered sampling of R. L. Cook,
 * "Stochastic sampling in computer graphics", ACM Transactions on Graphics, 1986), the cell's size set by `density`;
 * each is kept with a chance of the mask's share there, so there are as many as asked where the mask is 1, fewer
 * where it is less, and none where it is 0. Each place is given a piece by lot and a size within a quarter of the
 * piece's, and then the places are taken largest piece first, each kept only if its footprint (the circle round its
 * turned outline) is clear of every footprint kept before it, as in dart throwing (Cook, same paper): the large ones
 * are placed, and the small fill the room between. A piece is left out where its footprint reaches past the mask's
 * edge, where the ground is steeper than `steepest`, or where it falls across the footprint by more than the piece
 * reaches below its ground line. Each stands as low as its foot needs: no higher than the ground at its middle, nor
 * than lets its buried part reach the ground at the lowest point under its outline.
 *
 * A cliff kit (pieces of kind 'cliff') is stood along the mask's edge: the edge is traced where the share is one
 * half (marching squares: the two-dimensional case of W. E. Lorensen and H. E. Cline, "Marching cubes", SIGGRAPH
 * 1987), joined into lines, straightened (D. H. Douglas and T. K. Peucker, "Algorithms for the reduction of the
 * number of points required to represent a digitized line or its caricature", The Canadian Cartographer, 1973) and
 * handed to standLine(), the faces looking out of the mask. The mask is the rock and the high ground behind the face;
 * where heights are given, a line whose outside stands higher than its inside is the back of a face, not its front,
 * and is left out. Loose pieces given with a kit are kept clear of its walls.
 */
export function standMask(mask: Mask, pieces: readonly StandPiece[], options: MaskOptions = {}): Standing[] {
  const m = maskReader(mask), seed = (options.seed ?? 1) | 0, out: Standing[] = [];
  if (m.W < 2 || m.H < 2) return out;
  const kit = pieces.filter((p) => p.kind === 'cliff'), loose = pieces.filter((p) => p.kind !== 'cliff');
  // Footprints already taken: circles, in a hash of square cells.
  const taken: { x: number; z: number; r: number }[] = [], most = options.most ?? 2000;
  if (kit.length) for (const line of maskLines(m, kit)) {
    for (const s of standLine(line.points, 'right', kit, { ...options.line, ground: m.ground, closed: line.closed })) {
      out.push(s);
      const p = kit.find((k) => k.id === s.piece)!;
      taken.push({ x: s.x, z: s.z, r: 0.5 * hyp(p.width * s.scale[0], Math.min(p.depth, 3) * s.scale[2]) });
    }
  }
  if (!loose.length) return out;
  const density = Math.max(0, options.density ?? 1), vary = Math.min(1, Math.max(0, options.vary ?? 1));
  if (!(density > 0)) return out;
  const cell = Math.sqrt(100 / density), ni = Math.ceil(m.ex / cell), nj = Math.ceil(m.ez / cell);
  const steep = Math.min(89, Math.max(0, options.steepest ?? 35)) * RAD, steepTan = sin(steep) / cos(steep);
  // (a piece's footprint: the circle round its outline, at its size)
  const reachOf = (p: StandPiece, k: number) => 0.5 * hyp(p.width, p.depth) * k;
  interface Place { x: number; z: number; piece: StandPiece; k: number; r: number; order: number }
  const places: Place[] = [];
  for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) {
    const x = -m.ex / 2 + (i + unit3(i, j, 1, seed ^ 0x6d2b79f5)) * cell, z = -m.ez / 2 + (j + unit3(i, j, 2, seed ^ 0x6d2b79f5)) * cell;
    const share = m.share(x, z);
    if (!(share > 0) || unit3(i, j, 3, seed ^ 0x6d2b79f5) >= share) continue;
    const piece = loose[Math.floor(unit3(i, j, 4, seed ^ 0x6d2b79f5) * loose.length) % loose.length], k = 1 + vary * 0.5 * (unit3(i, j, 5, seed ^ 0x6d2b79f5) - 0.5);
    places.push({ x, z, piece, k, r: reachOf(piece, k), order: j * ni + i });
  }
  // (largest first; among equals, in the grid's order, so the list never depends on anything but the inputs)
  places.sort((a, b) => b.r - a.r || a.order - b.order);
  const bin = 2 * Math.max(...places.map((p) => p.r), ...taken.map((t) => t.r), 1e-3), bins = new Map<number, number[]>();
  const keyOf = (bx: number, bz: number) => bx * 73856093 ^ bz * 19349663;
  const add = (t: { x: number; z: number; r: number }) => { taken.push(t); const key = keyOf(Math.floor(t.x / bin), Math.floor(t.z / bin)); const list = bins.get(key); if (list) list.push(taken.length - 1); else bins.set(key, [taken.length - 1]); };
  const already = taken.splice(0);
  for (const t of already) add(t);
  const clear = (x: number, z: number, r: number) => {
    const bx = Math.floor(x / bin), bz = Math.floor(z / bin);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const n of bins.get(keyOf(bx + a, bz + b)) ?? []) { const t = taken[n]; if (hyp(t.x - x, t.z - z) < t.r + r) return false; }
    return true;
  };
  let stood = 0;
  for (const p of places) {
    if (stood >= most) break;
    // (the whole footprint on the mask: its share above nothing at eight points round its edge)
    let onMask = true;
    for (let a = 0; a < 8 && onMask; a++) onMask = m.share(p.x + p.r * cos((a * Math.PI) / 4), p.z + p.r * sin((a * Math.PI) / 4)) > 0;
    if (!onMask || !clear(p.x, p.z, p.r)) continue;
    // (the slope: too steep for any piece, or falling across this one's footprint by more than it reaches down)
    const [nx, ny, nz] = m.normal(p.x, p.z), flat = hyp(nx, nz), slope = flat / Math.max(ny, 1e-6), bury = (p.piece.bury ?? 0.5) * p.k, half = 0.5 * Math.max(p.piece.width, p.piece.depth) * p.k;
    if (slope > steepTan || slope * half > bury) continue;
    const lot = unit3(p.order, 7, 6, seed ^ 0x6d2b79f5) * 2 * Math.PI, turn = options.turn === 'slope' && flat > 0.035 ? Math.atan2(nx / flat, nz / flat) : lot;
    // (as low as its foot needs: no higher than the ground at its middle, and low enough that its buried part reaches
    // the ground at the lowest of its outline's four corners and four sides' middles)
    const ax = cos(turn), az = -sin(turn), fx = sin(turn), fz = cos(turn), hw = 0.5 * p.piece.width * p.k, hd = 0.5 * p.piece.depth * p.k;
    let low = Infinity;
    for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) low = Math.min(low, m.ground(p.x + ax * hw * u + fx * hd * v, p.z + az * hw * u + fz * hd * v));
    const y = Math.min(m.ground(p.x, p.z), low + bury - 0.05 * bury);
    add({ x: p.x, z: p.z, r: p.r });
    out.push({ piece: p.piece.id, kind: p.piece.kind, x: p.x, y, z: p.z, turn, scale: [p.k, p.k, p.k] });
    stood++;
  }
  return out;
}

/** The mask's edge where its share is one half, as lines walked with the mask on the left (so the faces of
 * standLine(..., 'right') look out of it), straightened to legs about a wall's width long. */
function maskLines(m: ReturnType<typeof maskReader>, kit: readonly StandPiece[]): { points: [number, number][]; closed: boolean }[] {
  const { W, H, ex, ez, cx, cz } = m, share = (i: number, j: number) => m.shares[j * W + i];
  const wall = kit.find((p) => (p.role ?? 'wall') === 'wall') ?? kit[0], width = wall.width;
  // Marching squares. Each cell with the edge through it gives one or two pieces of line from one of its sides to
  // another, each side named by a number (the side's lower corner and whether it runs east or south). Where two
  // corners across from each other are in and two out, the middle of the cell decides which way the line goes.
  const sideId = (i: number, j: number, south: boolean) => 2 * (j * W + i) + (south ? 1 : 0);
  const pointOf = (id: number): [number, number] => {
    const c = id >> 1, i = c % W, j = Math.floor(c / W), south = id & 1, a = share(i, j), b = south ? share(i, j + 1) : share(i + 1, j), t = Math.abs(b - a) < 1e-12 ? 0.5 : (0.5 - a) / (b - a);
    return south ? [-ex / 2 + i * cx, -ez / 2 + (j + t) * cz] : [-ex / 2 + (i + t) * cx, -ez / 2 + j * cz];
  };
  const next = new Map<number, number>();
  for (let j = 0; j + 1 < H; j++) for (let i = 0; i + 1 < W; i++) {
    const v = [share(i, j), share(i + 1, j), share(i + 1, j + 1), share(i, j + 1)], inside = v.map((s) => s >= 0.5);
    // (the cell's four sides, in order round it: north, east, south, west, each between corners k and k + 1)
    const sides = [sideId(i, j, false), sideId(i + 1, j, true), sideId(i, j + 1, false), sideId(i, j, true)];
    const crossed = [0, 1, 2, 3].filter((s) => inside[s] !== inside[(s + 1) % 4]);
    if (!crossed.length) continue;
    // (walking round the cell north, east, south, west, a side is crossed out to in, or in to out. Each piece of line
    // runs from an out-to-in side to an in-to-out side, which puts the mask on its left as it goes)
    const ins = crossed.filter((s) => inside[s] && !inside[(s + 1) % 4]), outs = crossed.filter((s) => !inside[s] && inside[(s + 1) % 4]);
    if (ins.length === 1) { next.set(sides[outs[0]], sides[ins[0]]); continue; }
    // (a saddle, two corners across from each other in: with the middle in, the line cuts off each corner that is
    // out, joining the two sides that meet at it; with the middle out, each corner that is in. The out-to-in side
    // o starts at corner o, which is out, and ends at corner o + 1, which is in.)
    const middle = (v[0] + v[1] + v[2] + v[3]) / 4 >= 0.5;
    for (const o of outs) next.set(sides[o], sides[middle ? (o + 3) % 4 : (o + 1) % 4]);
  }
  // Joining the pieces into lines: from each start that no piece ends at (a line that runs off the picture), then
  // round whatever is left (closed lines).
  const ends = new Set(next.values()), seen = new Set<number>(), lines: { points: [number, number][]; closed: boolean }[] = [];
  const follow = (start: number) => { const ids = [start]; seen.add(start); for (let at = next.get(start); at !== undefined && !seen.has(at); at = next.get(at)) { ids.push(at); seen.add(at); } return ids; };
  for (const s of [...next.keys()].sort((a, b) => a - b)) if (!ends.has(s) && !seen.has(s)) lines.push({ points: follow(s).map(pointOf), closed: false });
  for (const s of [...next.keys()].sort((a, b) => a - b)) if (!seen.has(s)) lines.push({ points: follow(s).map(pointOf), closed: true });
  const kept: { points: [number, number][]; closed: boolean }[] = [];
  for (const line of lines) {
    let pts = straighten(line.points, 0.1 * width, line.closed);
    // (no leg much shorter than a wall: a short leg is a wall of its own, turned its own way)
    for (let changed = true; changed && pts.length > (line.closed ? 3 : 2);) {
      changed = false;
      let shortest = -1, best = 0.6 * width;
      for (let a = line.closed ? 0 : 1; a < (line.closed ? pts.length : pts.length - 1); a++) {
        const b = pts[(a + 1) % pts.length], p = pts[a], q = pts[(a + pts.length - 1) % pts.length], l = Math.min(hyp(b[0] - p[0], b[1] - p[1]), hyp(p[0] - q[0], p[1] - q[1]));
        if (l < best) { best = l; shortest = a; }
      }
      if (shortest >= 0) { pts = pts.filter((_, a) => a !== shortest); changed = true; }
    }
    let length = 0;
    for (let a = 0; a + 1 < pts.length; a++) length += hyp(pts[a + 1][0] - pts[a][0], pts[a + 1][1] - pts[a][1]);
    if (pts.length < 2 || length < 0.5 * width) continue;
    // (with heights: the ground outside the line, a few metres off, must be lower than inside; else it is a back)
    if (m.heights) {
      let rise = 0;
      for (let a = 0; a + 1 < pts.length; a++) {
        const p = pts[a], q = pts[a + 1], l = hyp(q[0] - p[0], q[1] - p[1]) || 1, ox = -(q[1] - p[1]) / l, oz = (q[0] - p[0]) / l, mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, off = Math.max(2 * cx, 0.5 * wall.depth);
        rise += (m.ground(mx + ox * off, mz + oz * off) - m.ground(mx - ox * off, mz - oz * off)) * l;
      }
      if (rise > 0) continue;
    }
    kept.push({ points: pts, closed: line.closed && pts.length > 2 });
  }
  return kept;
}

/** A line with the points that stray less than `tolerance` from it dropped (Douglas and Peucker, 1973: keep the
 * point furthest from the chord if it is further than the tolerance, and do the same each side of it). */
function straighten(points: [number, number][], tolerance: number, closed: boolean): [number, number][] {
  if (points.length < 3) return points;
  // (a closed line is split at its first point and the point furthest from it, and each half straightened)
  if (closed) {
    let far = 0, best = -1;
    for (let a = 1; a < points.length; a++) { const d = hyp(points[a][0] - points[0][0], points[a][1] - points[0][1]); if (d > best) { best = d; far = a; } }
    const one = straighten(points.slice(0, far + 1), tolerance, false), two = straighten([...points.slice(far), points[0]], tolerance, false);
    return [...one.slice(0, -1), ...two.slice(0, -1)];
  }
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!, p = points[a], q = points[b], dx = q[0] - p[0], dz = q[1] - p[1], l = hyp(dx, dz);
    let far = -1, best = tolerance;
    for (let c = a + 1; c < b; c++) {
      const d = l > 1e-12 ? Math.abs((points[c][0] - p[0]) * dz - (points[c][1] - p[1]) * dx) / l : hyp(points[c][0] - p[0], points[c][1] - p[1]);
      if (d > best) { best = d; far = c; }
    }
    if (far >= 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  return points.filter((_, a) => keep[a]);
}

/** A cave as Terrain lists one (its lines.json): where its mouth is, the way it looks out (radians round from north,
 * clockwise), how wide it is across and how far it reaches into the hill, metres. */
export interface CaveMouth { x: number; z: number; facing: number; across: number; reach: number;
  /** The floor's height at the mouth, metres (the ground's there, if a land is given and this is not). */
  y?: number }

/**
 * Stands a cave's pieces from one of Terrain's cave records: the mouth at the mouth, looking out, then lengths of
 * tunnel one behind another into the hill for as far as the cave reaches, and an end. `pieces` are the cave kit's,
 * named by role ("mouth", "tunnel", "end" and any others to take turns as the tunnel: "chamber", "squeeze",
 * "pillar"). All are scaled alike to the cave's width, by no more than a quarter either way. The floor is level.
 */
export function standCave(mouth: CaveMouth, pieces: readonly { id: string; role: string; width: number; depth: number }[], land?: Land): Standing[] {
  const find = (role: string) => pieces.find((p) => p.role === role), first = find('mouth'), tunnel = find('tunnel'), end = find('end');
  if (!first || !tunnel || !end) return [];
  const k = Math.min(1.25, Math.max(0.75, mouth.across / first.width)), fx = Math.sin(mouth.facing), fz = -Math.cos(mouth.facing), turn = Math.atan2(fx, fz);
  const y = mouth.y ?? (land ? heightAt(land, mouth.x, mouth.z) : 0), between = ['tunnel', 'chamber', 'tunnel', 'squeeze', 'pillar'].map(find).filter((p): p is NonNullable<typeof p> => !!p);
  const out: Standing[] = [];
  let back = 0;
  const put = (p: { id: string; depth: number }) => { out.push({ piece: p.id, kind: 'cave', x: mouth.x - fx * back, y, z: mouth.z - fz * back, turn, scale: [k, k, k] }); back += p.depth * k; };
  put(first);
  for (let i = 0; back + end.depth * k < mouth.reach && i < 40; i++) put(between[i % between.length]);
  put(end);
  return out;
}
