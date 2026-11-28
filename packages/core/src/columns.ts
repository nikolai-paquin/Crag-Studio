// Columnar rock: basalt that cooled slowly cracked into long many-sided columns, most of them six-sided, standing
// square to the surface it cooled from. It cannot be built of three families of flat planes as the other rocks are,
// so it has a body of its own here: a field over space, negative inside the rock, as mass.ts gives.
//
// The columns are the cells of points scattered one to a place of a honeycomb lattice and moved off their places a
// little: a point belongs to the column whose point is nearest (the cells of S. Worley, "A cellular texture basis
// function", SIGGRAPH 1996; honeycombs of this kind, more or less regular with how evenly the rock cooled, are what
// L. Goehring, L. Mahadevan and S. W. Morris describe and explain in "Nonequilibrium scale selection mechanism for
// columnar jointing", Proceedings of the National Academy of Sciences, 2009). The distance from a place to the wall
// between two columns is its distance to the plane halfway between their two points.
//
// Each column stands or does not, and ends at a height of its own. A cliff is a colonnade: most columns run its whole
// height and end within a little of each other, some along the front are broken off low and stand as stubs at its
// foot, one in six has lost its top, and here and there one is gone from the face. (So the owner's reference
// photographs show it, 2026-11-27; a first version stepped every column, and came out a pyramid.)
// Columns break across at cross joints, which show as cracks round each column at its own heights.
import { type V, RAD, cos, hyp, norm, rotate, sin } from './kit';
import { type HeldField, createScars, frontOutline } from './mass';
import { unit3, vnoise } from './noise';
import type { Recipe } from './recipe';

export interface Columns {
  seed: number;
  /** Where the piece's middle lies along its formation (see mass.ts), metres. */
  shift: number;
  bounds: { min: V; max: V };
  /** How many columns stand. */
  kept: number;
  /** The columns' axis (unit), and the directions their sides face in a perfect honeycomb. */
  axis: V; sides: V[];
  /** The furthest from the surface the field is true, metres. */
  reach: number;
  /** The rock as a field. `fine` adds what only the maps can hold: the cracks between columns and across them. */
  field(o: { fine: boolean; rough: number; gap: number }): HeldField;
  /** Which column a place is in, and which length of it between cross joints: three whole numbers written to `out`. */
  block(x: number, y: number, z: number, out: Int32Array): void;
}

const RISE = 0.8660254037844386; // a honeycomb's rows are this far apart, in column widths (half the square root of three)

export function createColumns(r: Recipe, seed: number, window: { at: number; turned: boolean; role?: 'wall' | 'cap' | 'nose' | 'corner' } = { at: 0, turned: true }): Columns {
  // (the pieces of a kit, as mass.ts shapes them: a corner's front goes round a half-ellipse and its body is deeper; a
  // cap's columns end lower the further back they stand, so its back goes under the ground it is stood in)
  const rounded = r.kind === 'cliff' && window.role === 'corner' ? Math.min(r.form.width / 2, 1.5 * r.form.depth) : 0, sunk = r.kind === 'cliff' && window.role === 'cap' ? 0.3 * r.form.height : 0;
  const back = r.kind === 'cliff' ? Math.max(r.form.depth, rounded ? rounded + 1.5 : 0) : 0;
  const { form, fabric } = r, cliff = r.kind === 'cliff', X0 = cliff ? window.at : 0, S = fabric.columns ?? 0.5, vary = fabric.columnVary ?? 0.5, cross = fabric.beds;
  // The columns' axis: upright, tilted by the dip about the strike, as the beds of other rocks are. Two directions
  // square to it and to each other complete the columns' own frame.
  const strike: V = [cos(fabric.strike * RAD), 0, sin(fabric.strike * RAD)], axis = norm(rotate([0, 1, 0], strike, fabric.dip * RAD));
  const e1 = norm(rotate(strike, [0, 1, 0], 0.31)), raw: V = [e1[0] - axis[0] * (e1[0] * axis[0] + e1[1] * axis[1] + e1[2] * axis[2]), e1[1] - axis[1] * (e1[0] * axis[0] + e1[1] * axis[1] + e1[2] * axis[2]), e1[2] - axis[2] * (e1[0] * axis[0] + e1[1] * axis[1] + e1[2] * axis[2])];
  const a1 = norm(raw), a2: V = [axis[1] * a1[2] - axis[2] * a1[1], axis[2] * a1[0] - axis[0] * a1[2], axis[0] * a1[1] - axis[1] * a1[0]];
  const s1 = (seed ^ 0x51ed270b) | 0, s2 = (seed ^ 0x2f8a6d15) | 0, s3 = (seed ^ 0x7c3b9e61) | 0, s4 = (seed ^ 0x4cf5ad43) | 0, s5 = (seed ^ 0x13198a2e) | 0;
  const hx = form.width / 2, hz = form.depth / 2, top = form.height, base = -(form.bury + Math.max(0.02, 0.03 * form.height));
  const relief = form.relief ?? 0.5, sway = 0.12 * (fabric.wander ?? 0) * S;
  // A column's point, in the columns' frame (u along a1, v along a2), from its place (i, j) in the honeycomb.
  const siteU = (i: number, j: number) => (i + 0.5 * j + (unit3(i, j, 1, s1) - 0.5) * 0.7 * vary) * S;
  const siteV = (i: number, j: number) => (j * RISE + (unit3(i, j, 2, s1) - 0.5) * 0.7 * vary) * S;
  // Where a column's point is in the world at ground level, and so whether the column stands and how high. A
  // cliff's columns stand behind its front line (the same wandering line a cliff of blocks is carved to) and, for a
  // piece that stands by itself, within its width, the front turning back at the ends.
  // A boulder is a knob of columns, tallest in the middle. One column in a dozen near the face is gone altogether.
  const memo = new Map<number, number>();
  const topOf = (i: number, j: number): number => {
    const key = (i + 32768) * 65536 + (j + 32768), known = memo.get(key);
    if (known !== undefined) return known;
    const u = siteU(i, j), v = siteV(i, j), x = a1[0] * u + a2[0] * v, z = a1[2] * u + a2[2] * v;
    let t = -Infinity;
    if (cliff) {
      const fromMid = x - X0, past = Math.abs(fromMid) - (hx - Math.min(0.22 * form.width, form.depth)), e = past > 0 ? past / Math.min(0.22 * form.width, form.depth) : 0;
      const u2 = (fromMid * fromMid) / (hx * hx), turnBack = rounded ? rounded * (u2 < 1 ? 1 - Math.sqrt(1 - u2) : 1 + 4 * (u2 - 1)) : window.turned ? 0.8 * form.depth * e * e : 0;
      const front = frontOutline(s4, relief * 0.55 * 2, x) - turnBack, behind = (front - z) / S;
      if (Math.abs(fromMid) <= hx + 0.5 * S && z >= -back && behind > 0 && !(behind < 3 && unit3(i, j, 3, s2) < 0.08)) {
        // (most columns run the face's whole height and end within a little of each other, as a colonnade's do;
        // of those along the front, two in five are broken off low, as stubs at its foot; and one in six anywhere
        // has lost its top)
        const lot = unit3(i, j, 4, s2), stub = behind < 1.7 && lot < 0.4, topless = !stub && lot > 0.82;
        const share = stub ? 0.1 + 0.45 * unit3(i, j, 8, s2) : topless ? 0.72 + 0.22 * unit3(i, j, 8, s2) : 1 - 0.1 * relief * unit3(i, j, 5, s2);
        const deepIn = (behind * S) / form.depth;
        t = top * share - 0.12 * relief * top * (0.5 + 0.5 * vnoise(x / 2.6, z / 2.2, 0.7, s3)) - (stub ? 0 : sunk * (deepIn < 1.3 ? deepIn * deepIn : 1.69));
      }
    } else {
      const q = (x / hx) * (x / hx) + (z / hz) * (z / hz);
      if (q < 1 && unit3(i, j, 3, s2) >= 0.06 * q) t = top * (0.35 + 0.65 * Math.sqrt(1 - q)) * (1 - 0.3 * unit3(i, j, 5, s2));
    }
    memo.set(key, t);
    return t;
  };
  // The box that holds every standing column, found by trying every place of the honeycomb that could matter.
  const min: V = [Infinity, base, Infinity], max: V = [-Infinity, -Infinity, -Infinity], lean = Math.abs(axis[0]) + Math.abs(axis[2]);
  let kept = 0;
  const span = Math.ceil((Math.max(form.width, form.depth, 2 * back) * 1.2 + 2 * form.height * lean) / (S * RISE)) + 4;
  const cu = (a1[0] * X0), cv = (a2[0] * X0), j0 = Math.round(cv / (S * RISE)), i0 = Math.round(cu / S - 0.5 * j0);
  for (let j = j0 - span; j <= j0 + span; j++) for (let i = i0 - span - Math.ceil((j - j0) / 2); i <= i0 + span - Math.floor((j - j0) / 2); i++) {
    const t = topOf(i, j);
    if (!(t > base)) continue;
    kept++;
    const u = siteU(i, j), v = siteV(i, j);
    // (a column's two ends, along its axis from the ground: its height is measured along the axis)
    for (const w of [base, t]) for (let a = 0; a < 3; a++) {
      const p = a1[a] * u + a2[a] * v + axis[a] * w;
      if (a !== 1) { min[a] = Math.min(min[a], p - 0.8 * S - sway); max[a] = Math.max(max[a], p + 0.8 * S + sway); } else max[1] = Math.max(max[1], p + 0.5 * S * lean);
    }
  }
  if (!kept) throw new Error('No column stands at this setting: make the columns narrower or the piece larger.');
  const reach = 0.45 * S * (1 - 0.3 * vary);

  // The columns round a place: its own (the nearest point) and, for each of the others near enough to matter, how
  // far the wall between them is. Kept from one reading to the next while the place stays in the same lattice cell.
  const near = new Int32Array(18), wall = new Float64Array(9), tops = new Float64Array(9), su = new Float64Array(9), sv = new Float64Array(9), st = new Float64Array(9);
  let count = 9, ownI = 0, ownJ = 0, ownTop = 0, cellI = 0x7fffffff, cellJ = 0;
  const find = (u: number, v: number) => {
    // (the place of the honeycomb nearest, and the eight round it: a point is never moved far enough off its place
    // for the nearest point, or any neighbour whose wall is near, to lie outside those nine. Their points and tops
    // are worked out once and kept while readings stay by the same place.)
    const jf = Math.round(v / (S * RISE)), jf2 = Math.round(u / S - 0.5 * jf);
    if (jf2 !== cellI || jf !== cellJ) {
      cellI = jf2; cellJ = jf;
      for (let dj = -1, k = 0; dj <= 1; dj++) for (let di = -1; di <= 1; di++, k++) { const i = jf2 + di, j = jf + dj; near[k * 2] = i; near[k * 2 + 1] = j; su[k] = siteU(i, j); sv[k] = siteV(i, j); st[k] = topOf(i, j); }
    }
    let best = Infinity, own = 0;
    for (let k = 0; k < 9; k++) { const du = u - su[k], dv = v - sv[k], d = du * du + dv * dv; wall[k] = d; if (d < best) { best = d; own = k; } }
    ownI = near[own * 2]; ownJ = near[own * 2 + 1]; ownTop = st[own];
    for (let k = 0; k < 9; k++) {
      if (k === own) { wall[k] = -1; continue; }
      // (the place's distance to the plane halfway between the two points)
      wall[k] = (wall[k] - best) / (2 * hyp(su[k] - su[own], sv[k] - sv[own]));
      tops[k] = st[k];
    }
  };
  const drift = new Float64Array(2);
  const swayAt = (y: number) => { drift[0] = sway * vnoise(y / (3.5 * S), 0.3, 0.7, s5); drift[1] = sway * vnoise(0.9, y / (3.5 * S), 0.2, s5); };

  const field = (o: { fine: boolean; rough: number; gap: number }): HeldField => {
    const tilt = 0.3 * o.rough, scarA = 0.9 * S, scarB = 0.3 * S, scarsA = createScars((seed ^ 0x1b873593) | 0), scarsB = createScars((seed ^ 0x7ed55d16) | 0);
    const M = Math.min(reach, Math.max(0.12 * S, 1.2 * tilt * (scarA + scarB), 3 * o.gap)), out = -0.85 * M, g = o.fine ? Math.min(o.gap, 0.2 * M) : 0, deep = 4 * g;
    let held = false;
    const f = ((x: number, y: number, z: number) => {
      if (!held) swayAt(y);
      const u = a1[0] * x + a1[1] * y + a1[2] * z + drift[0], vv = a2[0] * x + a2[1] * y + a2[2] * z + drift[1], w = axis[0] * x + axis[1] * y + axis[2] * z;
      find(u, vv);
      const inside = w < ownTop;
      // (inside: the nearest air is over its own top, or across a wall to a column that is not there at this height.
      // Outside: the nearest rock is its own top below, or a taller neighbour's wall.)
      let d = inside ? ownTop - w : ownTop > base ? w - ownTop : M, joint = M;
      for (let k = 0; k < count; k++) {
        const e = wall[k];
        if (e < 0) continue;
        const there = tops[k] > w;
        if (there !== inside) { if (e < d) d = e; } else if (inside && e < joint) joint = e;
      }
      if (d > M) d = M;
      let v = inside ? -d : d;
      if (g > 0 && inside) {
        // (the cracks: between this column and the next, and across it at its cross joints, each column's at its
        // own heights; a crack is a notch widest at the surface, as in mass.ts)
        const across = (w / cross + unit3(ownI, ownJ, 6, s2)), part = Math.abs(across - Math.round(across)) * cross;
        if (part < joint) joint = part;
        if (joint < g && v > -deep) { const notch = g * (1 + v / deep) * 0.5 - joint; if (notch > v) v = notch; }
      }
      if (tilt > 0) { const s = scarA * (scarsA(x / scarA, y / scarA, z / scarA, tilt) + 0.02 * tilt) + (o.fine ? scarB * (scarsB(x / scarB, y / scarB, z / scarB, tilt) + 0.02 * tilt) : 0); v += s > out ? s : out; }
      return base - y > v ? base - y : v;
    }) as HeldField;
    f.hold = (_x: number, y: number) => { swayAt(y); held = true; };
    f.release = () => { held = false; };
    return f;
  };
  const spot = new Float64Array(2);
  return {
    seed, shift: X0, bounds: { min, max }, kept, axis, reach, field,
    sides: [0, 1, 2].map((k): V => { const a = (k * Math.PI) / 3, c = cos(a), s = sin(a); return [a1[0] * c + a2[0] * s, a1[1] * c + a2[1] * s, a1[2] * c + a2[2] * s]; }),
    block(x, y, z, o) {
      spot[0] = drift[0]; spot[1] = drift[1];
      swayAt(y);
      find(a1[0] * x + a1[1] * y + a1[2] * z + drift[0], a2[0] * x + a2[1] * y + a2[2] * z + drift[1]);
      drift[0] = spot[0]; drift[1] = spot[1];
      o[0] = Math.floor((axis[0] * x + axis[1] * y + axis[2] * z) / cross + unit3(ownI, ownJ, 6, s2)); o[1] = ownI; o[2] = ownJ;
    },
  };
}
