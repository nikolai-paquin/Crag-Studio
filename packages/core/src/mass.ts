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
// Whole blocks alone read as masonry (the owner's judgement, 2026-11-26), so the blocks are only the rock's frame.
// The joints lean and swing, a boulder is broken to a many-sided lump by cuts all round it, a cliff is carved to a
// face of pillars and ledges, and every face is made of the scars of what has broken off it (see "Broken faces").
//
// Weathering works on the rock's outer shape, from outside in, not on each block:
// - Outer edges and corners are rounded (corners lose most, edges less, faces nothing, the order in which rock
//   weathers; M. Beardall, M. Farley, D. Ouderkirk and others, "Goblins by spheroidal weathering", Eurographics
//   Workshop on Natural Phenomena, 2007). Edges inside the mass, where two blocks of rock meet, are left alone.
// - Joints between two blocks of rock are cracks: a narrow notch, widest at the surface, closing a little way in.
// - Each bed has its own hardness, and the surface of a softer bed stands further back, so beds show as ledges and
//   recesses along the face (differential weathering of beds; J. Dorsey, A. Edelman, H. W. Jensen, J. Legakis and
//   H. K. Pedersen, "Modeling and rendering of weathered stone", SIGGRAPH 1999, weather stone from its surface inward
//   by its local hardness in the same spirit).
// - Corners are broken off by flat cuts, as a fallen block's are (Terrain's small stones are cut from a ball by planes
//   in the same way), joined to the rest by a small fillet (A. Ricci, "A constructive geometry for computer
//   graphics", The Computer Journal, 1973, blends solids' defining functions like this).
import { type V, RAD, inverseRows, norm, rotate, hyp, cos, sin } from './kit';
import { hash3, unit1, unit3, vnoise } from './noise';
import type { Recipe } from './recipe';

/** One family of parallel planes: its unit normal, mean spacing, how far a plane may move (in spacings) and its seed. */
export interface Family { n: V; s: number; jitter: number; seed: number;
  /** Added to a point's place along the normal before the planes are looked up: it slides the whole family. */
  off: number }

const EDGE = 5; // spare planes kept beyond the block table on each side, so neighbours can always be looked up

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
  /** Flat cuts that break corners off: the rock lies where n . p <= d for every one. */
  chips: { n: V; d: number;
    /** The middle of the cut, and how domed it is (the drop per metre squared away from its middle; 0 flat). */
    c: V; dome: number }[];
  /** For each block, which of its three far sides has no joint: bit f set means the block and the next one along
   * family f are one piece of rock (no crack between them, and they fall together or not at all). */
  heal: Uint8Array;
  /** A cliff's face: a curved surface the rock is carved back to (null for other kinds). */
  face: { batter: number; swell: number; seed: number;
    /** How far a pillar (the rock between two joints of the first set) stands forward or back of its neighbours,
     * how far its front bulges as a share of its width, and how far a soft bed's front stands back, metres. */
    step: number; bulge: number; ledge: number;
    /** The height of the tallest pillar's top, and how far below it the others may end, metres. */
    top: number; drop: number;
    /** Where the piece's middle lies along the formation, half the piece's width, the length of each end over which the face turns back into the hill, and how far
     * back it has gone by the very end (0 for a piece whose ends are joints, made to stand against a neighbour), metres. */
    mid: number; half: number; turn: number; fall: number;
    /** A corner: how far back its half-round face goes at its ends (0 for other pieces). A cap: how far its top
     * falls from brow to back (0 for others). And the piece's depth. Metres. */
    round: number; sink: number; deep: number } | null;
  /** The piece's flat underside: no rock below this height (a little under its bury depth). */
  base: number;
  /** How far each family's planes wander from flat, metres. */
  wander: [number, number, number];
  /** Where the piece's middle lies along its formation, metres: the piece's own x is the formation's less this. */
  shift: number;
  /** Each bed's hardness, 0 (softest) to 1, from index lo[0] - EDGE. */
  hard: Float64Array;
  seed: number;
  /** A cliff piece for a row above the first (see kitOf's tiers): where the piece's own origin lies in the formation
   * besides `shift`, metres (up, and back into the hill as -z). Its beds, joints and blocks are the formation's
   * there, so they carry on from the row below. Absent for every other piece. */
  lift?: V;
}

const planeAt = (f: Family, k: number) => (k + (unit1(k, f.seed) - 0.5) * f.jitter) * f.s;
const indexOf = (f: Family, t: number) => {
  const k = Math.floor(t / f.s);
  return t < planeAt(f, k) ? k - 1 : t >= planeAt(f, k + 1) ? k + 1 : k;
};

/** How far forward (along +z) a cliff's face stands at a place across it (x) and up it (y), metres: its lean, and
 * broad swells of two sizes, the larger a few metres across and taller than wide. */
export function frontAt(face: NonNullable<Mass['face']>, x: number, y: number): number {
  // (the larger swell is sharpened on its outward side, so buttresses stand as rounded ribs between wider bays)
  const broad = vnoise(x / 4.2, y / 9, 0.37, face.seed), rib = broad > 0 ? broad * (1.6 - 0.6 * broad) : broad;
  return -face.batter * (y > 0 ? y : 0) + face.swell * (1.3 * rib + 0.4 * vnoise(x / 1.7, y / 2.6, 5.11, face.seed));
}

/** A cliff's front line in plan, at ground level: how far forward it stands at a place along it, metres, for swells
 * of the given size. (The broad part of frontAt(), for a body with no blocks to carve: columnar rock.) */
export function frontOutline(seed: number, swell: number, x: number): number {
  const broad = vnoise(x / 4.2, 0, 0.37, seed), rib = broad > 0 ? broad * (1.6 - 0.6 * broad) : broad;
  return swell * (1.3 * rib + 0.4 * vnoise(x / 1.7, 0, 5.11, seed));
}

/** Builds the mass for a recipe: its three plane families and which blocks are rock. */
export function createMass(r: Recipe, seed: number, window: { at: number; turned: boolean; role?: 'wall' | 'cap' | 'nose' | 'corner'; up?: number; back?: number } = { at: 0, turned: true }): Mass {
  // (a cliff piece is a window on a formation that runs on along x: `at` is where the window's middle lies along
  // it. Two pieces of one recipe at different places are cut from the same rock, so its beds run through both.)
  const X0 = r.kind === 'cliff' ? window.at : 0;
  // (a piece for a row above the first is a window raised by `up` and set back by `back`. Only the rock's structure
  // is read there: its plane families are slid so that a point of the piece finds the formation's beds and joints
  // as they are at that point raised and set back. Everything else (its face, its foot, its ground line, what falls
  // away) stays the piece's own, so it is built as any other piece and stood a row higher.)
  const lift: V | null = r.kind === 'cliff' && ((window.up ?? 0) !== 0 || (window.back ?? 0) !== 0) ? [0, window.up ?? 0, -(window.back ?? 0)] : null;
  const { form, fabric } = r;
  const strike: V = [cos(fabric.strike * RAD), 0, sin(fabric.strike * RAD)];
  const bedN = norm(rotate([0, 1, 0], strike, fabric.dip * RAD));
  // (steep joints are seldom upright: each set leans its own way, so blocks are skewed, never square-cut boxes)
  const lean = (fabric.lean ?? 0) * RAD, flatB = rotate(strike, [0, 1, 0], fabric.jointAngle * RAD);
  const jointA = norm([strike[0] * cos(lean), sin(lean), strike[2] * cos(lean)]);
  const jointB = norm([flatB[0] * cos(0.6 * lean), -sin(0.6 * lean), flatB[2] * cos(0.6 * lean)]);
  const fam: [Family, Family, Family] = [
    { n: bedN, s: fabric.beds, jitter: 0.6 * fabric.bedVary, seed: (seed ^ 0x51ed270b) | 0, off: 0 },
    { n: jointA, s: fabric.jointA, jitter: 0.6 * fabric.jointVary, seed: (seed ^ 0x2f8a6d15) | 0, off: 0 },
    { n: jointB, s: fabric.jointB, jitter: 0.6 * fabric.jointVary, seed: (seed ^ 0x7c3b9e61) | 0, off: 0 },
  ];
  // (a boulder's joints are slid so that a block's middle sits on the piece's middle: a boulder narrower than its
  // joint spacing is then one whole block, not the meeting of four)
  if (r.kind !== 'cliff') for (const f of [fam[1], fam[2]]) { const k = indexOf(f, 0); f.off = (planeAt(f, k) + planeAt(f, k + 1)) / 2; }
  if (lift) for (const f of fam) f.off = f.n[0] * lift[0] + f.n[1] * lift[1] + f.n[2] * lift[2];
  const inv = inverseRows(fam[0].n, fam[1].n, fam[2].n);
  if (!inv) throw new Error('The beds and joints lie in one plane; change the dip or the joint angle.');
  const at = (ta: number, tb: number, tc: number): V => { const a = ta - fam[0].off, b = tb - fam[1].off, c = tc - fam[2].off; return [inv[0][0] * a + inv[0][1] * b + inv[0][2] * c, inv[1][0] * a + inv[1][1] * b + inv[1][2] * c, inv[2][0] * a + inv[2][1] * b + inv[2][2] * c]; };

  // The piece's box, from the ground line down by `bury` and up by `height`. A boulder is centred on the origin; a
  // cliff piece has its face at z = 0, looking along +z, and runs back from it by `depth`.
  const cliff = r.kind === 'cliff', hx = form.width / 2, y0 = -form.bury, y1 = form.height, cy = (y0 + y1) / 2, hy = (y1 - y0) / 2;
  // A cliff's face is not a plane and not a wall of blocks. The rock is carved back to a curved surface that leans by
  // its batter and stands forward and back in broad swells, and on that surface the rock's own structure shows as it
  // does on a massive sandstone wall: the joints of the first set split it into pillars, each with a rounded front,
  // standing a little forward or back of its neighbours and ending at its own height, with a cleft where two meet;
  // and the softer beds stand back as rounded recesses under the harder ones.
  const relief = form.relief ?? 0, corner = cliff && window.role === 'corner';
  const face = cliff ? { batter: sin((form.batter ?? 0) * RAD) / cos((form.batter ?? 0) * RAD), swell: relief * 0.55 * Math.max(fabric.jointA, fabric.jointB), seed: (seed ^ 0x4cf5ad43) | 0,
    step: relief * 0.3 * fabric.jointA, bulge: relief * 0.07, ledge: r.weather.recess * Math.min(0.9, 0.5 * fabric.beds), top: form.height, drop: relief * 0.25 * form.height,
    mid: X0, half: hx, turn: Math.min(0.22 * form.width, form.depth), fall: window.turned ? 0.8 * form.depth : 0,
    // (a corner's face goes round a half-ellipse in plan, as far back as half its width or a depth and a half; a cap's
    // top falls by 0.3 of its height from its brow to its back)
    round: corner ? Math.min(hx, 1.5 * form.depth) : 0, sink: window.role === 'cap' ? 0.3 * form.height : 0, deep: form.depth } : null;
  // (the blocks kept reach forward of everything the face can do)
  const z0 = cliff ? -(corner ? Math.max(form.depth, Math.min(hx, 1.5 * form.depth) + 1.5) : form.depth) : -form.depth / 2, z1 = face ? 1.7 * face.swell + 1.4 * face.step + 1.6 * face.bulge * fabric.jointA + 0.3 : form.depth / 2, hz = form.depth / 2;
  const lo: [number, number, number] = [0, 0, 0], dim: [number, number, number] = [0, 0, 0];
  const planes = [] as unknown as [Float64Array, Float64Array, Float64Array];
  let thin = Infinity;
  for (let f = 0; f < 3; f++) {
    let tMin = Infinity, tMax = -Infinity;
    for (let c = 0; c < 8; c++) {
      const t = fam[f].n[0] * (X0 + (c & 1 ? hx : -hx)) + fam[f].n[1] * (c & 2 ? y1 : y0 - 2 * fabric.beds) + fam[f].n[2] * (c & 4 ? z1 : z0) + (lift ? fam[f].off : 0);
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
  const centreY = new Float32Array(count), centreZ = new Float32Array(count), behind = new Float32Array(count);
  const floor = y0 - 0.85 * fam[0].s;
  let best = -1, bestD = Infinity;
  const frontOf = (x: number, y: number) => (face ? frontAt(face, x, y) : 0);
  // (a block is kept when its middle lies in the piece's window. With wide, leaning joints that leaves a piece's ends
  // stepped: at one end the top block is the neighbour's. In a formation the neighbour fills the step; but a cap
  // stands on a rim beside other caps with only its top showing, and the step is a gap in the rim. So a cap also
  // keeps the blocks that reach into its window from either side, and its top runs its whole width.)
  const wider = cliff && window.role === 'cap' ? 0.5 * fam[1].s : 0;
  for (let k = 0; k < n2; k++) for (let j = 0; j < n1; j++) for (let i = 0; i < n0; i++) {
    const p = at(mid(0, i), mid(1, j), mid(2, k));
    let d: number;
    if (cliff) {
      const inside = Math.abs(p[0] - X0) <= hx + wider && p[1] >= floor && p[1] <= y1 && p[2] >= z0 && p[2] <= z1;
      // (the middle block is the one nearest the foot of the face's middle)
      d = inside ? 0.2 + 0.01 * hyp(p[0] - X0, p[1] - 0.3 * y1, p[2] + 0.3 * form.depth) / form.width : 2;
    } else {
      const x = p[0] / hx, z = p[2] / hz;
      // (a rounded box: the fourth-power "superquadric" of A. H. Barr, "Superquadrics and angle-preserving
      // transformations", IEEE Computer Graphics and Applications, 1981. Below its middle it is a straight-sided
      // prism that runs on under the ground, far enough that the lowest bed kept ends at or below `bury`)
      const y = p[1] >= cy ? (p[1] - cy) / hy : p[1] >= floor ? 0 : 2;
      d = x * x * x * x + y * y * y * y + z * z * z * z;
      if (r.kind === 'outcrop') {
        // An outcrop is a stack that narrows upward: round in plan, as wide as asked at the ground and narrower by
        // `taper` at its top, each block let in or left out a little by lot so the outline is not a cone's.
        // Below the ground it is as wide as at the ground, and runs down to `bury`.
        const up = p[1] <= 0 ? 0 : p[1] / y1, wide = 1 - (form.taper ?? 0.55) * up, lot = 0.8 + 0.45 * unit3(i + lo[0], j + lo[1], k + lo[2], (seed ^ 0x5bd1e995) | 0);
        d = p[1] < floor || p[1] > y1 || wide <= 0 ? 2 : ((x * x + z * z) / (wide * wide)) * lot;
      }
    }
    centreY[id(i, j, k)] = p[1];
    centreZ[id(i, j, k)] = p[2];
    behind[id(i, j, k)] = frontOf(p[0], p[1]) - p[2];
    if (d <= 1) keep[id(i, j, k)] = 1;
    if (d < bestD) { bestD = d; best = id(i, j, k); }
  }
  keep[best] = 1; // (a piece smaller than one block is that one block)

  // Joints do not all run through: where one is missing, the blocks either side are one piece of rock. A joint
  // is there with the chance `persist` (a bed's parting a little more often), so pieces come in many sizes and
  // shapes, not as courses of equal bricks (the persistence of joints: International Society for Rock Mechanics,
  // "Suggested methods for the quantitative description of discontinuities in rock masses", 1978).
  const heal = new Uint8Array(count), persist = fabric.persist ?? 1, group = new Int32Array(count).map((_, c) => c), members = new Uint8Array(count).fill(1);
  const rootOf = (c: number) => { while (group[c] !== c) { group[c] = group[group[c]]; c = group[c]; } return c; };
  const NEXT = [1, n0, n0 * n1], SIZE = [n0, n1, n2];
  if (persist < 1) for (let k = 0; k < n2; k++) for (let j = 0; j < n1; j++) for (let i = 0; i < n0; i++) {
    const c = id(i, j, k), at3 = [i, j, k];
    for (let f = 0; f < 3; f++) {
      if (at3[f] + 1 >= SIZE[f] || unit3(i + lo[0], j + lo[1], k + lo[2], (seed ^ Math.imul(f + 1, 0x7f4a7c15)) | 0) < (f ? persist : Math.min(1, persist + 0.25))) continue;
      // (a piece is at most four blocks: left unchecked, missing joints would link the whole mass into one)
      const a = rootOf(c), b = rootOf(c + NEXT[f]);
      if (a !== b && members[a] + members[b] > 4) continue;
      heal[c] |= 1 << f;
      if (a !== b) { group[b] = a; members[a] += members[b]; }
    }
  }

  // Loss: pieces above the ground fall away, one pass per block of depth. From a boulder, the outer ones; from a
  // cliff, those just behind its face, never the last layer at its back (its back is in the hill, and a hole right
  // through would show it). A piece of several blocks falls whole, as far as it lies within reach of the face.
  const NB = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const has = (i: number, j: number, k: number) => i >= 0 && j >= 0 && k >= 0 && i < n0 && j < n1 && k < n2 && keep[id(i, j, k)] === 1;
  const stepBack = fam[2].s;
  for (let pass = 0; pass < r.break.depth; pass++) {
    const within = (c: number) => keep[c] === 1 && c !== best && centreY[c] > 0 && (!cliff || (behind[c] < (pass + 1.1) * stepBack && centreZ[c] > z0 + 1.2 * stepBack));
    const falls = new Set<number>();
    for (let k = 0; k < n2; k++) for (let j = 0; j < n1; j++) for (let i = 0; i < n0; i++) {
      const c = id(i, j, k);
      if (!within(c)) continue;
      // (a boulder's block falls only with nothing on top of it: no slab is left hanging over a gap)
      const bare = cliff ? (pass === 0 ? behind[c] < 0.6 * stepBack : !NB.every(([a, b, d]) => has(i + a, j + b, k + d))) : !has(i + 1, j, k) && !NB.every(([a, b, d]) => has(i + a, j + b, k + d));
      if (!bare) continue;
      const g = rootOf(c), gi = g % n0, gj = Math.floor(g / n0) % n1, gk = Math.floor(g / (n0 * n1));
      if (unit3(gi + lo[0], gj + lo[1], gk + lo[2], (seed ^ Math.imul(pass + 1, 0x6b43a9b5)) | 0) < r.break.loss * 0.6) falls.add(g);
    }
    if (falls.size) for (let c = 0; c < count; c++) if (within(c) && falls.has(rootOf(c))) keep[c] = 0;
  }

  // An outcrop is rock in place: every block above the ground stands on one below it. (Where the outline or the
  // loss took a block from under another, the upper one goes too: nothing is left hanging over the ground.)
  if (r.kind === 'outcrop') for (let k = 0; k < n2; k++) for (let j = 0; j < n1; j++) for (let i = 1; i < n0; i++) {
    const c = id(i, j, k);
    if (keep[c] && centreY[c] > 0 && !keep[id(i - 1, j, k)] && c !== best) keep[c] = 0;
  }

  // A boulder's buried blocks stay only under rock that stands above the ground: where everything above has fallen,
  // the block below would show as a thin sheet lying on the ground.
  if (!cliff) for (let k = 0; k < n2; k++) for (let j = 0; j < n1; j++) {
    let stands = false;
    for (let i = n0 - 1; i >= 0; i--) { const c = id(i, j, k); if (!keep[c]) continue; if (centreY[c] > 0) stands = true; else if (!stands && c !== best) keep[c] = 0; }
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
  const min: V = [Infinity, Infinity, Infinity], max: V = [-Infinity, -Infinity, -Infinity];
  let kept = 0;
  const settle = () => {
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
  kept = queue.length;
  for (let a = 0; a < 3; a++) { min[a] = Infinity; max[a] = -Infinity; }
  for (let c = 0; c < count; c++) {
    keep[c] = seen[c];
    if (!keep[c]) continue;
    const i = c % n0, j = Math.floor(c / n0) % n1, k = Math.floor(c / (n0 * n1));
    for (let e = 0; e < 8; e++) {
      const p = at(planes[0][i + EDGE + (e & 1)], planes[1][j + EDGE + ((e >> 1) & 1)], planes[2][k + EDGE + ((e >> 2) & 1)]);
      for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], p[a]); max[a] = Math.max(max[a], p[a]); }
    }
  }
  };
  settle();
  // Broken faces: cuts through the outer part of the piece. A boulder's face every way round, so that nothing of the
  // box it was cut from is left and it is a many-sided lump (Terrain's small stones are cut from a ball by planes in
  // the same way); a cliff's face forward and up. The directions are spread evenly and then moved a little (the
  // spiral points of R. Swinbank and R. J. Purser, "Fibonacci grids: a novel approach to global modelling", Quarterly
  // Journal of the Royal Meteorological Society, 2006). Each cut is a little domed, as a worn broken face is.
  const chips: Mass['chips'] = [], n = Math.round(r.break.chips ?? 0), c: V = [(min[0] + max[0]) / 2, (Math.max(0, min[1]) + max[1]) / 2, (min[2] + max[2]) / 2];
  const half: V = [(max[0] - min[0]) / 2, (max[1] - Math.max(0, min[1])) / 2, (max[2] - min[2]) / 2], across = Math.max(half[0], half[1], half[2]);
  for (let i = 0; i < n; i++) {
    const s2 = (seed ^ Math.imul(i + 1, 0x632be5ab)) | 0;
    const u0 = 1 - (2 * (i + 0.5)) / n + (unit1(1, s2) - 0.5) * (1.6 / n), u = u0 > 0.98 ? 0.98 : u0 < -0.98 ? -0.98 : u0;
    const a = i * 2.399963229728653 + (unit1(2, s2) - 0.5) * 1.2, q = Math.sqrt(1 - u * u);
    // (below its middle a cut is nearly upright, a little undercut: the piece still reaches the ground all round)
    let dir: V = cliff ? [q * cos(a) * 0.6, Math.abs(u) * 0.8 + 0.1 * u, Math.abs(q * sin(a)) + 0.4] : [q * cos(a), u > 0 ? u : 0.2 * u, q * sin(a)];
    dir = norm(dir);
    // (how far the piece reaches that way, and the cut a share of that in from its skin: never past two thirds, so
    // a middle is always left)
    const rx = dir[0] * half[0], ry = dir[1] * half[1], rz = dir[2] * half[2], reach = Math.sqrt(rx * rx + ry * ry + rz * rz);
    const d = dir[0] * c[0] + dir[1] * c[1] + dir[2] * c[2] + reach * (1 - Math.min(0.65, (r.break.chipDepth ?? 0.3) * (0.2 + 0.8 * unit1(3, s2))));
    // (the point of the cut nearest the piece's middle, and how strongly the cut is domed about it)
    const back = d - (dir[0] * c[0] + dir[1] * c[1] + dir[2] * c[2]);
    chips.push({ n: dir, d, c: [c[0] + dir[0] * back, c[1] + dir[1] * back, c[2] + dir[2] * back], dome: cliff ? 0 : (0.07 * unit1(4, s2)) / across });
  }
  // A block whose middle a cut has taken away would be left as a sliver stuck to its neighbour: it goes whole, as
  // if it had fallen, and the mass is put in order again. (The cuts stay where the first reckoning put them.)
  if (!cliff && chips.length) {
    let gone = 0;
    for (let k = 0; k < n2; k++) for (let j = 0; j < n1; j++) for (let i = 0; i < n0; i++) {
      const b = id(i, j, k);
      if (!keep[b] || b === best) continue;
      const p = at(mid(0, i), mid(1, j), mid(2, k));
      if (chips.some((ch) => ch.n[0] * p[0] + ch.n[1] * p[1] + ch.n[2] * p[2] > ch.d)) { keep[b] = 0; gone++; }
    }
    if (gone) { const was = { min: [...min], max: [...max] }; settle(); for (let a = 0; a < 3; a++) { min[a] = was.min[a]; max[a] = was.max[a]; } }
  }
  const w = fabric.wander ?? 0, wander: [number, number, number] = [0.2 * w * Math.min(fam[0].s, fam[1].s), 0.2 * w * fam[1].s, 0.2 * w * fam[2].s];
  // (most beds are hard and a few soft, so the soft ones show as separate recesses, not as steps at every bed)
  const hard = new Float64Array(planes[0].length);
  // (multiplied out, not raised to a power: a power's last bit can differ from one JavaScript engine to the next)
  for (let i = 0; i < hard.length; i++) { const u = unit1(lo[0] - EDGE + i, (seed ^ 0x2545f491) | 0); hard[i] = 1 - u * u * u; }
  for (let a = 0; a < 3; a++) { const grow = wander[0] + (1 + SWING) * (wander[1] + wander[2]); min[a] -= grow; max[a] += grow; }
  const base = -(form.bury + Math.max(0.02, 0.03 * form.height));
  min[1] = Math.max(min[1], base);
  if (face) max[1] = Math.min(max[1], face.top + 0.05);
  return { fam, lo, dim, planes, keep, kept, thin, bounds: { min, max }, chips, heal, face, base, wander, shift: X0, hard, seed, ...(lift ? { lift } : {}) };
}

const LIST = 9; // a point's own block and up to four each side, in each family
const tightest = (m: Mass) => Math.min(0.45 * Math.min(m.fam[1].s, m.fam[2].s), 1.5 * m.fam[0].s);

// Broken faces. Rock does not weather to a smooth skin: its surface is the scars of the flakes and pieces that have
// come off it, each scar a shallow dish tilted its own way, meeting its neighbours at sharp edges. Here space holds
// scattered points, one to a cell of a cubic lattice (the feature points of S. Worley, "A cellular texture basis
// function", SIGGRAPH 1996); each carries a tilted, dished surface (a plane less a paraboloid about the point), and
// the relief at a place is the highest of those of the eight nearest cells. Where it is added to the rock's field the
// rock becomes what is common to all those dished cuts: facets with arêtes between, as on a broken face. The dish
// is deep enough that points further off never win, so the relief is all of one piece. The lattice is turned so
// that its rows lie along neither beds nor joints. Returned in cells: multiply by the cell's size for metres.
export function createScars(seed: number): (x: number, y: number, z: number, tilt: number) => number {
  // (readings come in runs close together, so the eight points round the last reading are kept: each one's place in
  // its cell and its tilt each way)
  const kept = new Float64Array(56);
  let i0 = 0x7fffffff, j0 = 0, k0 = 0;
  return (x, y, z, tilt) => {
    // (a fixed turn: the rows of an orthonormal matrix, written out)
    const px = 0.6 * x + 0.64 * y + 0.48 * z - 0.5, py = -0.8 * x + 0.48 * y + 0.36 * z - 0.5, pz = -0.6 * y + 0.8 * z - 0.5;
    const i1 = Math.floor(px), j1 = Math.floor(py), k1 = Math.floor(pz), dish = tilt;
    if (i1 !== i0 || j1 !== j0 || k1 !== k0) {
      i0 = i1; j0 = j1; k0 = k1;
      for (let c = 0; c < 8; c++) {
        const i = i0 + (c & 1), j = j0 + ((c >> 1) & 1), k = k0 + (c >> 2), h = hash3(i, j, k, seed), g = hash3(i, j, k, seed ^ 0x5f356495), o = c * 7;
        // (the point within 0.15 of its cell's middle; its tilt each way from ten bits of the second hash)
        kept[o] = i + ((h & 1023) / 1023 - 0.5) * 0.3; kept[o + 1] = j + (((h >>> 10) & 1023) / 1023 - 0.5) * 0.3; kept[o + 2] = k + (((h >>> 20) & 1023) / 1023 - 0.5) * 0.3;
        kept[o + 3] = (g & 1023) / 511.5 - 1; kept[o + 4] = ((g >>> 10) & 1023) / 511.5 - 1; kept[o + 5] = ((g >>> 20) & 1023) / 511.5 - 1;
        // (some scars are deeper set than others, so they come in different sizes)
        kept[o + 6] = 0.35 * (((h ^ g) >>> 22) / 1023);
      }
    }
    let best = -1e9;
    for (let o = 0; o < 56; o += 7) {
      const dx = px - kept[o], dy = py - kept[o + 1], dz = pz - kept[o + 2];
      const v = tilt * (kept[o + 3] * dx + kept[o + 4] * dy + kept[o + 5] * dz + kept[o + 6]) - dish * (dx * dx + dy * dy + dz * dz);
      if (v > best) best = v;
    }
    return best;
  };
}
// (a point's place is measured from its cell's low corner; the half taken from the reading's place allows for that)
const SCAR = [0.8, 0.26]; // the two sizes of scar, in times the rock's closest spacing
const scarSize = (m: Mass) => Math.min(m.fam[1].s, m.fam[2].s, 2 * m.fam[0].s);
/** The furthest the broken faces can move the surface outward, metres, at a roughness of 0 to 1. */
export const roughReach = (m: Mass, rough: number) => (rough > 0 ? 0.85 * tightest(m) : 0);

/** A field over space: negative inside the rock, positive outside, about the distance to the surface near it. */
export type Field = (x: number, y: number, z: number) => number;

export interface FieldOptions {
  /** Rounding radius of the outer edges and corners, metres. */
  round: number;
  /** Width of the cracks along joints at the surface, metres (0: none). */
  gap: number;
  /** How far the softest bed's surface stands back, metres. */
  recess: number;
  /** How broken the faces are, 0 (smooth) to 1: the tilt of the scars they are made of. */
  rough: number;
  /** How much wider than `gap` the steep joints are, where water has widened them into clefts, metres (the partings
   * between beds stay at `gap`). */
  cleft?: number;
  /** How far the surface of weathered blocks is worn back unevenly, metres at most (0, the usual, not at all). */
  corestone?: number;
  /** How far each block is made a rounded stone of its own, joined smoothly to its neighbours, 0 (plain blocks, the
   * usual) to 1. */
  stones?: number;
  /** A cliff's face only: the depth of the runnels water has cut down it, metres (0 or absent: none). They are
   * finer than the mesh can hold, so only the field the maps are baked from is given them. */
  runnels?: number;
}

const SWING = 2; // the joints' slow swing, in times their quick wander
/** The furthest from the surface a field can be asked to be true, metres. */
export const reachOf = (m: Mass) => tightest(m);
/** The most the outer edges can be rounded, and the most a soft bed can stand back, metres. */
export const maxRound = (m: Mass) => 0.45 * tightest(m);
export const maxRecess = (m: Mass) => 0.45 * tightest(m);

/** How far each family's planes have wandered at a point: beds undulate gently and joints waver, so no face is a
 * perfect plane. Written to `out`. It changes slowly (over a metre or more). */
export function wanderAt(m: Mass, x: number, y: number, z: number, out: Float64Array) {
  const w = m.wander;
  if (!(w[0] > 0)) { out[0] = out[1] = out[2] = 0; return; }
  // (a raised piece reads the wander where it lies in the formation, so its planes wander as the row below's do)
  if (m.lift) { x += m.lift[0]; y += m.lift[1]; z += m.lift[2]; }
  const k = 1 / (1.7 * Math.min(m.fam[1].s, m.fam[2].s)), s = m.seed;
  out[0] = w[0] * vnoise(x * k * 0.6, y * k * 0.6, z * k * 0.6, (s ^ 0x13198a2e) | 0);
  // (the joints also swing slowly, over several blocks, by more: a joint followed up a face curves and leans)
  out[1] = w[1] * (vnoise(x * k, y * k, z * k, (s ^ 0x03707344) | 0) + SWING * vnoise(x * k * 0.3, y * k * 0.3, z * k * 0.3, (s ^ 0x299f31d0) | 0));
  out[2] = w[2] * (vnoise(x * k, y * k, z * k, (s ^ 0x243f6a88) | 0) + SWING * vnoise(x * k * 0.3, y * k * 0.3, z * k * 0.3, (s ^ 0x082efa98) | 0));
}

/** A field that can be told to hold its slow parts (the wander of its planes) as they are at one point, for many
 * readings close round that point, and to let go again. */
export type HeldField = Field & { hold(x: number, y: number, z: number): void; release(): void };

/** The mass as a field, weathered as asked. `reach` is how far from the surface it must be true (for reading
 * occlusion); it is made true at least as far as its own rounding, recess and cracks need. */
export function createField(m: Mass, o: FieldOptions & { reach?: number }): HeldField {
  const [f0, f1, f2] = m.fam, [p0, p1, p2] = m.planes, [l0, l1, l2] = m.lo, [d0, d1, d2] = m.dim, keep = m.keep, hard = m.hard;
  const top = reachOf(m), r = Math.min(o.round, maxRound(m)), g = Math.min(o.gap, 0.25 * top), gs = Math.min(o.gap + (o.cleft ?? 0), 0.25 * top), deep = Math.min(0.5 * top, 4 * gs), recess = Math.min(o.recess, maxRecess(m));
  const tilt = 0.5 * o.rough, scarA = SCAR[0] * scarSize(m), scarB = SCAR[1] * scarSize(m);
  // (the field is true only so far from the surface, so the broken faces may move the surface out no further)
  const stones = Math.min(1, Math.max(0, o.stones ?? 0)), inset = 0.15 * reachOf(m), join = 0.35 * reachOf(m);
  const core = Math.min(o.corestone ?? 0, maxRound(m)), seedC = (m.seed ^ 0x3c6ef372) | 0, seedS = (m.seed ^ 0x510e527f) | 0, swellWave = 1 / (0.7 * Math.min(f1.s, f2.s));
  const M = Math.min(top, Math.max(1.15 * (recess + r), 1.2 * deep, 1.15 * core, o.reach ?? 0, 0.1 * top, 1.2 * tilt * (scarA + scarB))), out = -0.85 * M;
  const patchWave = 1 / (2.5 * scarA), seedA = (m.seed ^ 0x2b7e1516) | 0, scarsA = createScars((m.seed ^ 0x1b873593) | 0), scarsB = createScars((m.seed ^ 0x7ed55d16) | 0), seedK = (m.seed ^ 0x45d9f3b3) | 0, crackWave = 1 / (0.35 * Math.min(f1.s, f2.s));
  const chips = m.chips, fillet = Math.max(r, 0.004), drift = new Float64Array(3), base = m.base;
  let held = false;
  // For each family: the block slabs within reach of the point (its own first), each with its index and distance.
  const idx = [new Int32Array(LIST), new Int32Array(LIST), new Int32Array(LIST)], dist = [new Float64Array(LIST), new Float64Array(LIST), new Float64Array(LIST)];
  const cnt = [0, 0, 0], low = [0, 0, 0], under = [0, 0, 0], over = [0, 0, 0];
  const heal = m.heal, face = m.face;
  const smooth = (t: number) => t * t * (3 - 2 * t), runnels = o.runnels ?? 0;
  const seedP = (m.seed ^ 0x452821e6) | 0, seedT = (m.seed ^ 0x38d01377) | 0;
  // (how far back a bed's front stands, 0 to 1: nothing for most beds, far for the few soft ones;
  // and a recess does not run the whole length of the face: it comes and goes along it)
  const soft = (i: number, x: number) => { const run = 0.5 + 1.3 * vnoise(x / 3.5, i * 1.7, 2.2, seedP); return (1 - hard[i]) * (1 - hard[i]) * (run < 0 ? 0 : run > 1 ? 1 : run); };
  const endA = 0.6 + 0.8 * unit1(1, seedT), endB = 0.6 + 0.8 * unit1(2, seedT);
  const blend = Math.max(0.06, 0.07 * f1.s), lip = Math.max(0.04, 0.06 * f0.s), brow = face ? Math.max(fillet, (face.sink > 0 ? 0.3 : 0.1) * Math.min(f1.s, 0.3 * face.top)) : 0;
  // (a pillar's stand changes slowly up its height; its top is a share of the most a top may drop)
  const standOf = (k: number, y: number) => face!.step * 1.4 * vnoise(k * 5.37 + 0.31, y / 5, 7.7, seedP);
  const dropOf = (k: number) => face!.drop * unit1(k, seedT);
  const near = (f: number, fam: Family, p: Float64Array, lo: number, n: number, t: number): boolean => {
    let k = Math.floor(t / fam.s) - lo + EDGE;
    if (k < 1 || k > n + 2 * EDGE - 2) return false;
    if (t < p[k]) k--; else if (t >= p[k + 1]) k++;
    const below = t - p[k], above = p[k + 1] - t, I = idx[f], D = dist[f];
    I[0] = k - EDGE; D[0] = 0; under[f] = below; over[f] = above;
    let c = 1;
    for (let j = k - 1, d = below, e = 0; d < M && j >= 0 && e < 4; j--, e++) { I[c] = j - EDGE; D[c++] = d; d += p[j + 1] - p[j]; }
    low[f] = c - 1;
    for (let j = k + 1, d = above, e = 0; d < M && j < p.length - 1 && e < 4; j++, e++) { I[c] = j - EDGE; D[c++] = d; d += p[j + 1] - p[j]; }
    cnt[f] = c;
    return true;
  };
  const field = ((x: number, y: number, z: number) => {
    if (!held) wanderAt(m, x, y, z, drift);
    const t0 = f0.n[0] * x + f0.n[1] * y + f0.n[2] * z + drift[0] + f0.off, t1 = f1.n[0] * x + f1.n[1] * y + f1.n[2] * z + drift[1] + f1.off, t2 = f2.n[0] * x + f2.n[1] * y + f2.n[2] * z + drift[2] + f2.off;
    if (!near(0, f0, p0, l0, d0, t0) || !near(1, f1, p1, l1, d1, t1) || !near(2, f2, p2, l2, d2, t2)) return M;
    const I0 = idx[0], I1 = idx[1], I2 = idx[2], D0 = dist[0], D1 = dist[1], D2 = dist[2];
    const oi = I0[0], oj = I1[0], ok = I2[0];
    const own = oi >= 0 && oj >= 0 && ok >= 0 && oi < d0 && oj < d1 && ok < d2 ? keep[oi + d0 * (oj + d1 * ok)] : 0;
    // The nearest block of the other sort (air from inside the rock, rock from outside); and from inside, the nearest
    // air straight across each family's planes (for rounding) and the nearest joint with rock beyond it (for cracks).
    let other = M * M, e0 = M, e1 = M, e2 = M, joint = M, parting = M;
    for (let a = 0; a < cnt[0]; a++) {
      const i = I0[a], qa = D0[a], inI = i >= 0 && i < d0;
      for (let b = 0; b < cnt[1]; b++) {
        const j = I1[b], qb = D1[b], inJ = inI && j >= 0 && j < d1;
        for (let c = 0; c < cnt[2]; c++) {
          const k = I2[c], qc = D2[c];
          const rock = inJ && k >= 0 && k < d2 ? keep[i + d0 * (j + d1 * k)] : 0;
          if (rock !== own) {
            const d = qa * qa + qb * qb + qc * qc;
            if (d < other) other = d;
            if (own) { if (!b && !c) { if (qa < e0) e0 = qa; } else if (!a && !c) { if (qb < e1) e1 = qb; } else if (!a && !b && qc < e2) e2 = qc; }
          } else if (own && a + b + c > 0) {
            // (rock next door: a crack lies between, unless the joint is missing there)
            const cell = i + d0 * (j + d1 * k), mine = oi + d0 * (oj + d1 * ok);
            if (!b && !c) { if ((a === 1 && low[0] > 0 ? !(heal[cell] & 1) : a === low[0] + 1 && !(heal[mine] & 1)) && qa < parting) parting = qa; }
            else if (!a && !c) { if ((b === 1 && low[1] > 0 ? !(heal[cell] & 2) : b === low[1] + 1 && !(heal[mine] & 2)) && qb < joint) joint = qb; }
            else if (!a && !b) { if ((c === 1 && low[2] > 0 ? !(heal[cell] & 4) : c === low[2] + 1 && !(heal[mine] & 4)) && qc < joint) joint = qc; }
          }
        }
      }
    }
    let v: number;
    if (own) {
      v = -Math.sqrt(other);
      if (r > 0 && (e0 < r || e1 < r || e2 < r)) {
        // (a rounded outer edge or corner: the rounded box's own formula, on the distances to the air each way)
        const a = e0 < r ? r - e0 : 0, b = e1 < r ? r - e1 : 0, c = e2 < r ? r - e2 : 0, rounded = Math.sqrt(a * a + b * b + c * c) - r;
        if (rounded > v) v = rounded;
      }
    } else v = Math.sqrt(other);
    if (stones > 0) {
      // Corestones (spheroidal weathering: water working in along the joints rounds each block from its corners and
      // edges inward until it is a rounded stone standing among its neighbours. M. Beardall, M. Farley,
      // D. Ouderkirk and others, "Goblins by spheroidal weathering", Eurographics Workshop on Natural Phenomena,
      // 2007). Each block kept becomes one rounded stone: an ellipsoid about the block's middle, a little larger
      // than the block (each by its own lot), so that it stands out of the block's faces at their middles and
      // falls well short of its edges and corners. Neighbouring stones run into each other; where their surfaces
      // meet they are joined by a rounded hollow, not a crease (the smooth joining of implicit blocks: A. Paris,
      // A. Peytavie, E. Guérin, J.-M. Dischler and E. Galin, "Modeling rocky scenery using implicit blocks", The
      // Visual Computer, 2020). The gaps the stones leave deep inside, where four or eight blocks meet, are filled
      // by the blocks themselves, rounded and drawn in a little from their faces, so the rock is solid within and
      // no hole runs in between two stones. (Drawn in further, they left pits and a tunnel at the piece's foot.)
      // The field is the same reckoned from inside the rock or from outside it: every stone that can reach the
      // point is one of the 27 blocks round it. `stones` blends from the plain blocks (0) to the stones (1).
      const ci = I0[0], cj = I1[0], ck = I2[0];
      let round = v + inset;
      for (let a = -1; a <= 1; a++) { const i = ci + a; if (i < 0 || i >= d0) continue; const c0 = 0.5 * (p0[i + EDGE] + p0[i + EDGE + 1]), h0 = 0.5 * (p0[i + EDGE + 1] - p0[i + EDGE]);
        for (let b = -1; b <= 1; b++) { const j = cj + b; if (j < 0 || j >= d1) continue; const c1 = 0.5 * (p1[j + EDGE] + p1[j + EDGE + 1]), h1 = 0.5 * (p1[j + EDGE + 1] - p1[j + EDGE]);
          for (let c = -1; c <= 1; c++) { const k = ck + c; if (k < 0 || k >= d2 || !keep[i + d0 * (j + d1 * k)]) continue;
            const c2 = 0.5 * (p2[k + EDGE] + p2[k + EDGE + 1]), h2 = 0.5 * (p2[k + EDGE + 1] - p2[k + EDGE]);
            const size = 1.12 + 0.22 * unit3(i + l0, j + l1, k + l2, seedC), u0 = (t0 - c0) / (size * h0), u1 = (t1 - c1) / (size * h1), u2 = (t2 - c2) / (size * h2);
            const least = h0 < h1 ? (h0 < h2 ? h0 : h2) : h1 < h2 ? h1 : h2, d = (Math.sqrt(u0 * u0 + u1 * u1 + u2 * u2) - 1) * size * least;
            // (joined to what is there already by a rounded hollow as wide as `join`)
            const gapTo = d > round ? d - round : round - d;
            round = (d < round ? d : round) - (gapTo < join ? ((join - gapTo) * (join - gapTo)) / (4 * join) : 0);
          } } }
      v += stones * (round - v);
    }
    if (core > 0) {
      // No face of a weathered block is flat: the surface is worn back unevenly, slowly, over rather less than a
      // block's width, by up to half of `core`, least where it now stands highest. It is one smooth field over all
      // the rock, tied to no block's edges.
      // It only ever wears rock away. Outside a block this field measures how far the block's own flat faces are,
      // not its rounded surface; a term that moved the surface outward therefore left a thin shell of rock standing
      // at those faces round every rounded edge (a plate on top of the piece, flakes at its corners).
      // (Also tried and dropped: shaping each block by itself. Whatever is reckoned block by block changes abruptly
      // from one block to the next, and the mesh tears there.)
      v += 0.5 * core * (0.5 + vnoise(x * swellWave, y * swellWave * 1.3, z * swellWave, seedS));
    }
    if (recess > 0) v += recess * (1 - hard[oi + EDGE]);
    // (a crack: a notch along the joint, at most as wide as `gap` at the surface and closing by `deep`)
    // (The partings between beds and the steep joints are told apart: only the steep joints are widened where water
    // has dissolved the rock. Widening the bed partings as well ruled the face into a grid, which the owner judged
    // unnatural on 2026-11-27.)
    if (gs > 0 && own && v > -deep && (joint < gs || parting < g)) {
      // (a crack is not a ruled line: it opens and pinches shut along its length, and is hair-thin for much of it)
      const open = vnoise(x * crackWave, y * crackWave, z * crackWave, seedK) * 1.3 + 0.25, share = open < 0 ? 0 : open > 1 ? 1 : open, taper = (1 + v / deep) * 0.5;
      const steep = joint < gs ? gs * share * taper - joint : -Infinity, level = parting < g ? g * share * taper - parting : -Infinity, notch = steep > level ? steep : level;
      if (notch > v) v = notch;
    }
    if (face) {
      // The pillar the point is in: how far across it (0 and 1 at its two joints), and how near its nearer joint.
      // What differs from pillar to pillar is eased from one to the next close to the joint, so the face is one
      // surface with a steep step there, not a jump.
      const below = under[1], above = over[1], wide = below + above, u = below / wide, q = 4 * u * (1 - u);
      const nearer = below < above ? below : above, next = l1 + I1[0] + (below < above ? -1 : 1), mine = l1 + I1[0];
      const ease = nearer < blend ? 0.5 * (1 - smooth(nearer / blend)) : 0;
      let stand = standOf(mine, y), drop = dropOf(mine);
      if (ease > 0) { stand += (standOf(next, y) - stand) * ease; drop += (dropOf(next) - drop) * ease; }
      // (the bed the point is in, likewise: a softer bed's front stands back, with a rounded lip above and below)
      const b0 = under[0], a0 = over[0], nearBed = b0 < a0 ? b0 : a0, bed = I0[0] + EDGE;
      let back = soft(bed, x);
      if (nearBed < lip) back += (soft(b0 < a0 ? bed - 1 : bed + 1, x) - back) * 0.5 * (1 - smooth(nearBed / lip));
      // (toward each end the face turns back into the hill, one end further than the other: a piece seen by itself,
      // or the last of a row, ends in a rounded nose, not a sawn end)
      const fromMid = x - face.mid, past = (fromMid < 0 ? -fromMid : fromMid) - (face.half - face.turn), e = past > 0 ? past / face.turn : 0;
      let front = frontAt(face, x, y) + stand + face.bulge * wide * (q - 0.5) - face.ledge * back;
      if (runnels > 0) {
        // Runnels (the rillenkarren of bare limestone: A. Bögli, "Karst hydrology and physical speleology", 1980,
        // describes them): flutes a hand or two wide running straight down the face, rounded in the trough and
        // sharp at the crest between, wavering, deepest below the top and fading out down the face.
        // They are not a comb: their widths differ by two or three times, they come in patches with plain rock
        // between, and each patch has its own depth.
        const across = x / 0.34 + 2.4 * vnoise(x * 0.22, y * 0.05, 1.7, seedP) + 0.5 * vnoise(x * 0.9, y * 0.12, 6.3, seedP), f = 2 * (across - Math.floor(across)) - 1;
        const down = (face.top - y) / (0.6 * face.top), fade = down < 0 ? 0 : down > 1 ? 0.25 : 1 - 0.75 * down * down;
        const patch = (vnoise(x * 0.3, y * 0.12, 4.4, seedP) + 0.1) * 2.4, here = patch < 0 ? 0 : patch > 1 ? 1 : patch;
        front -= runnels * fade * here * (0.55 + 0.45 * vnoise(x * 0.35, y * 0.2, 9.1, seedP)) * (1 - f * f);
      }
      if (face.round > 0) { const u2 = (fromMid * fromMid) / (face.half * face.half); front -= face.round * (u2 < 1 ? 1 - Math.sqrt(1 - u2) : 1 + 4 * (u2 - 1)); }
      else front -= face.fall * e * e * (fromMid < 0 ? endA : endB);
      // (the pillar's top, lower toward its joints, meets its front in a rounded brow)
      // (a cap's top falls away behind its brow, so its back goes under the ground it is stood in)
      const behind = face.sink > 0 ? (front - z) / face.deep : 0, sunk = behind > 0 ? face.sink * (behind < 1.3 ? behind * behind : 1.69) : 0;
      const ahead = z - front, over1 = y - (face.top - drop - sunk - 0.6 * face.bulge * wide * (1 - q) - face.drop * 0.5 * (1 + vnoise(x / 2.3, z / 1.9, 3.3, seedT))), apart = ahead > over1 ? ahead - over1 : over1 - ahead;
      const cut = (ahead > over1 ? ahead : over1) + (apart < brow ? ((brow - apart) * (brow - apart)) / (4 * brow) : 0), gapTo = cut > v ? cut - v : v - cut;
      v = (cut > v ? cut : v) + (gapTo < fillet ? ((fillet - gapTo) * (fillet - gapTo)) / (4 * fillet) : 0);
    }
    for (let i = 0; i < chips.length; i++) {
      const c = chips[i], flat = c.n[0] * x + c.n[1] * y + c.n[2] * z - c.d, ox = x - c.c[0], oy = y - c.c[1], oz = z - c.c[2];
      const cut = flat + c.dome * (ox * ox + oy * oy + oz * oz - flat * flat), gapTo = cut > v ? cut - v : v - cut;
      v = (cut > v ? cut : v) + (gapTo < fillet ? ((fillet - gapTo) * (fillet - gapTo)) / (4 * fillet) : 0);
    }
    if (tilt > 0) {
      // (the small scars come in patches: some of a face is freshly flaked and some worn smooth)
      const patch = 0.45 + 1.1 * vnoise(x * patchWave, y * patchWave, z * patchWave, seedA), fresh = patch < 0 ? 0 : patch > 1 ? 1 : patch;
      const s = scarA * (scarsA(x / scarA, y / scarA, z / scarA, tilt) + 0.02 * tilt) + fresh * scarB * (scarsB(x / scarB, y / scarB, z / scarB, tilt) + 0.02 * tilt);
      v += s > out ? s : out;
    }
    // (the underside is cut flat a little below the bury depth: nothing is spent on rock nobody will see)
    return base - y > v ? base - y : v;
  }) as HeldField;
  field.hold = (x, y, z) => { wanderAt(m, x, y, z, drift); held = true; };
  field.release = () => { held = false; };
  return field;
}

/** Where the surface is pitted: 0 on plain rock, up to 1 in the middle of a pit. Pits are a few centimetres across
 * and come in patches. The grain and the colour both read it, so a pit is dark where it is deep. */
export function createPits(seed: number): Field {
  const seedE = (seed ^ 0x3c6ef372) | 0, seedF = (seed ^ 0x1f83d9ab) | 0;
  return (x, y, z) => {
    const patch = 0.5 + 0.9 * vnoise(x * 0.9, y * 0.9, z * 0.9, seedF), a = vnoise(x * 21, y * 21, z * 21, seedE) - 0.3 - 0.35 * (patch < 0 ? 1 : patch > 1 ? 0 : 1 - patch);
    return a <= 0 ? 0 : a >= 0.3 ? 1 : (a / 0.3) * (a / 0.3) * (3 - (2 * a) / 0.3);
  };
}

/** The rock's fine grain alone, as a height in metres: read for the normal picture only. `laminae` adds the fine
 * layering of a bedded rock, thin plates a centimetre or two thick lying along the beds; `pits` small hollows. */
export function createGrain(m: { seed: number; bedN: V }, height: number, laminae = 0, pits = 0): Field {
  const pitted = createPits(m.seed);
  const seedB = (m.seed ^ 0x38b34ae5) | 0, seedC = (m.seed ^ 0x5bd1e995) | 0, seedD = (m.seed ^ 0x6a09e667) | 0, n = m.bedN;
  return (x, y, z) => {
    let v = height * (vnoise(x * 17, y * 17, z * 17, seedB) + 0.4 * vnoise(x * 53, y * 53, z * 53, seedC));
    if (laminae > 0) {
      // (each lamina a slightly different height: stepped, not waved, with its edge wandering a little)
      const t = (n[0] * x + n[1] * y + n[2] * z) * 70 + 1.5 * vnoise(x * 2.3, y * 2.3, z * 2.3, seedD);
      v += laminae * (unit1(Math.floor(t), seedD) - 0.5);
    }
    if (pits > 0) v -= pits * 0.007 * pitted(x, y, z);
    return v;
  };
}

/** Which block a point lies in: its three indices written to `out`. */
const spot = new Float64Array(3);
export function blockAt(m: Mass, x: number, y: number, z: number, out: Int32Array) {
  wanderAt(m, x, y, z, spot);
  for (let f = 0; f < 3; f++) out[f] = indexOf(m.fam[f], m.fam[f].n[0] * x + m.fam[f].n[1] * y + m.fam[f].n[2] * z + spot[f] + m.fam[f].off);
}
