// Landforms: rock in a shape of its own. The other bodies start from blocks and ask which are left (mass.ts), or are
// one particular thing (a colonnade, a passage, a stalagmite). Here the shape comes first: a sea stack, a spire, a
// fin, an arch, a face with a notch at its foot or an overhang at its top, a heap of stones, a length of basalt
// column. Each is a field over space, negative inside the rock, and the rock's fabric is then cut into it, whatever
// the shape is:
//   beds     each bed is harder or softer than the next, and the softer stand back, so the shape is ledged
//   joints   two sets of steep joints cut the beds into blocks; each block stands a little forward or back of its
//            neighbours, some have fallen out and left a step, and the joints themselves are clefts
//   scars    the faces are broken, not smooth (the dished scars of mass.ts)
//   hollows  rounded hollows eaten into the surface (honeycomb weathering, a riverbed's potholes)
//   flutes   grooves run down it by water
// Everything is carved inward from the shape, so the shape's own outline is the furthest the rock ever reaches.
//
// The shapes are sums and cuts of a few plain solids: bodies of revolution with a profile, the rounded box
// ("superquadric") of A. H. Barr, "Superquadrics and angle-preserving transformations" (IEEE Computer Graphics and
// Applications, 1981), slabs and many-sided prisms. Two solids are joined or cut with a rounded seam, not a crease,
// in the way dripstone.ts joins its growths. What each shape is for, and what geology it follows:
//   stack          a pillar of rock left standing: a sea stack (with `undercut`, the notch waves cut at its foot),
//                  a buttress, a pinnacle, a standing stone
//   spire          a needle, or with `group` several pinnacles on one foot
//   fin            a wall of rock on edge: a hogback, a ridge or arête, a tilted slab (with `lean`)
//   ledge          one hard bed standing out of a slope, its top running back into the ground
//   dome           a rounded mass: a whaleback, an ice-smoothed slab, slickrock
//   pavement       a flat bed of bare rock cut by its joints into clints with clefts (grikes) between; with `hollows`
//                  a riverbed's potholed rock
//   arch           a fin with a hole through it
//   hoodoo         a pillar of soft rock under a cap of hard: with a large `taper`, a balanced rock
//   cone           a heap fallen from a cliff: a talus cone
//   face           a length of cliff with something the cliff kits cannot do: an `overhang`, an `undercut` (a sea
//                  notch, a river's cut bank, a rock shelter), a `bench`, a `gully` (a chimney, a dry waterfall), or
//                  a `curve` in plan (an inward corner, a buttress)
//   cluster        several stones lying together: a boulder cluster, a jam, a cairn (with `taper`, piled)
//   split          a boulder split in two
//   column         one basalt column standing, or with `group` several of unequal height side by side
//   column-length  a fallen length of column, lying
//   flowstone      stone laid down by a film of water running down a wall; `curtain`, a thin wavy sheet hanging from
//                  a roof; `terrace`, the rimmed pools of a spring (travertine). These are grown, not broken: they
//                  have rings in place of beds and joints (C. A. Hill and P. Forti, "Cave Minerals of the World",
//                  second edition, 1997)
//   crystals       a cluster of six-sided crystals with pointed ends, on a lump of the rock they grew from
//   geode          a hollow stone lined with crystals, broken open
//   pools          a shore platform with rock pools in it: basins the sea has ground out with the stones it rolls
//   grooves        spur and groove: fingers of reef running out to sea with channels between, cut by the surge
//   bluehole       the rim of a round shaft in a reef or a limestone floor, wider below its lip than at it
//   blowhole       a block of shore rock with a sea cave in its foot and a shaft from the cave's end to its top
//   pillows        pillow lava: the rounded lobes lava makes when it breaks out under water, each chilled to a
//                  skin and the next squeezed out over it, piled into a mound (J. G. Moore, "Mechanism of
//                  formation of pillow lava", American Scientist, 1975)
//   tube           a length of lava tube: an arched roof over a passage, with the shelves the lava left at the
//                  levels it stood at, and with `gully` a skylight fallen in
//   chimneys       the chimneys of a hot spring on the sea floor, built upward by what the water leaves: several
//                  on one mound, lumpy and flanged, each with a hole in its top (R. M. Haymon, "Growth history of
//                  hydrothermal black smoker chimneys", Nature, 1983). Smooth and fluted they are the pale
//                  carbonate towers of cooler springs, or the tufa towers of a lake
//   armour         a heap of large broken blocks: the armour stone of a breakwater
//   shell          one valve of a sea shell lying hollow side down: a low ribbed fan, for standing on a ground of
//                  shells. It is solid: a true shell is too thin for a coarse level to keep
// The hollows follow the tafoni and honeycomb forms described by A. V. Turkington and T. R. Paradise, "Sandstone
// weathering: a century of research and innovation" (Geomorphology, 2005).

import { type V, RAD, cos, norm, rotate, sin } from './kit';
import { type HeldField, createScars } from './mass';
import { hash3, unit1, unit3, vnoise } from './noise';
import type { Recipe } from './recipe';

export interface Shape {
  seed: number;
  /** Always 0 (see mass.ts). */
  shift: number;
  bounds: { min: V; max: V };
  /** How many parts the piece is made of (stones, columns, crystals), or the beds it shows. */
  kept: number;
  reach: number;
  /** True for a piece that hangs: its origin is on the roof line and its body below it. */
  hangs: boolean;
  /** The direction the beds are stacked in, and one along them. */
  bedN: V; along: V;
  /** The directions of the flat faces a shape has of its own (a column's sides), besides beds and joints. */
  sides: V[];
  field(o: { fine: boolean }): HeldField;
  block(x: number, y: number, z: number, out: Int32Array): void;
}

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** The greater of two distances, with a rounded seam `k` wide where they meet (a cut). */
const smax = (a: number, b: number, k: number) => { const g = a > b ? a - b : b - a; return (a > b ? a : b) + (g < k ? ((k - g) * (k - g)) / (4 * k) : 0); };
/** The lesser of two, likewise (a join). */
const smin = (a: number, b: number, k: number) => { const g = a > b ? a - b : b - a; return (a < b ? a : b) - (g < k ? ((k - g) * (k - g)) / (4 * k) : 0); };
const abs = (v: number) => (v < 0 ? -v : v);
const GOLDEN = 2.399963229728653; // the golden angle, radians: points turned by it never line up

export const GROWN: readonly string[] = ['flowstone', 'curtain', 'terrace', 'crystals', 'geode', 'pillows', 'chimneys', 'shell'];

export function createShape(r: Recipe, seed: number): Shape {
  const f = r.form, shape = f.shape ?? 'stack', W = f.width, H = f.height, D = f.depth, hx = W / 2, hz = D / 2, rmin = Math.min(hx, hz), under = f.bury + 0.05;
  const taper = f.taper ?? 0.4, lean = sin((f.lean ?? 0) * RAD) / cos((f.lean ?? 0) * RAD), undercut = f.undercut ?? 0, overhang = f.overhang ?? 0, bench = f.bench ?? 0, gully = f.gully ?? 0, curve = f.curve ?? 0, hole = f.hole ?? 0.5;
  const group = Math.max(1, Math.round(f.group ?? 1)), round = r.weather.round ?? 0.5, rough = r.break.rough, loss = r.break.loss ?? 0, open = r.weather.open ?? 0, recess = r.weather.recess ?? 0, hollows = r.weather.hollows ?? 0, flutes = r.weather.flutes ?? 0, borings = r.weather.borings ?? 0, scallops = r.weather.scallops ?? 0;
  const s1 = (seed ^ 0x1b873593) | 0, s2 = (seed ^ 0x7ed55d16) | 0, s3 = (seed ^ 0x45d9f3b3) | 0, s4 = (seed ^ 0x2f8a6d15) | 0, s5 = (seed ^ 0x51ed270b) | 0, s6 = (seed ^ 0x7c3b9e61) | 0;
  // (grown stone has no beds or joints; nor has a basalt column or a heap of rubble, which have partings of their own)
  const grown = GROWN.includes(shape) || shape === 'column' || shape === 'column-length' || shape === 'cone' || shape === 'armour', hangs = shape === 'curtain';
  const lot = (k: number) => unit1(k, s3);

  // The fabric: beds stacked along a normal tilted by the dip, and two sets of upright joints.
  const fab = r.fabric, B = fab.beds ?? 0.8, strike: V = [cos((fab.strike ?? 20) * RAD), 0, sin((fab.strike ?? 20) * RAD)], bedN = norm(rotate([0, 1, 0], strike, (fab.dip ?? 0) * RAD));
  const dirB = norm(rotate(strike, [0, 1, 0], (fab.jointAngle ?? 80) * RAD)), JA = fab.jointA ?? 1.8, JB = fab.jointB ?? 2.2, tight = Math.min(JA, JB, 2 * B);
  const jit = [0.6 * (fab.bedVary ?? 0.5), 0.6 * (fab.jointVary ?? 0.5), 0.6 * (fab.jointVary ?? 0.5)], space = [B, JA, JB], seeds = [s5, s4, s6];
  const planeAt = (fam: number, k: number) => (k + (unit1(k, seeds[fam]) - 0.5) * jit[fam]) * space[fam];
  // (which layer of a family a place along its normal lies in, and how far it is from that layer's two sides)
  const cell = new Int32Array(3), below = new Float64Array(3), above = new Float64Array(3);
  const find = (fam: number, t: number) => {
    let k = Math.floor(t / space[fam]);
    if (t < planeAt(fam, k)) k--; else if (t >= planeAt(fam, k + 1)) k++;
    cell[fam] = k; below[fam] = t - planeAt(fam, k); above[fam] = planeAt(fam, k + 1) - t;
  };
  // How far a block's face stands back from the shape, metres: a soft bed more than a hard one, each block a
  // little by lot, and a block that has fallen out by most of its own depth.
  const ledge = recess * Math.min(0.45 * B, 0.4), step = 0.07 * tight * (0.4 + loss), gone = 0.42 * Math.min(JA, JB, 2.5 * B, 1.2);
  const backOf = (k: number, i: number, j: number) => { const soft = 1 - unit1(k, s2); return ledge * soft * soft + step * unit3(k, i, j, s1) + (unit3(k, i, j, s2) < 0.4 * loss ? gone : 0); };
  const lips = [Math.min(0.3 * B, 0.03 + 0.2 * round * B), (0.04 + 0.25 * round) * JA, (0.04 + 0.25 * round) * JB];
  const near = new Int32Array(3), share = new Float64Array(3);
  // Joints are not ruled planes and do not all run through. Each wavers (`wander`), and between two blocks of one
  // bed a joint is there only with the chance `persist`: where it is not, the two are one piece of rock, with no
  // step and no cleft between them. Without this a stack is a tower of bricks (the persistence of joints:
  // International Society for Rock Mechanics, "Suggested methods for the quantitative description of
  // discontinuities in rock masses", 1978).
  const wander = fab.wander ?? 0.6, persist = fab.persist ?? 0.5, s7 = (seed ^ 0x3c6ef372) | 0, s8 = (seed ^ 0x510e527f) | 0;
  // (is the joint on the low side of block `i` of family `fam` there, in bed `k`? It is asked of a stretch two blocks
  // of the other family long, so a joint that is there runs some way)
  const there = (fam: number, i: number, k: number, other: number) => unit3(i, k + 977 * fam, other >> 1, s7) < persist;
  const place = (x: number, y: number, z: number) => {
    const w = wander > 0 ? wander : 0;
    find(0, bedN[0] * x + bedN[1] * y + bedN[2] * z + (w ? w * B * (0.3 * vnoise(x * 0.31, y * 0.31 + 5.5, z * 0.31, s8) + 0.1 * vnoise(x * 1.3, y * 1.3, z * 1.3, s7)) : 0));
    find(1, strike[0] * x + strike[2] * z + (w ? w * 0.4 * JA * vnoise(x * 0.23, y * 0.19, z * 0.23, s7) : 0));
    find(2, dirB[0] * x + dirB[2] * z + (w ? w * 0.4 * JB * vnoise(x * 0.23 + 7.1, y * 0.19, z * 0.23 - 3.3, s8) : 0));
  };
  // (the piece of rock a block belongs to: itself, or the block before it where the joint between them is missing)
  const one = (fam: number, i: number, k: number, other: number) => (there(fam, i, k, other) ? i : i - 1);
  // (the scars are no finer than the maps can hold without turning to noise: a thirtieth of the piece at the least)
  const scar = Math.min(0.5 * rmin, Math.max(0.05, 0.035 * Math.max(W, H, D), 0.8 * tight)), tilt = GROWN.includes(shape) ? 0 : 0.5 * rough, scarsA = createScars(s1), scarsB = createScars(s2);
  // (a pavement's joints are its grikes: deep, but never through to its underside, so the clints stay one rock)
  const cleft = shape === 'pavement' ? Math.min(open * 5 * Math.min(0.1 * Math.min(JA, JB), 0.22), 0.6 * H) : open * Math.min(0.1 * Math.min(JA, JB), 0.22), parting = open * Math.min(0.06 * B, 0.05);
  const bowl = Math.max(0.12, Math.min(1.1, 0.3 * Math.min(rmin, H))) * (shape === 'pavement' ? 1.6 : 1);
  // (a turn-like measure of the direction of (x, z) that needs no arctangent: it runs from 0 to 4 once round)
  const round4 = (x: number, z: number) => { const m = abs(x) + abs(z); if (m < 1e-9) return 0; const t = z / m; return x >= 0 ? (z >= 0 ? t : 4 + t) : 2 - t; };
  // (a scallop is a hand to a pace across, larger on a larger piece; a boring a few centimetres, no finer than the maps can hold)
  const cup = Math.max(0.15, Math.min(0.7, 0.14 * rmin)), bore = Math.max(0.05, 0.012 * Math.max(W, H, D));
  const fluteN = Math.max(6, Math.round((2 * (hx + hz)) / 0.45));
  const fabric = (d: number, x: number, y: number, z: number, fine: boolean, face: boolean): number => {
    // (only the rock's outer skin is worked: deep inside and far outside nothing here changes the answer's sign)
    if (d > 0.5 || d < -1.5) return d;
    let v = d;
    if (!grown) {
      place(x, y, z);
      // (near a side of its block a place takes half its standing-back from the block beyond, so the step between
      // two blocks is a rounded riser as wide as the rock is worn, never a jump)
      for (let a = 0; a < 3; a++) { const lo = below[a] < above[a], g = lo ? below[a] : above[a]; near[a] = cell[a] + (lo ? -1 : 1); share[a] = g < lips[a] ? 0.5 * (1 - smooth(g / lips[a])) : 0; }
      let back = 0;
      for (let c = 0; c < 8; c++) {
        const w = (c & 1 ? share[0] : 1 - share[0]) * (c & 2 ? share[1] : 1 - share[1]) * (c & 4 ? share[2] : 1 - share[2]);
        if (w > 0) { const k = c & 1 ? near[0] : cell[0], i = c & 2 ? near[1] : cell[1], j = c & 4 ? near[2] : cell[2]; back += w * backOf(k, one(1, i, k, j), one(2, j, k, i)); }
      }
      v += back;
      // (the joints are clefts, deepest along the joint; the partings between beds lesser ones)
      const ja = below[1] < above[1] ? below[1] : above[1], jb = below[2] < above[2] ? below[2] : above[2], j = ja < jb ? ja : jb, p = below[0] < above[0] ? below[0] : above[0];
      // (only a joint that is there is a cleft, each to a depth of its own, and it comes and goes along its length)
      const first = ja < jb, id = first ? (below[1] < above[1] ? cell[1] : cell[1] + 1) : below[2] < above[2] ? cell[2] : cell[2] + 1, real = there(first ? 1 : 2, id, cell[0], first ? cell[2] : cell[1]);
      if (cleft > 0 && real) { const wide = 0.5 * cleft + 0.02; if (j < wide) { const along = vnoise(x * 0.9, y * 0.9, z * 0.9, s8) * 1.3 + 0.45; v += cleft * (0.35 + 0.65 * unit1(id, s7)) * (along < 0 ? 0 : along > 1 ? 1 : along) * (1 - j / wide); } }
      if (fine) { if (real && j < 0.02) v += 0.012 * open * (1 - j / 0.02); if (parting > 0 && p < 1.5 * parting + 0.01) v += parting * (1 - p / (1.5 * parting + 0.01)); }
    }
    if (flutes > 0) {
      // (flutes: rounded troughs with sharp crests between, as water cuts in clay and in limestone; they fade out
      // toward the foot, where what they carried is laid down)
      const across = face ? x / 0.5 + 1.2 * vnoise(x * 0.3, y * 0.08, 1.7, s3) : (round4(x, z) * fluteN) / 4 + 0.6 * vnoise(x * 0.4, y * 0.15, z * 0.4, s3), g = 2 * (across - Math.floor(across)) - 1;
      v += flutes * Math.min(0.3, 0.12 * rmin) * (1 - g * g) * (0.35 + 0.65 * smooth(y / (0.5 * H)));
    }
    if (hollows > 0) {
      // (hollows: a ball taken out of the surface here and there, the ball shrunk to nothing a little way inside the
      // rock, so each is a bowl open to the air and none is a bubble shut inside)
      const gx = Math.floor(x / bowl), gy = Math.floor(y / bowl), gz = Math.floor(z / bowl);
      for (let c = 0; c < 8; c++) {
        const i = gx + (c & 1) - (x / bowl - gx < 0.5 ? 1 : 0), j = gy + ((c >> 1) & 1) - (y / bowl - gy < 0.5 ? 1 : 0), k = gz + (c >> 2) - (z / bowl - gz < 0.5 ? 1 : 0), h = hash3(i, j, k, s4);
        if ((h & 1023) / 1023 > 0.85 * hollows) continue;
        const rad = bowl * (0.22 + 0.2 * (((h >>> 10) & 1023) / 1023)), cx = (i + 0.5) * bowl, cy = (j + 0.5) * bowl, cz = (k + 0.5) * bowl;
        const dist = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy) + (z - cz) * (z - cz)), deep = abs(d) / (0.8 * rad), cut = rad * (deep < 1 ? 1 - deep : 0) - dist;
        if (cut > v) v = cut;
      }
    }
    if (scallops > 0 || (fine && borings > 0)) {
      // Scallops and borings are both dishes side by side: space is cut into cells with a middle in each, and a
      // place is carved by how near it is to the nearest middle (S. Worley, "A cellular texture basis function",
      // 1996). Scallops are wide, shallow and touch, leaving sharp crests between (R. L. Curl, "Deducing flow
      // velocity in cave conduits from scallops", 1974); borings are small, deep, and only here and there.
      for (let pass = scallops > 0 ? 0 : 1; pass < (fine && borings > 0 ? 2 : 1); pass++) {
        const c = pass ? bore : cup, gx = Math.floor(x / c - 0.5), gy = Math.floor(y / c - 0.5), gz = Math.floor(z / c - 0.5);
        let best = 1e9;
        for (let n = 0; n < 8; n++) {
          const i = gx + (n & 1), j = gy + ((n >> 1) & 1), k = gz + (n >> 2), h = hash3(i, j, k, pass ? s5 : s6);
          if (pass && (h >>> 24) / 255 > 0.25 + 0.7 * borings) continue;
          const dx = x - (i + 0.5 + ((h & 255) / 255 - 0.5) * 0.7) * c, dy = y - (j + 0.5 + (((h >>> 8) & 255) / 255 - 0.5) * 0.7) * c, dz = z - (k + 0.5 + (((h >>> 16) & 255) / 255 - 0.5) * 0.7) * c, q = dx * dx + dy * dy + dz * dz;
          if (q < best) best = q;
        }
        const rad = pass ? 0.34 * c : 0.8 * c, t = best / (rad * rad);
        if (t < 1) v += pass ? 0.3 * rad * (1 - t) * (1 - t) : scallops * 0.2 * c * (1 - t);
      }
    }
    if (tilt > 0) {
      v += 0.8 * scar * (scarsA(x / scar, y / scar, z / scar, tilt) + 0.02 * tilt);
      // (the small scars come in patches: some of a face is freshly flaked and some worn smooth)
      if (fine) { const patch = 1.4 * vnoise(x * 0.4 / scar, y * 0.4 / scar, z * 0.4 / scar, s3) - 0.1; if (patch > 0) v += (patch > 1 ? 1 : patch) * 0.3 * scar * (scarsB(x / (0.3 * scar), y / (0.3 * scar), z / (0.3 * scar), tilt) + 0.02 * tilt); }
    }
    return v;
  };

  // A rounded box or ball about a middle: 0 at its skin, as a share of its size. `box` 0 is a ball, 1 a box with
  // rounded edges (Barr's superquadric of the fourth power).
  const lump = (x: number, y: number, z: number, box: number) => { const a = x * x, b = y * y, c = z * z, ball = Math.sqrt(a + b + c); return box <= 0 ? ball : ball + (Math.sqrt(Math.sqrt(a * a + b * b + c * c)) - ball) * box; };
  // A many-sided prism's distance from its axis to a place, less its half-width across the flats.
  const sidesOf = (n: number, turn: number) => Array.from({ length: n }, (_, i): [number, number] => [cos(turn + (i * 2 * Math.PI) / n), sin(turn + (i * 2 * Math.PI) / n)]);
  const prism = (dirs: [number, number][], u: number, v: number) => { let m = -1e9; for (let i = 0; i < dirs.length; i++) { const t = dirs[i][0] * u + dirs[i][1] * v; if (t > m) m = t; } return m; };

  let base: (x: number, y: number, z: number, fine: boolean) => number, min: V = [-hx, -under, -hz], max: V = [hx, H, hz], kept = 1, face = false;
  const sides: V[] = [];
  const f1 = 1.6 / rmin;
  if (shape === 'spire') {
    // (the tallest in the middle; the others round it, each shorter and slimmer)
    const n = Math.min(group, 7), main = n > 1 ? 0.6 : 1;
    const parts = Array.from({ length: n }, (_, i) => i === 0 ? { x: 0, z: 0, h: H, s: main } : { x: 0.56 * hx * cos(GOLDEN * i + 6 * lot(1)), z: 0.56 * hz * sin(GOLDEN * i + 6 * lot(1)), h: H * (0.75 - 0.5 * lot(i + 3) * (i / n) - 0.06 * i), s: 0.42 - 0.02 * i });
    kept = n;
    base = (x, y, z) => {
      let d = 1e9;
      for (let i = 0; i < n; i++) {
        const p = parts[i], t = y <= 0 ? 0 : y >= p.h ? 1 : y / p.h, dx = (x - p.x - lean * (y > 0 ? y : 0)) / hx, dz = (z - p.z) / hz;
        // (it ends in a small flat, not a point: a point is the first thing a coarse level loses)
        const s = p.s * ((1 - t) * (1 - 0.5 * taper * t) + 0.1) * (1 + 0.13 * vnoise(x * f1, y * f1 * 0.4, z * f1, s1 + i)), side = (Math.sqrt(dx * dx + dz * dz) - s) * rmin * 0.75, one = side > y - p.h ? side : y - p.h;
        d = i ? smin(d, one, 0.12 * rmin) : one;
      }
      return d;
    };
    max = [hx + lean * H, H, hz];
  } else if (shape === 'fin' || shape === 'arch') {
    const arch = shape === 'arch' && hole > 0.02, a = hole * 0.62 * hx, b = hole * 0.8 * H;
    base = (x, y, z) => {
      const t = y <= 0 ? 0 : y >= H ? 1 : y / H, u = x / hx, u2 = u * u;
      // (a fin's crest falls to the ground at its ends in a curve; an arch's is a level span with stout ends)
      const crest = (arch ? H * (1 - 0.2 * u2 * u2) : H * Math.sqrt(u2 < 1 ? 1 - u2 : 0)) * (0.84 + 0.16 * vnoise(x * 2.6 / hx, 1.7, 0.3, s1));
      const zc = z - lean * (y > 0 ? y : 0) - 0.14 * D * vnoise(x / (0.45 * W), y / (1.5 * H), 3.3, s2), thick = hz * (1 - 0.75 * taper * t) * (0.9 + 0.1 * vnoise(x * f1, y * f1, 7.7, s3));
      let d = smax(abs(zc) - thick, y - crest, 0.25 * hz);
      d = d > abs(x) - hx ? d : abs(x) - hx;
      if (arch) {
        // (the opening: half an oval standing on the ground, the rock closing again a hand below the ground line)
        const e = Math.sqrt((x * x) / (a * a) + ((y > 0 ? y : 0) * (y > 0 ? y : 0)) / (b * b)), through = (1 - e) * Math.min(a, b) * 0.8, cut = through < y + 0.12 ? through : y + 0.12;
        d = smax(d, cut, 0.2 * hz);
      }
      return d * 0.8;
    };
    min = [-hx, -under, -hz - 0.16 * D]; max = [hx, H, hz + 0.16 * D + lean * H];
  } else if (shape === 'ledge') {
    base = (x, y, z) => {
      const ax = abs(x), t = y <= 0 ? 0 : y >= H ? 1 : y / H;
      // (its top runs back and down into the ground behind, and falls to the ground at either end)
      const top = H - (H + 0.4) * ((hz - z) / D) * (0.85 + 0.3 * vnoise(x / (0.5 * W), 0.3, z / D, s1)) - (H + 0.3) * smooth((ax - 0.5 * hx) / (0.5 * hx));
      const front = hz - undercut * 0.5 * D * (1 - t) * (1 - t) - 0.1 * D * (0.5 + 0.5 * vnoise(x * 1.5 / hx, y / H, 2.1, s2));
      let d = smax(z - front, y - top, 0.08 + 0.1 * round);
      d = d > -hz - z ? d : -hz - z;
      return (d > ax - hx ? d : ax - hx) * 0.8;
    };
  } else if (shape === 'dome') {
    const c = 0.25 * H, ry = H + c, m = Math.min(hx, ry, hz), lee = (f.lean ?? 0) / 60;
    base = (x, y, z) => {
      // (one side steeper than the other, with `lean`: ice plucks the lee side of a whaleback)
      const zz = z < 0 ? z * (1 + 1.2 * lee) : z, yy = y < -c ? 0 : (y + c) / ry, e = Math.sqrt((x * x) / (hx * hx) + yy * yy + (zz * zz) / (hz * hz));
      return (e - 1 - 0.07 * vnoise(x * f1, y * f1, z * f1, s1)) * m * 0.8;
    };
  } else if (shape === 'pavement') {
    base = (x, y, z) => {
      const ex = (x * x) / (hx * hx), ez = (z * z) / (hz * hz), side = (Math.sqrt(Math.sqrt(ex * ex + ez * ez)) - 1 - 0.05 * vnoise(x * 0.9, 0.2, z * 0.9, s2)) * rmin;
      return smax(side, y - H * (0.88 + 0.12 * vnoise(x * 0.45, 0.6, z * 0.45, s1)), 0.05 + 0.1 * round) * 0.8;
    };
  } else if (shape === 'hoodoo') {
    // (a pillar of soft rock, slimmest under the cap that kept the rain off it)
    const capH = 0.24 * H, stemTop = H - 0.75 * capH, neck = 0.62 - 0.3 * taper, cy = H - capH / 2, m = Math.min(capH / 2, rmin);
    base = (x, y, z) => {
      const t = y <= 0 ? 0 : y >= stemTop ? 1 : y / stemTop, q = Math.sqrt((x * x) / (hx * hx) + (z * z) / (hz * hz));
      const s = (0.86 - (0.86 - neck) * smooth(t)) * (1 + 0.1 * vnoise(x * f1, y * f1 * 0.5, z * f1, s1)), side = (q - s) * rmin * 0.8, stem = side > y - stemTop - 0.05 ? side : y - stemTop - 0.05;
      const e = Math.sqrt((x * x) / (hx * hx) + ((y - cy) * (y - cy)) / (0.25 * capH * capH) + (z * z) / (hz * hz)), cap = (e - 1 - 0.08 * vnoise(x * f1, y * f1, z * f1, s2)) * m * 0.8;
      return smin(stem, cap, 0.1 * rmin);
    };
  } else if (shape === 'cone') {
    // A heap of fallen stones, not a cone of rock: a smaller cone with a stone at every place of a lattice near its
    // skin, each stone its own size and squashed its own way, so the outline is the stones' and none of it is flat.
    const slope = H / Math.sqrt(H * H + rmin * rmin), cellS = Math.max(0.12, Math.min(1.1, 0.16 * rmin, 0.45 * H));
    const heap = (x: number, y: number, z: number) => { const q = Math.sqrt((x * x) / (hx * hx) + (z * z) / (hz * hz)), s = (y <= 0 ? 1 : 1 - y / H) * (1 + 0.12 * vnoise(x * f1, 0.4, z * f1, s1)), side = (q - s) * rmin * slope; return side > y - 0.92 * H ? side : y - 0.92 * H; };
    base = (x, y, z) => {
      const core = heap(x, y, z) + 0.28 * cellS;
      if (core > 1.2 * cellS || core < -0.6 * cellS) return core * 0.85;
      let d = core;
      const gx = Math.floor(x / cellS - 0.5), gy = Math.floor(y / cellS - 0.5), gz = Math.floor(z / cellS - 0.5);
      for (let c = 0; c < 8; c++) {
        const i = gx + (c & 1), j = gy + ((c >> 1) & 1), k = gz + (c >> 2), h = hash3(i, j, k, s2);
        const cx = (i + 0.5 + ((h & 255) / 255 - 0.5) * 0.6) * cellS, cy = (j + 0.5 + (((h >>> 8) & 255) / 255 - 0.5) * 0.6) * cellS, cz = (k + 0.5 + (((h >>> 16) & 255) / 255 - 0.5) * 0.6) * cellS;
        // (only stones whose middles are in the heap: none hangs in the air beside it)
        if (heap(cx, cy, cz) > -0.3 * cellS) continue;
        const rad = cellS * (0.36 + 0.22 * ((h >>> 24) / 255)), sq = 0.6 + 0.4 * ((h >>> 4 & 255) / 255), dx = x - cx, dy = (y - cy) / sq, dz = (z - cz) / (1.6 - sq);
        const stone = (Math.sqrt(dx * dx + dy * dy + dz * dz) - rad) * Math.min(sq, 1.6 - sq);
        if (stone < d) d = stone;
      }
      return d * 0.85;
    };
  } else if (shape === 'face') {
    face = true;
    const swell = 0.3 * Math.min(D, 3), yn = 0.12 * H, hn = 0.3 * H, gx = 0.15 * hx, gw = hx * (0.16 + 0.1 * gully);
    const frontOf = (x: number, y: number) => {
      const t = y <= 0 ? 0 : y >= H ? 1 : y / H, u = x / hx, n = (y - yn) / hn;
      let front = swell * (0.6 * vnoise(x / 3.1, y / 6, 0.37, s1) + 0.25 * vnoise(x / 1.3, y / 2, 5.11, s1));
      front += overhang * 0.6 * D * t * t;
      if (undercut > 0 && n > -1 && n < 1) front -= undercut * 0.75 * D * (1 - n * n) * (1 - n * n);
      if (bench > 0) front -= bench * 0.6 * D * smooth((y - 0.5 * H) / 0.3 + 0.5);
      if (gully > 0) front -= gully * 0.8 * D * (1 - smooth(abs(x - gx - 0.2 * gw * vnoise(0.3, y / 2.5, 1.1, s2)) / gw)) * (0.55 + 0.45 * t);
      if (curve < 0) front += curve * 0.8 * D * (1 - u * u); else front -= curve * 0.8 * D * u * u;
      // (toward each end the face turns back into the hill, as a cliff kit's nose does)
      const e = (abs(x) - 0.72 * hx) / (0.28 * hx);
      if (e > 0 && curve <= 0) front -= 0.8 * D * e * e;
      return front > -0.85 * D ? front : -0.85 * D;
    };
    base = (x, y, z) => {
      const top = H - 0.12 * H * (0.5 + 0.5 * vnoise(x / 2.3, z / 1.9, 3.3, s2)) - 0.3 * H * smooth((-z - 0.3 * D) / (0.7 * D));
      let d = smax(z - frontOf(x, y), y - top, 0.15 + 0.2 * round);
      d = d > -D - z ? d : -D - z;
      return (d > abs(x) - hx ? d : abs(x) - hx) * 0.75;
    };
    min = [-hx, -under, -D]; max = [hx, H, swell + overhang * 0.6 * D + 0.1];
  } else if (shape === 'cluster' || shape === 'split') {
    // (stones lying together on the ground, the largest in the middle; a heap of stones is the cone's work. A stone
    // that is split is one stone with a gap through it. Either way they are one solid by a slab just under the
    // ground, where nothing shows.)
    const n = shape === 'split' ? 1 : Math.min(group, 12), box = 1 - round, piled = 0;
    const stones = Array.from({ length: n }, (_, i) => {
      const rad = n === 1 ? 0 : 0.78 * Math.sqrt((i + 0.35) / n), a = GOLDEN * i + 6 * lot(2), sz = n === 1 ? 1 : (1.25 / Math.sqrt(n)) * (0.75 + 0.5 * lot(i + 10)) * (i === 0 ? 1.3 : 1);
      const ry = Math.min((H * (1 - 0.6 * piled)) / 1.5, n === 1 ? H / 1.5 : 1.3 * sz * rmin) * (n === 1 ? 1 : 0.7 + 0.3 * lot(i + 30)), up = 0.6 * piled * H * (1 - rad);
      const turn = 6.28 * lot(i + 50);
      return { x: hx * rad * cos(a), z: hz * rad * sin(a), y: up + 0.5 * ry, rx: Math.min(1, sz) * hx * (0.85 + 0.3 * lot(i + 70)), ry, rz: Math.min(1, sz) * hz * (0.85 + 0.3 * lot(i + 90)), c: cos(turn), s: sin(turn) };
    });
    kept = n;
    const gapN = strike, gapW = 0.02 * W + 0.1 * W * hole;
    base = (x, y, z) => {
      let d = 1e9;
      for (let i = 0; i < n; i++) {
        const p = stones[i], ox = x - p.x, oz = z - p.z, u = (ox * p.c + oz * p.s) / p.rx, w = (oz * p.c - ox * p.s) / p.rz, v = (y - p.y) / p.ry;
        const one = (lump(u, v, w, box) - 1 - 0.06 * vnoise(x * f1 + i, y * f1, z * f1, s1)) * Math.min(p.rx, p.ry, p.rz) * 0.8;
        if (one < d) d = one;
      }
      if (shape === 'split') {
        const g = gapN[0] * x + gapN[2] * z + 0.07 * W * vnoise(y * 1.3 / H, (x - z) * 0.8 / W, 0.9, s2), wide = gapW * (0.3 + 0.7 * (y <= 0 ? 0 : y >= H ? 1 : y / H)), cut = wide - abs(g), gap = cut < y + 0.05 ? cut : y + 0.05;
        if (gap > d) d = gap;
      }
      const q = Math.sqrt((x * x) / (hx * hx) + (z * z) / (hz * hz)), slab = (q - 0.85) * rmin > y + 0.04 ? (q - 0.85) * rmin : y + 0.04;
      return slab < d ? slab : d;
    };
    // (the box is the stones' own: each may reach past the footprint asked for)
    let fx = hx, fz = hz, fy = H;
    for (const p of stones) { const r = 1.1 * Math.max(p.rx, p.rz); fx = Math.max(fx, Math.abs(p.x) + r); fz = Math.max(fz, Math.abs(p.z) + r); fy = Math.max(fy, p.y + 1.1 * p.ry); }
    max = [fx, fy, fz]; min = [-fx, -under, -fz];
  } else if (shape === 'column' || shape === 'column-length') {
    // (most basalt columns are six-sided, but fives and sevens are common: this one's count is by lot)
    const count = lot(4) < 0.2 ? 5 : lot(4) > 0.85 ? 7 : 6, dirs = sidesOf(count, 0.3 + lot(5)), dish = lot(6) < 0.5 ? 1 : -1;
    if (shape === 'column-length') {
      const R = Math.min(H / 2, hz) * 0.98, yc = R - f.bury - 0.05;
      // (it lies on one of its sides, and its ends are the cup and ball of a cross joint)
      const lying = sidesOf(count, Math.PI / 2 + Math.PI / count);
      base = (x, y, z) => { const side = prism(lying, z, y - yc) - R, rr = (z * z + (y - yc) * (y - yc)) / (R * R), end = abs(x) - hx + 0.07 * R * (x > 0 ? dish : -dish) * (1 - rr); return smax(side, end, 0.02 + 0.06 * round * R); };
      for (const d of lying) sides.push([0, d[1], d[0]]);
      sides.push([1, 0, 0]);
      min = [-hx - 0.08 * R, -under, -R * 1.2]; max = [hx + 0.08 * R, 2 * R, R * 1.2];
    } else {
      // (the columns of a honeycomb nearest its middle, each ending at a height of its own)
      const order: [number, number][] = [[0, 0], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1], [2, -1], [1, 1], [-1, 2], [-2, 1], [-1, -1], [1, -2]], n = Math.min(group, order.length), honey = sidesOf(6, 0);
      const rings = n <= 1 ? 0 : n <= 7 ? 1 : 2, R = n <= 1 ? rmin : rmin / (1 + 1.74 * rings), dirsN = n <= 1 ? dirs : honey;
      const cols = Array.from({ length: n }, (_, i) => ({ u: (order[i][0] + 0.5 * order[i][1]) * 2 * R, v: order[i][1] * 1.7320508 * R, h: i === 0 ? H : H * (0.45 + 0.5 * lot(i + 20)), dish: lot(i + 40) < 0.5 ? 1 : -1 }));
      kept = n;
      base = (x, y, z, fine) => {
        let d = 1e9;
        for (let i = 0; i < n; i++) {
          // (a column breaks across at cross joints, each column at heights of its own: cracks round it, in the maps)
          const c = cols[i], u = x - c.u, w = z - c.v, at = (y + 7 * lot(i + 60)) / B, toJoint = Math.abs(at - Math.floor(at) - 0.5) * B, crack = fine && toJoint < 0.02 ? 0.012 * (1 - toJoint / 0.02) : 0;
          const side = prism(dirsN, u, w) - R + (fine ? 0.012 : 0) + crack, top = y - c.h + 0.06 * R * c.dish * (1 - (u * u + w * w) / (R * R)), one = smax(side, top, 0.015 + 0.05 * round * R);
          if (one < d) d = one;
        }
        return d;
      };
      for (const d of dirsN) sides.push([d[0], 0, d[1]]);
      min = [-hx * 1.05, -under, -hz * 1.05]; max = [hx * 1.05, H * 1.02, hz * 1.05];
      if (n > 1) { const far = (2 * rings + 1) * R * 1.16; min = [-far, -under, -far]; max = [far, H * 1.02, far]; }
    }
  } else if (shape === 'flowstone') {
    // (it stands against the wall behind it, widest at the floor, laid down in skins like any dripstone)
    const m = Math.min(hx, D);
    base = (x, y, z, fine) => {
      const t = y <= 0 ? 0 : y >= H ? 1 : y / H, zz = z + hz > 0 ? z + hz : 0, q = Math.sqrt((x * x) / (hx * hx) + (zz * zz) / (D * D));
      let skin = 1 + rough * (0.1 * vnoise(1.3, y / (0.11 * H), 0.9, s1) + 0.12 * vnoise(x * 2.2 / hx, y * 1.1 / H, zz * 2.2 / D, s2));
      if (fine) skin += rough * 0.03 * vnoise(x * 9, y / (0.02 * H), z * 9, s3);
      const d = (q - (Math.sqrt(1 - t * t) * 0.92 + 0.08) * skin) * m * 0.7, back = -(z + hz) - 0.3;
      const cut = back > y - H ? back : y - H;
      return d > cut ? d : cut;
    };
    min = [-hx * 1.4, -under, -hz - 0.3]; max = [hx * 1.4, H, -hz + 1.4 * D];
  } else if (shape === 'curtain') {
    // (a sheet a few fingers thick hanging in folds, its lower edge ragged: the piece's origin is on the roof line)
    const th = Math.max(0.05, 0.14 * D), wave = Math.max(0, hz - th);
    base = (x, y, z, fine) => {
      const up = -y, len = H * (0.5 + 0.5 * (0.5 + 0.5 * vnoise(x * 1.9 / hx, 0.4, 0.2, s1))), t = up <= 0 ? 0 : up / len;
      const zc = wave * (0.7 * vnoise(x * 2.4 / hx, up * 0.3 / H, 1.9, s2) + 0.3 * vnoise(x * 6.1 / hx, up * 0.4 / H, 4.2, s3)) * (up <= 0 ? 0.3 : 0.3 + 0.7 * (t > 1 ? 1 : t));
      let thick = up <= 0 ? th * 1.2 : th * (1 - 0.55 * (t > 1 ? 1 : t)) + 0.012;
      if (fine) thick += rough * 0.01 * vnoise(x * 3, up / 0.05, 0.7, s1);
      const side = abs(z - zc) - thick, low = up - len, end = abs(x) - hx * (1 - 0.15 * (t > 1 ? 1 : t)), top = -up - under;
      const a = side > low ? side : low, b = end > top ? end : top;
      return (a > b ? a : b) * 0.7;
    };
    min = [-hx, -H, -hz - 0.02]; max = [hx, under, hz + 0.02];
  } else if (shape === 'terrace') {
    // (rimmed pools one below another, each wider than the one above: water leaves its stone at the rim, where it
    // thins and loses its gas, so the rims grow and the pools stay)
    const n = Math.max(3, Math.min(group < 3 ? 5 : group, 9));
    kept = n;
    base = (x, y, z) => {
      const q = Math.sqrt((x * x) / (hx * hx) + (z * z) / (hz * hz));
      let d = 1e9;
      for (let k = 0; k < n; k++) {
        const top = H * (1 - k / n), R = (0.3 + (0.7 * (k + 1)) / n) * (1 + 0.14 * vnoise(x * 2.1 / hx + k * 3.3, 0.5, z * 2.1 / hz, s1)), in1 = (R - q) * rmin;
        const side = (q - R) * rmin, lid = y - top + Math.min(0.07, 0.3 * (H / n)) * smooth(in1 / (0.1 * rmin)), one = smax(side, lid, 0.04);
        if (one < d) d = one;
      }
      return d * 0.8;
    };
    min = [-hx * 1.18, -under, -hz * 1.18]; max = [hx * 1.18, H, hz * 1.18];
  } else if (shape === 'crystals' || shape === 'geode') {
    const hexa = sidesOf(6, 0);
    if (shape === 'crystals') {
      // (six-sided prisms with pointed ends, the tallest upright and the rest leaning out from one root)
      const n = Math.max(3, Math.min(group < 3 ? 7 : group, 12));
      const cr = Array.from({ length: n }, (_, i) => {
        const tip = i === 0 ? 0.08 : 0.25 + 0.6 * lot(i + 10), az = GOLDEN * i + 6 * lot(3), a: V = norm([sin(tip) * cos(az), cos(tip), sin(tip) * sin(az)]);
        const e1 = norm([a[1], -a[0], 0], [1, 0, 0]), e2: V = [a[1] * e1[2] - a[2] * e1[1], a[2] * e1[0] - a[0] * e1[2], a[0] * e1[1] - a[1] * e1[0]];
        const L = (i === 0 ? H : H * (0.4 + 0.5 * lot(i + 30))) / (a[1] > 0.3 ? 1 : 1), R = rmin * (i === 0 ? 0.3 : 0.14 + 0.12 * lot(i + 50));
        for (const d of hexa) sides.push([e1[0] * d[0] + e2[0] * d[1], e1[1] * d[0] + e2[1] * d[1], e1[2] * d[0] + e2[2] * d[1]]);
        return { a, e1, e2, L: L * (i === 0 ? 1 : 0.95), R };
      });
      kept = n;
      const m = Math.min(0.22 * H, rmin);
      base = (x, y, z) => {
        const e = Math.sqrt((x * x) / (0.72 * hx * hx) + (y * y) / (0.05 * H * H) + (z * z) / (0.72 * hz * hz));
        let d = (e - 1 - 0.1 * vnoise(x * f1, y * f1, z * f1, s1)) * m * 0.8;
        for (let i = 0; i < n; i++) {
          const c = cr[i], h = c.a[0] * x + c.a[1] * y + c.a[2] * z, u = c.e1[0] * x + c.e1[1] * y + c.e1[2] * z, v = c.e2[0] * x + c.e2[1] * y + c.e2[2] * z, tl = 1.7 * c.R;
          const one = (prism(hexa, u, v) - (h < c.L - tl ? c.R : (c.R * (c.L - h)) / tl)) * 0.75, root = -h - 0.25 * H;
          const both = one > root ? one : root;
          if (both < d) d = both;
        }
        return d;
      };
      // (the box is the crystals' own: a leaning one reaches past the footprint asked for)
      let far = Math.max(hx, hz), high = H;
      for (const c of cr) { far = Math.max(far, Math.abs(c.a[0]) * c.L + c.R * 1.2, Math.abs(c.a[2]) * c.L + c.R * 1.2); high = Math.max(high, c.a[1] * c.L + c.R); }
      max = [far, high * 1.02, far]; min = [-far, -under, -far];
    } else {
      // (a ball of stone, hollow, broken open across a slanting plane; the hollow's wall is all small crystal faces)
      const ry = H / 1.9, cy = ry - f.bury - 0.06, m = Math.min(hx, ry, hz), wall = 0.65 - 0.4 * hole, sc = Math.max(0.03, 0.16 * m), crystal = createScars(s4);
      base = (x, y, z) => {
        const e = Math.sqrt((x * x) / (hx * hx) + ((y - cy) * (y - cy)) / (ry * ry) + (z * z) / (hz * hz));
        const outer = (e - 1 - 0.05 * vnoise(x * f1, y * f1, z * f1, s1)) * m * 0.8, cut = 0.72 * (y - cy) + 0.69 * z - 0.12 * ry;
        const inner = (1 - wall - e) * m * 0.8 - 0.9 * sc * (crystal(x / sc, y / sc, z / sc, 1.4) + 0.3);
        const d = outer > cut ? outer : cut;
        return d > inner ? d : inner;
      };
      sides.push([0, 0.72, 0.69]);
    }
  } else if (shape === 'shell') {
    // (a low dome over a fan-shaped outline, its hinge at -z; ribs run from the hinge to the rim, and growth lines
    // cross them)
    const ribs = 9 + Math.round(8 * lot(3)), m = Math.min(hx, H, hz);
    base = (x, y, z, fine) => {
      const zz = z + hz, fan = x / (zz + 0.35 * D), rib = sin(ribs * fan * 1.6), yy = y > 0 ? y : 0;
      const e = Math.sqrt((x * x) / (hx * hx) + (yy * yy) / (H * H) + (z * z) / (hz * hz)), dome = (e - 1 - 0.05 * rib * (0.3 + 0.7 * zz / D) - (fine ? 0.02 * sin(34 * e) : 0)) * m * 0.8;
      // (the two straight sides of the fan, meeting behind the hinge)
      const side = (abs(x) - 0.62 * (zz + 0.3 * D)) * 0.7;
      return smax(dome, side, 0.15 * m);
    };
  } else if (shape === 'pools') {
    // (a platform, and basins ground into its top: each an oval bowl with an outline of its own, none through to
    // the underside)
    const n = Math.max(2, Math.min(group < 2 ? 4 : group, 9));
    const pools = Array.from({ length: n }, (_, i) => { const rad = 0.72 * Math.sqrt((i + 0.4) / n), a = GOLDEN * i + 6 * lot(2), s = (0.95 / Math.sqrt(n)) * (0.7 + 0.6 * lot(i + 10)); return { x: hx * rad * cos(a), z: hz * rad * sin(a), rx: s * hx * (0.8 + 0.4 * lot(i + 30)), rz: s * hz * (0.8 + 0.4 * lot(i + 50)), deep: Math.min(0.75 * (H + f.bury), 0.9) * (0.5 + 0.5 * lot(i + 70)) }; });
    kept = n;
    base = (x, y, z) => {
      const ex = (x * x) / (hx * hx), ez = (z * z) / (hz * hz), side = (Math.sqrt(Math.sqrt(ex * ex + ez * ez)) - 1 - 0.05 * vnoise(x * 0.9, 0.2, z * 0.9, s2)) * rmin;
      let d = smax(side, y - H * (0.86 + 0.14 * vnoise(x * 0.45, 0.6, z * 0.45, s1)), 0.05 + 0.1 * round);
      for (let i = 0; i < n; i++) {
        const p = pools[i], dx = (x - p.x) / p.rx, dz = (z - p.z) / p.rz, dy = (y - H) / p.deep, e = Math.sqrt(dx * dx + dy * dy + dz * dz) * (1 + 0.16 * vnoise(x * 1.7 + i, 0.4, z * 1.7, s3));
        d = smax(d, (1 - e) * Math.min(p.rx, p.rz, p.deep) * 0.9, 0.04);
      }
      return d * 0.8;
    };
  } else if (shape === 'grooves') {
    // (spurs side by side running out along +z, each its own length and height, lower and narrower to seaward; the
    // grooves between them are floored a little above the ground, where the sand lies)
    const n = Math.max(2, Math.min(group < 2 ? 3 : group, 8));
    kept = n;
    base = (x, y, z) => {
      const across = (x / W + 0.5) * n + 0.22 * vnoise(1.3, 0.7, z / (0.35 * D), s2), k = Math.floor(across), g = 2 * (across - k) - 1, a = g < 0 ? -g : g;
      const reach = hz * (0.45 + 0.55 * lot(k + 20)), out = smooth((z - reach + 0.6 * hz) / (0.6 * hz)), tall = H * (0.7 + 0.3 * lot(k + 40)) * (1 - 0.5 * smooth((z + hz) / D));
      const top = 0.1 * H + tall * smooth((1 - a) / (0.5 + 0.3 * out)) * (1 - out) * (0.85 + 0.15 * vnoise(x * 1.1, 0.3, z * 1.1, s1));
      const ex = (x * x) / (hx * hx), ez = (z * z) / (hz * hz), side = (Math.sqrt(Math.sqrt(ex * ex + ez * ez)) - 1) * rmin;
      return smax(side, y - top, 0.08 + 0.1 * round) * 0.7;
    };
  } else if (shape === 'bluehole') {
    // (a low swell of rock with a round shaft down through it: the shaft is wider below its lip than at it, as a
    // cave whose roof fell in is, and its rim is not a true circle)
    const R0 = (0.25 + 0.5 * hole) * rmin * 0.8, full = H + f.bury;
    base = (x, y, z) => {
      const q = Math.sqrt((x * x) / (hx * hx) + (z * z) / (hz * hz)), top = H * (1 - 0.85 * smooth((q - 0.6) / 0.4)) * (0.9 + 0.1 * vnoise(x * 0.5, 0.4, z * 0.5, s1));
      const outer = smax((q - 1) * rmin, y - top, 0.1 + 0.1 * round);
      const rr = Math.sqrt(x * x + z * z), R = R0 * (1 + 0.14 * vnoise(x * 1.6 / R0, y * 0.3, z * 1.6 / R0, s2)) * (1 + 0.7 * undercut * smooth((H - y - 0.12 * full) / (0.5 * full)));
      return smax(outer, R - rr, 0.06) * 0.75;
    };
  } else if (shape === 'blowhole') {
    // (a block of the shore with a cave in its seaward foot, +z, and a shaft from the cave's inner end up through
    // its top: the swell is driven in at the foot and out at the top)
    const ra = (0.3 + 0.4 * hole) * Math.min(0.5 * hx, 0.45 * H), rb = 0.55 * ra, zin = -0.25 * hz, yc = 0.75 * ra;
    base = (x, y, z) => {
      const body = (lump(x / hx, (y - 0.3 * H) / (0.7 * H), z / hz, 0.75) - 1 - 0.06 * vnoise(x * f1, y * f1, z * f1, s1)) * Math.min(hx, 0.7 * H, hz) * 0.8;
      // (the cave: a passage from the seaward face in to `zin`, wider at its mouth; the shaft: upright from there)
      const zz = z < zin ? zin : z, wide = ra * (1 + 0.5 * smooth((z - zin) / (hz - zin))), cx = x / wide, cy = (y - yc) / ra, cz = (z - zz) / ra, cave = (1 - Math.sqrt(cx * cx + cy * cy + cz * cz)) * ra;
      const sx = x - 0.3 * rb * vnoise(0.4, y * 0.5, 2.2, s2), yy = y < yc ? yc : y, sy = (y - yy) / rb, sz = z - zin, shaft = rb * (1 + 0.25 * vnoise(1.1, y * 0.8, 0.6, s3)) - Math.sqrt(sx * sx + sz * sz + sy * sy * rb * rb);
      // (the cave closes a hand below the ground line, so the piece stays one solid)
      const hole1 = cave > shaft ? cave : shaft, cut = hole1 < y + 0.12 ? hole1 : y + 0.12;
      return smax(body, cut, 0.08) * 0.8;
    };
    max = [hx, H * 1.02, hz];
  } else if (shape === 'pillows' || shape === 'armour') {
    // A pile of lobes (pillows: buns, long down the slope they ran, sagging into the ones below) or of blocks
    // (armour stone: boxes thrown down any way up). As the heap of stones above, the outline is the stones' own.
    const blocks = shape === 'armour', cellS = blocks ? Math.max(0.25, Math.min(2, JA, 0.5 * rmin, 0.7 * H)) : Math.max(0.25, Math.min(1.6, 0.45 * rmin, 0.5 * H)), box = blocks ? 0.9 - 0.5 * round : 0.25;
    const heap = (x: number, y: number, z: number) => { const q = Math.sqrt((x * x) / (hx * hx) + (z * z) / (hz * hz)), t = y <= 0 ? 0 : y >= H ? 1 : y / H, s = (1 - taper * t - (1 - taper) * t * t * t * t) * (1 + 0.12 * vnoise(x * f1, 0.4, z * f1, s1)), side = (q - s) * rmin * 0.8; return side > y - 0.94 * H ? side : y - 0.94 * H; };
    // (how far the stones stand out of the heap under them, by `recess`: the more, the more each is a stone of its
    // own, and the more of it a coarse level loses)
    const proud = 0.12 + 0.3 * recess;
    kept = Math.max(1, Math.round((W * D * H) / (2 * cellS * cellS * cellS)));
    base = (x, y, z) => {
      // (under the stones, the heap itself, well inside them: it only stops the gaps between stones going through)
      const core = heap(x, y, z) + proud * cellS;
      if (core > 1.5 * cellS || core < -0.4 * cellS) return core * 0.8;
      let d = core;
      const gx = Math.floor(x / cellS), gy = Math.floor(y / cellS), gz = Math.floor(z / cellS);
      // (every stone near enough to matter: those of the place's own cell and the cells all round it)
      for (let c = 0; c < 27; c++) {
        const i = gx + (c % 3) - 1, j = gy + (Math.floor(c / 3) % 3) - 1, k = gz + Math.floor(c / 9) - 1, h = hash3(i, j, k, s2);
        const cx = (i + 0.5 + ((h & 255) / 255 - 0.5) * 0.5) * cellS, cy = (j + 0.5 + (((h >>> 8) & 255) / 255 - 0.5) * 0.5) * cellS, cz = (k + 0.5 + (((h >>> 16) & 255) / 255 - 0.5) * 0.5) * cellS;
        const ox = x - cx, oy = y - cy, oz = z - cz;
        if (ox * ox + oy * oy + oz * oz > 1.1 * cellS * cellS) continue;
        // (only stones whose middles are in the heap: none hangs in the air beside it)
        if (heap(cx, cy, cz) > -0.12 * cellS) continue;
        // (each turned its own way about the upright; a pillow is longer one way and flatter, a block near a cube)
        const turn = 6.2832 * ((h >>> 4 & 255) / 255), ct = cos(turn), st = sin(turn), rad = cellS * (0.5 + 0.12 * ((h >>> 24) / 255));
        const long = blocks ? 0.85 + 0.3 * ((h >>> 12 & 255) / 255) : 1.25, flat = blocks ? 0.7 + 0.3 * ((h >>> 20 & 255) / 255) : 0.72;
        const one = (lump((ox * ct + oz * st) / long, oy / flat, (oz * ct - ox * st) / (blocks ? 1 : 0.9), box) - rad) * (flat < 0.8 ? flat : 0.8);
        if (blocks) { if (one < d) d = one; } else d = smin(d, one, 0.16 * cellS);
      }
      return d * 0.85;
    };
    min = [-hx * 1.16, -under, -hz * 1.16]; max = [hx * 1.16, H, hz * 1.16];
  } else if (shape === 'tube') {
    // (the roof and walls of a passage running along z, open at both ends, the rock closing under its floor; inside,
    // shelves along the walls at the levels the lava stood at)
    const k = 0.5 + 0.38 * hole, a = hx * k, b = H * k, m = Math.min(hx, H), rs = gully * 0.7 * a;
    base = (x, y, z) => {
      const yy = y > 0 ? y : 0, eo = Math.sqrt((x * x) / (hx * hx) + (yy * yy) / (H * H)), outer = (eo - 1 - 0.07 * vnoise(x * f1, y * f1, z * f1 * 0.6, s1)) * m * 0.8;
      const shelf = 0.07 * (smooth(1 - abs(y - 0.28 * b) / (0.07 * b)) + 0.7 * smooth(1 - abs(y - 0.52 * b) / (0.05 * b)));
      const ei = Math.sqrt((x * x) / (a * a) + (yy * yy) / (b * b)) * (1 + shelf + 0.05 * vnoise(x * 0.9, y * 0.9, z * 0.5, s2)), through = (1 - ei) * Math.min(a, b) * 0.8;
      let cut = through < y + 0.12 ? through : y + 0.12;
      if (rs > 0.05) { const e = Math.sqrt(x * x + z * z) * (1 + 0.2 * vnoise(x * 1.3, 0.2, z * 1.3, s3)), sky = rs - e, open1 = sky < y - 0.5 * b ? sky : y - 0.5 * b; if (open1 > cut) cut = open1; }
      const d = smax(outer, cut, 0.1 * (m - Math.min(a, b)) + 0.03);
      return (d > abs(z) - hz ? d : abs(z) - hz) * 0.8;
    };
    sides.push([0, 0, 1]);
  } else if (shape === 'chimneys') {
    // (the tallest near the middle and the rest about it, on a mound of what fell from them; each is a stack of
    // lumps and flanges, a little crooked, leaning out from the middle, with a cup in its top where the water came out)
    const n = Math.max(1, Math.min(group < 2 ? 4 : group, 9)), lumpy = 0.1 + 0.3 * rough;
    const parts = Array.from({ length: n }, (_, i) => {
      const rad = i === 0 ? 0 : 0.6 * Math.sqrt(i / n), a = GOLDEN * i + 6 * lot(1), h = i === 0 ? H : H * (0.3 + 0.55 * lot(i + 3));
      return { x: hx * rad * cos(a), z: hz * rad * sin(a), h, r: rmin * (i === 0 ? 0.3 : 0.14 + 0.12 * lot(i + 20)) * (n === 1 ? 2.2 : 1), lx: i === 0 ? 0 : 0.22 * cos(a) * lot(i + 40), lz: i === 0 ? 0 : 0.22 * sin(a) * lot(i + 40) };
    });
    kept = n;
    const mh = 0.16 * H;
    base = (x, y, z, fine) => {
      const e = Math.sqrt((x * x) / (0.85 * hx * hx) + ((y > 0 ? y * y : 0)) / (mh * mh) + (z * z) / (0.85 * hz * hz));
      let d = (e - 1 - 0.12 * vnoise(x * f1, y * f1, z * f1, s1)) * Math.min(mh, rmin) * 0.8;
      for (let i = 0; i < n; i++) {
        const p = parts[i], up = y > 0 ? y : 0, t = up >= p.h ? 1 : up / p.h;
        const ox = x - p.x - p.lx * up - 0.3 * p.r * vnoise(1.7 + i, y / (2.5 * p.r), 0.3, s2), oz = z - p.z - p.lz * up - 0.3 * p.r * vnoise(4.1, y / (2.5 * p.r), 2.9 + i, s3), rr = Math.sqrt(ox * ox + oz * oz);
        // (lumps the size of the chimney itself, and flanges: thin shelves that stand out where the hot water ponded)
        const ring = vnoise(0.9 + i * 3.1, y / (0.9 * p.r), 5.5, s1), flange = ring > 0.45 ? (ring - 0.45) * 1.4 : 0;
        let s = p.r * (1 - (0.35 + 0.5 * taper) * t) * (1 + lumpy * (0.7 * vnoise(ox / p.r, y / (0.7 * p.r), oz / p.r, s2 + i) + flange));
        if (fine) s += 0.03 * rough * p.r * vnoise(x * 14, y * 14, z * 14, s3);
        const rt = p.r * (1 - (0.35 + 0.5 * taper)), cup = 0.6 * rt * (1 - (rr * rr) / (0.45 * rt * rt)), top = y - p.h + (cup > 0 ? cup : 0), side = (rr - s) * 0.75, one = side > top ? side : top;
        d = smin(d, one, 0.5 * p.r);
      }
      return d;
    };
    let far = Math.max(hx, hz);
    for (const p of parts) far = Math.max(far, Math.abs(p.x) + Math.abs(p.lx) * p.h + 2 * p.r, Math.abs(p.z) + Math.abs(p.lz) * p.h + 2 * p.r);
    min = [-far, -under, -far]; max = [far, H * 1.02, far];
  } else {
    // A stack: the default.
    const yn = Math.min(0.14 * H, 1.3);
    base = (x, y, z) => {
      const t = y <= 0 ? 0 : y >= H ? 1 : y / H, ox = x - lean * (y > 0 ? y : 0), q = Math.sqrt((ox * ox) / (hx * hx) + (z * z) / (hz * hz)), n = (y - yn) / yn;
      let s = 1 - taper * t * (0.6 + 0.4 * t);
      // (the notch the sea cuts at the foot of a stack, between the tides)
      if (undercut > 0 && n > -1 && n < 1) s -= 0.4 * undercut * (1 - n * n) * (1 - n * n);
      s *= 1 + 0.14 * vnoise(x * f1, y * f1 * 0.5, z * f1, s1);
      const side = (q - s) * rmin * 0.8, top = y - H * (1 - 0.06 * q * q) + 0.05 * H * (0.5 + 0.5 * vnoise(x * 2.3 / rmin, 0.7, z * 2.3 / rmin, s2));
      return smax(side, top, 0.04 + 0.2 * round * rmin);
    };
    min = [-hx * 1.16, -under, -hz * 1.16]; max = [hx * 1.16 + lean * H, H, hz * 1.16];
  }
  // (the broken faces and the lumps in an outline can stand a little outside the plain shape: the box allows for it)
  const more = 0.08 * rmin + 1.2 * scar * tilt + 0.05;
  min = [min[0] - more, min[1], min[2] - more]; max = [max[0] + more, hangs ? max[1] : max[1] + more, max[2] + more];
  const make = (fine: boolean): HeldField => {
    const field = ((x: number, y: number, z: number) => {
      const v = fabric(base(x, y, z, fine), x, y, z, fine, face);
      // (cut flat a little beyond `bury`: in the ground for a standing piece, in the roof for a hanging one)
      return hangs ? v : -under - y > v ? -under - y : v;
    }) as HeldField;
    field.hold = () => {};
    field.release = () => {};
    return field;
  };
  return {
    seed, shift: 0, bounds: { min, max }, kept, hangs, bedN, along: strike, sides,
    reach: Math.min(0.3, 0.45 * Math.min(JA, JB, 1.5 * B, rmin)),
    field: (o) => make(o.fine),
    block(x, y, z, out) {
      if (grown) { out[0] = Math.floor(y / 0.12); out[1] = x < 0 ? -1 : 0; out[2] = z < 0 ? -1 : 0; return; }
      place(x, y, z);
      out[0] = cell[0]; out[1] = one(1, cell[1], cell[0], cell[2]); out[2] = one(2, cell[2], cell[0], cell[1]);
    },
  };
}
