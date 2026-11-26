// The rock mass: a solid cut into blocks by three families of parallel planes (the beds and two sets of steep
// joints), with some of the outer blocks fallen away. It is one field over space, negative inside the rock, so a
// piece is one solid with flat faces meeting at sharp edges, never a pile of separate lumps.
//
// Spacing. The planes of a family are not evenly spaced: each is moved from its even place by a seeded amount, after
// S. D. Priest and J. A. Hudson, "Discontinuity spacings in rock" (Int. J. Rock Mech. Min. Sci., 1976), who measured
// joint spacings along scanlines and found them irregular, not periodic. (Their fitted distribution is the negative
// exponential; here the movement is bounded, so no block is thinner than 0.4 of the mean and neighbours stay in order.)
//
// Blocks. Three families cut the mass into blocks, as in R. E. Goodman and G.-H. Shi, "Block Theory and Its
// Application to Rock Engineering" (1985). A block is kept if its middle lies inside the piece's rounded box; then the
// outer blocks above the ground are lost with a seeded chance, pass by pass inward, and whatever no longer touches
// the largest body through a shared face is dropped. Keeping whole blocks, rather than clipping them to an outline,
// means every face of the piece is a bed or a joint. Building rock scenery from blocks kept or removed in an implicit
// field follows A. Paris, A. Peytavie, E. Guérin, J.-M. Dischler and E. Galin, "Modeling rocky scenery using implicit
// blocks" (The Visual Computer, 2020), and T. Ito, T. Fujimoto, K. Muraoka and N. Chiba, "Modeling rocky scenery
// taking into account joints" (Computer Graphics International, 2003).
//
// Weathering. Each kept block is shrunk by half the joint opening and its edges and corners rounded (a rounded box:
// corners lose most, edges less, faces nothing, the order in which real blocks weather; M. Beardall, M. Farley,
// D. Ouderkirk and others, "Goblins by spheroidal weathering", Eurographics Workshop on Natural Phenomena, 2007).
// The grooves this opens between blocks are closed at a set depth by the unshrunk body moved inward, so the piece
// stays one solid.
import { type V, RAD, inverseRows, norm, rotate } from './kit';
import { unit1, unit3, vnoise } from './noise';
import type { Recipe } from './recipe';

/** One family of parallel planes: its unit normal, mean spacing, how far a plane may move (in spacings) and its seed. */
export interface Family { n: V; s: number; jitter: number; seed: number }

const EDGE = 3; // spare planes kept beyond the block table on each side, so neighbours can always be looked up

export interface Mass {
  fam: [Family, Family, Family];
  /** The first block index of the table in each family, and how many blocks it holds. */
  lo: [number, number, number];
  dim: [number, number, number];
  /** Each family's plane positions along its normal, from index lo - EDGE. */
  planes: [Float64Array, Float64Array, Float64Array];
  /** 1 where a block is rock. */
  keep: Uint8Array;
  kept: number;
  /** The thinnest block's thickness, metres. */
  thin: number;
  /** The box that holds every kept block. */
  bounds: { min: V; max: V };
  seed: number;
}

const planeAt = (f: Family, k: number) => (k + (unit1(k, f.seed) - 0.5) * f.jitter) * f.s;
const indexOf = (f: Family, t: number) => {
  const k = Math.floor(t / f.s);
  return t < planeAt(f, k) ? k - 1 : t >= planeAt(f, k + 1) ? k + 1 : k;
};

/** Builds the mass for a recipe: its three plane families and which blocks are rock. */
export function createMass(r: Recipe, seed: number): Mass {
  const { form, fabric } = r;
  const strike: V = [Math.cos(fabric.strike * RAD), 0, Math.sin(fabric.strike * RAD)];
  const bedN = norm(rotate([0, 1, 0], strike, fabric.dip * RAD));
  const jointB = norm(rotate(strike, [0, 1, 0], fabric.jointAngle * RAD));
  const fam: [Family, Family, Family] = [
    { n: bedN, s: fabric.beds, jitter: 0.6 * fabric.bedVary, seed: (seed ^ 0x51ed270b) | 0 },
    { n: strike, s: fabric.jointA, jitter: 0.6 * fabric.jointVary, seed: (seed ^ 0x2f8a6d15) | 0 },
    { n: jointB, s: fabric.jointB, jitter: 0.6 * fabric.jointVary, seed: (seed ^ 0x7c3b9e61) | 0 },
  ];
  const inv = inverseRows(fam[0].n, fam[1].n, fam[2].n);
  if (!inv) throw new Error('The beds and joints lie in one plane; change the dip or the joint angle.');
  const at = (a: number, b: number, c: number): V => [inv[0][0] * a + inv[0][1] * b + inv[0][2] * c, inv[1][0] * a + inv[1][1] * b + inv[1][2] * c, inv[2][0] * a + inv[2][1] * b + inv[2][2] * c];

  // The piece's box, from the ground line down by `bury` and up by `height`.
  const hx = form.width / 2, hz = form.depth / 2, y0 = -form.bury, y1 = form.height, cy = (y0 + y1) / 2, hy = (y1 - y0) / 2;
  const lo: [number, number, number] = [0, 0, 0], dim: [number, number, number] = [0, 0, 0];
  const planes = [] as unknown as [Float64Array, Float64Array, Float64Array];
  let thin = Infinity;
  for (let f = 0; f < 3; f++) {
    let tMin = Infinity, tMax = -Infinity;
    for (let c = 0; c < 8; c++) {
      const t = fam[f].n[0] * (c & 1 ? hx : -hx) + fam[f].n[1] * (c & 2 ? y1 : y0 - 2 * fabric.beds) + fam[f].n[2] * (c & 4 ? hz : -hz);
      tMin = Math.min(tMin, t); tMax = Math.max(tMax, t);
    }
    lo[f] = indexOf(fam[f], tMin) - 1;
    dim[f] = indexOf(fam[f], tMax) + 2 - lo[f];
    const p = planes[f] = new Float64Array(dim[f] + 1 + 2 * EDGE);
    for (let i = 0; i < p.length; i++) p[i] = planeAt(fam[f], lo[f] - EDGE + i);
    for (let i = 1; i < p.length; i++) thin = Math.min(thin, p[i] - p[i - 1]);
  }
  const [n0, n1, n2] = dim, count = n0 * n1 * n2;
  if (count > 4_000_000) throw new Error('Too many blocks for one piece: make the beds or joints wider apart, or the piece smaller.');
  const keep = new Uint8Array(count);
  const id = (i: number, j: number, k: number) => i + n0 * (j + n1 * k);
  const mid = (f: number, i: number) => (planes[f][i + EDGE] + planes[f][i + EDGE + 1]) / 2;
  const centreY = new Float32Array(count);
  const floor = y0 - 0.85 * fam[0].s;
  let best = -1, bestD = Infinity;
  for (let k = 0; k < n2; k++) for (let j = 0; j < n1; j++) for (let i = 0; i < n0; i++) {
    const p = at(mid(0, i), mid(1, j), mid(2, k)), x = p[0] / hx, z = p[2] / hz;
    // (a rounded box: the fourth-power "superquadric" of A. H. Barr, "Superquadrics and angle-preserving
    // transformations", IEEE Computer Graphics and Applications, 1981. Below its middle it is a straight-sided
    // prism that runs on under the ground, far enough that the lowest bed kept ends at or below `bury`)
    const y = p[1] >= cy ? (p[1] - cy) / hy : p[1] >= floor ? 0 : 2;
    const d = x * x * x * x + y * y * y * y + z * z * z * z;
    centreY[id(i, j, k)] = p[1];
    if (d <= 1) keep[id(i, j, k)] = 1;
    if (d < bestD) { bestD = d; best = id(i, j, k); }
  }
  keep[best] = 1; // (a piece smaller than one block is that one block)

  // Loss: outer blocks above the ground fall away, one pass per block of depth.
  const NB = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const has = (i: number, j: number, k: number) => i >= 0 && j >= 0 && k >= 0 && i < n0 && j < n1 && k < n2 && keep[id(i, j, k)] === 1;
  for (let pass = 0; pass < r.break.depth; pass++) {
    const gone: number[] = [];
    for (let k = 0; k < n2; k++) for (let j = 0; j < n1; j++) for (let i = 0; i < n0; i++) {
      const c = id(i, j, k);
      if (!keep[c] || c === best || centreY[c] <= 0) continue;
      if (NB.every(([a, b, d]) => has(i + a, j + b, k + d))) continue;
      if (unit3(i + lo[0], j + lo[1], k + lo[2], (seed ^ Math.imul(pass + 1, 0x6b43a9b5)) | 0) < r.break.loss * 0.6) gone.push(c);
    }
    for (const c of gone) keep[c] = 0;
  }

  // Blocks that touch only along an edge or at a corner would pinch the surface there (it would no longer be the
  // skin of one solid). Wherever four blocks round an edge, or eight round a corner, hold rock or air in two parts
  // that meet only so, one of the air blocks is made rock, until none is left: the mass is then "well-composed"
  // (L. Latecki, U. Eckhardt and A. Rosenfeld, "Well-composed sets", Computer Vision and Image Understanding, 1995).
  const joined = (mask: number) => {
    if (!mask) return true;
    let seenBits = mask & -mask;
    for (let grew = true; grew;) { grew = false; for (let b = 0; b < 8; b++) if (seenBits & (1 << b)) for (const n of [b ^ 1, b ^ 2, b ^ 4]) if (mask & (1 << n) && !(seenBits & (1 << n))) { seenBits |= 1 << n; grew = true; } }
    return seenBits === mask;
  };
  for (let changed = true; changed;) {
    changed = false;
    for (let k = 0; k < n2 - 1; k++) for (let j = 0; j < n1 - 1; j++) for (let i = 0; i < n0 - 1; i++) {
      let mask = 0;
      for (let b = 0; b < 8; b++) if (keep[id(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))]) mask |= 1 << b;
      if (mask === 0 || mask === 255) continue;
      let fill = -1;
      // (the six faces of the 2 x 2 x 2: a face with rock on one diagonal only)
      for (let a = 0; a < 3 && fill < 0; a++) for (let side = 0; side < 2 && fill < 0; side++) {
        const u = (a + 1) % 3, v = (a + 2) % 3, at = (x: number, y: number) => (side << a) | (x << u) | (y << v);
        const r = (x: number, y: number) => (mask >> at(x, y)) & 1;
        if (r(0, 0) && r(1, 1) && !r(1, 0) && !r(0, 1)) fill = at(1, 0);
        else if (r(1, 0) && r(0, 1) && !r(0, 0) && !r(1, 1)) fill = at(0, 0);
      }
      if (fill < 0 && (!joined(mask) || !joined(~mask & 255))) for (let b = 0; b < 8; b++) if (!(mask & (1 << b))) { fill = b; break; }
      if (fill >= 0) { keep[id(i + (fill & 1), j + ((fill >> 1) & 1), k + (fill >> 2))] = 1; changed = true; }
    }
  }

  // Keep only the body joined to the middle block through shared faces.
  const seen = new Uint8Array(count), queue = [best];
  seen[best] = 1;
  for (let q = 0; q < queue.length; q++) {
    const c = queue[q], i = c % n0, j = Math.floor(c / n0) % n1, k = Math.floor(c / (n0 * n1));
    for (const [a, b, d] of NB) if (has(i + a, j + b, k + d) && !seen[id(i + a, j + b, k + d)]) { seen[id(i + a, j + b, k + d)] = 1; queue.push(id(i + a, j + b, k + d)); }
  }
  const min: V = [Infinity, Infinity, Infinity], max: V = [-Infinity, -Infinity, -Infinity];
  for (let c = 0; c < count; c++) {
    keep[c] = seen[c];
    if (!keep[c]) continue;
    const i = c % n0, j = Math.floor(c / n0) % n1, k = Math.floor(c / (n0 * n1));
    for (let e = 0; e < 8; e++) {
      const p = at(planes[0][i + EDGE + (e & 1)], planes[1][j + EDGE + ((e >> 1) & 1)], planes[2][k + EDGE + ((e >> 2) & 1)]);
      for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], p[a]); max[a] = Math.max(max[a], p[a]); }
    }
  }
  return { fam, lo, dim, planes, keep, kept: queue.length, thin, bounds: { min, max }, seed };
}

/** A field over space: negative inside the rock, positive outside, about the distance to the surface near it. */
export type Field = (x: number, y: number, z: number) => number;

export interface FieldOptions {
  /** Rounding radius of block edges, metres. */
  round: number;
  /** Width of the opened joints, metres. */
  gap: number;
  /** Height of the low, broad unevenness of a face, metres. */
  rough: number;
}

/** How far from the surface the field is true, metres: beyond it the field holds this value. */
export const reachOf = (m: Mass) => 0.45 * Math.min(m.fam[0].s, m.fam[1].s, m.fam[2].s);
/** The most a block's edges can be rounded, metres. */
export const maxRound = (m: Mass) => 0.2 * Math.min(m.fam[0].s, m.fam[1].s, m.fam[2].s);

/** The mass as a field, with its blocks rounded and its joints opened as asked. */
export function createField(m: Mass, o: FieldOptions): Field {
  const [f0, f1, f2] = m.fam, [p0, p1, p2] = m.planes, [l0, l1, l2] = m.lo, [d0, d1, d2] = m.dim, keep = m.keep;
  const M = reachOf(m), r = Math.min(o.round, maxRound(m)), g = Math.min(o.gap, 0.1 * m.thin) / 2;
  const carve = r > 0 || g > 0;
  // (how deep a groove between two blocks may go before the solid body behind closes it)
  const core = carve ? Math.min(M * 0.6, Math.max(1.3 * r, 3 * g) + g) : 0;
  const waveLow = 1 / (0.6 * m.thin), seedA = (m.seed ^ 0x1b873593) | 0;
  // For each family: the block slabs within reach of the point (its own first), each with its index and distance.
  const idx = [new Int32Array(5), new Int32Array(5), new Int32Array(5)], dist = [new Float64Array(5), new Float64Array(5), new Float64Array(5)];
  const cnt = [0, 0, 0], inner = [0, 0, 0];
  const near = (f: number, fam: Family, p: Float64Array, lo: number, n: number, t: number): boolean => {
    let k = Math.floor(t / fam.s) - lo + EDGE;
    if (k < 1 || k > n + 2 * EDGE - 2) return false;
    if (t < p[k]) k--; else if (t >= p[k + 1]) k++;
    const below = t - p[k], above = p[k + 1] - t, I = idx[f], D = dist[f];
    I[0] = k - EDGE; D[0] = 0; inner[f] = below < above ? below : above;
    let c = 1;
    for (let j = k - 1, d = below; d < M && j >= 0 && c < 3; j--) { I[c] = j - EDGE; D[c++] = d; d += p[j + 1] - p[j]; }
    for (let j = k + 1, d = above, e = 0; d < M && j < p.length - 1 && e < 2; j++, e++) { I[c] = j - EDGE; D[c++] = d; d += p[j + 1] - p[j]; }
    cnt[f] = c;
    return true;
  };
  return (x, y, z) => {
    if (!near(0, f0, p0, l0, d0, f0.n[0] * x + f0.n[1] * y + f0.n[2] * z) || !near(1, f1, p1, l1, d1, f1.n[0] * x + f1.n[1] * y + f1.n[2] * z)
      || !near(2, f2, p2, l2, d2, f2.n[0] * x + f2.n[1] * y + f2.n[2] * z)) return M;
    const I0 = idx[0], I1 = idx[1], I2 = idx[2], D0 = dist[0], D1 = dist[1], D2 = dist[2];
    const oi = I0[0], oj = I1[0], ok = I2[0];
    const own = oi >= 0 && oj >= 0 && ok >= 0 && oi < d0 && oj < d1 && ok < d2 ? keep[oi + d0 * (oj + d1 * ok)] : 0;
    let other = M * M, shrunk = M;
    for (let a = 0; a < cnt[0]; a++) {
      const i = I0[a], qa = D0[a], inI = i >= 0 && i < d0;
      for (let b = 0; b < cnt[1]; b++) {
        const j = I1[b], qb = D1[b], inJ = inI && j >= 0 && j < d1;
        for (let c = 0; c < cnt[2]; c++) {
          const k = I2[c], qc = D2[c];
          const rock = inJ && k >= 0 && k < d2 ? keep[i + d0 * (j + d1 * k)] : 0;
          if (rock !== own) { const d = qa * qa + qb * qb + qc * qc; if (d < other) other = d; }
          if (rock && carve) {
            // (the block shrunk by half the joint opening, as a rounded box)
            const sx = (a ? qa : -inner[0]) + g + r, sy = (b ? qb : -inner[1]) + g + r, sz = (c ? qc : -inner[2]) + g + r;
            const ox = sx > 0 ? sx : 0, oy = sy > 0 ? sy : 0, oz = sz > 0 ? sz : 0, top = sx > sy ? (sx > sz ? sx : sz) : sy > sz ? sy : sz;
            const v = Math.sqrt(ox * ox + oy * oy + oz * oz) + (top < 0 ? top : 0) - r;
            if (v < shrunk) shrunk = v;
          }
        }
      }
    }
    let v = own ? -Math.sqrt(other) : Math.sqrt(other);
    if (carve) { v += core; if (shrunk < v) v = shrunk; }
    if (o.rough > 0) v += o.rough * vnoise(x * waveLow, y * waveLow, z * waveLow, seedA);
    return v;
  };
}

/** The rock's fine grain alone, as a height in metres: read for the normal picture only. */
export function createGrain(m: Mass, height: number): Field {
  const seedB = (m.seed ^ 0x38b34ae5) | 0, seedC = (m.seed ^ 0x5bd1e995) | 0;
  return (x, y, z) => height * (vnoise(x * 17, y * 17, z * 17, seedB) + 0.4 * vnoise(x * 53, y * 53, z * 53, seedC));
}

/** Which block a point lies in: its three indices written to `out`. */
export function blockAt(m: Mass, x: number, y: number, z: number, out: Int32Array) {
  for (let f = 0; f < 3; f++) out[f] = indexOf(m.fam[f], m.fam[f].n[0] * x + m.fam[f].n[1] * y + m.fam[f].n[2] * z);
}
