// Worked stone: walls of cut blocks laid in courses. It is rock of another kind from the rest, shaped by a mason,
// but it is made the same way: a field over space, negative inside, cut into a closed mesh with baked maps.
//
// A wall is a core with a face of stones. Each course is a level band, its height a little its own; the stones of a
// course are cut along it at lengths of their own, and each course is slid along from the one below, so no upright
// joint runs through two courses (the "breaking of joint" every wall is built with, which the first cliffs here had
// by accident and were rightly called brickwork for). Each stone's face stands a finger forward or back of its
// neighbours; between stones the joint is raked back to the mortar, or with `open` at 1 is the deep dry joint of a
// wall laid without any. Stones missing from the face (`loss`) leave the core showing in a recess.
//
// One recipe gives a kit of pieces, all of the same stone, courses and thickness, so they stand together:
//   wall        a straight length
//   corner      two lengths meeting square
//   tower       a round tower's wall, hollow, with a crenellated top
//   battlement  a length with merlons and crenels along its top
//   slit        a length with an arrow slit, splayed wide on the inside
//   gate        a length with a round-headed gateway through it
// and by `shape` single pieces: a `ruin` (a length broken down to a ragged, stepped top), `steps`, `paving` (stones
// laid flat), a `bridge` (a wall thick enough to walk on, with a low arch under it), a `plinth` (a battered
// footing, for a wall standing on a crag) and a `crag-plinth` (a wall built on living rock: see below).
// The parts and their names are those of J. Ashurst and F. G. Dimes, "Conservation of Building and Decorative
// Stone" (1990), and of any builder's handbook; nothing here is taken from a drawing or a model.
//
// A crag plinth is two kinds of stone in one piece: the top of a crag, rock in place, and a wall built up from it.
// The rock is jointed into blocks along its length, each with a top of its own height and slope, so it rises and
// falls in steps under the wall; it is bedded (thin grooves along beds that dip a little), broken rough, and its
// faces spread outward as they go down, its shoulder falling away in front of and behind the wall. The wall's
// courses stay level: where the rock stands higher, a course's stones are scribed to it, their bottoms cut to the
// rock's shape and their ends cut short against a step, with a mortar joint following the rock; where a course is
// left only a sliver high over the rock it is filled with small levelling stones (pinnings), as builders do on an
// uneven footing. The top is a level course at `height`, so a plain wall of the same courses stands on it.

import { type V, RAD, cos, hyp, sin } from './kit';
import { type HeldField, createScars } from './mass';
import { unit1, unit3, vnoise } from './noise';
import type { Recipe } from './recipe';
import { type About, type Shade, createShade } from './surface';

/** A crag plinth's rock: which places are rock and which worked stone, how high the rock stands under the wall, and
 * what the colour needs to know of the rock (its beds and blocks). */
export interface Crag {
  isRock(x: number, y: number, z: number): boolean;
  top(x: number): number;
  about: About;
}

export interface Masonry {
  seed: number;
  shift: number;
  bounds: { min: V; max: V };
  /** How many courses stand above the ground. */
  kept: number;
  reach: number;
  field(o: { fine: boolean }): HeldField;
  block(x: number, y: number, z: number, out: Int32Array): void;
  /** A crag plinth only: its rock. */
  crag?: Crag;
}

/** A crag plinth's colour: the rock's below the join, in the rock's own colours and with bands along its beds, and
 * the worked stone's above; dark stains of water and lime run down the rock from the foot of the wall. */
export function createCragShade(r: Recipe, crag: Crag, wall: Shade, grain: number, top: number): Shade {
  const q = r.surface, rockRecipe: Recipe = { ...r, surface: { ...q, colour: q.rockColour ?? '#8a8478', colourDark: q.rockDark ?? '#4f4a42', bands: Math.max(0.45, q.bands) } };
  const rock = createShade(rockRecipe, crag.about, grain, top), stain = q.stain, s1 = (crag.about.seed ^ 0x2c1b3c6d) | 0, s2 = (crag.about.seed ^ 0x297a2d39) | 0;
  return (x, y, z, nx, ny, nz, out, open) => {
    if (!crag.isRock(x, y, z)) { wall(x, y, z, nx, ny, nz, out, open); return; }
    rock(x, y, z, nx, ny, nz, out, open);
    if (stain <= 0) return;
    // (the stains: strongest at the join and fading a metre and a half down, in streaks narrow across and long down)
    const below = crag.top(x) - y, fall = below < -0.05 ? 0 : below > 1.6 ? 0 : 1 - (below > 0 ? below : 0) / 1.6, steep = 1 - Math.min(1, abs(ny) * 1.4);
    if (fall <= 0 || steep <= 0) return;
    const streak = 0.65 * vnoise(x * 6.3 + 2 * nz, y * 0.35, z * 6.3 + 2 * nx, s1) + 0.35 * vnoise(x * 17, y * 0.9, z * 17, s2), w = stain * fall * steep * Math.min(1, Math.max(0, (streak + 0.1) * 2.2));
    for (let c = 0; c < 3; c++) out[c] *= 1 - 0.5 * w;
    out[3] = Math.min(1, out[3] + 0.05 * w);
  };
}

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const abs = (v: number) => (v < 0 ? -v : v);

export function createMasonry(r: Recipe, seed: number, piece: { name?: string; role?: string }): Masonry {
  const f = r.form, picked = f.shape ?? 'kit', shape = picked === 'kit' ? (piece.name ?? 'wall') : picked;
  const W = f.width, H = f.height, D = f.depth, hx = W / 2, hz = D / 2, under = f.bury + 0.05, batter = sin((f.batter ?? 0) * RAD) / cos((f.batter ?? 0) * RAD) + (shape === 'plinth' ? 0.22 : 0);
  const cH = r.fabric.beds, sL = r.fabric.jointA, vH = 0.6 * (r.fabric.bedVary ?? 0.2), vL = 0.6 * (r.fabric.jointVary ?? 0.4), open = r.weather.open ?? 0.5, round = r.weather.round ?? 0.3, rough = r.break.rough, loss = r.break.loss ?? 0;
  const s1 = (seed ^ 0x1b873593) | 0, s2 = (seed ^ 0x7ed55d16) | 0, s3 = (seed ^ 0x45d9f3b3) | 0, s4 = (seed ^ 0x2f8a6d15) | 0;
  // (the joint: half its width, and how far it is raked back; a dry wall's is wider and much deeper)
  const gap = 0.006 + 0.012 * open, rake = 0.012 + 0.05 * open * open, hollow = Math.min(0.4 * D, 0.22), stand = 0.012 + 0.02 * rough, scar = Math.max(0.12, 0.03 * Math.max(W, H, D), 0.5 * Math.min(cH, sL)), scars = createScars(s4), tilt = 0.35 * rough;
  const courseAt = (k: number) => (k + (unit1(k, s1) - 0.5) * vH) * cH;
  const stoneAt = (k: number, i: number) => (i + (unit3(i, k, 0, s2) - 0.5) * vL + 0.5 * (k & 1) + 0.3 * (unit1(k, s3) - 0.5)) * sL;
  const paving = shape === 'paving', tower = shape === 'tower', corner = shape === 'corner', steps = shape === 'steps';
  const crenels = tower || shape === 'battlement', merlon = Math.min(0.9, 0.3 * H), pitch = Math.max(1.2, 3 * sL);
  // A tower: the wall's mid line is a circle. Its length along is measured round it by a turn-like measure that
  // needs no arctangent (the stones come out a little unequal round the circle, as a mason's do).
  const Rout = hx, Rmid = Rout - hz, round4 = (x: number, z: number) => { const m = abs(x) + abs(z); if (m < 1e-9) return 0; const t = z / m; return x >= 0 ? (z >= 0 ? t : 4 + t) : 2 - t; };
  const around = Math.max(4, Math.round((6.2832 * Rout) / sL)) * sL;
  const n = steps ? Math.max(2, Math.round(H / cH)) : 0, tread = steps ? D / n : 0;
  const archA = shape === 'gate' ? Math.min(0.3 * W, 0.8 * H) : 0.36 * W, archH = shape === 'gate' ? Math.min(0.78 * H, H - 2.2 * cH) : Math.min(0.72 * H, H - 2 * cH), slitH = Math.min(1.5, 0.5 * H), slitY = 0.3 * H;
  // An arch is not cut through the courses but turned as a ring of wedge-shaped stones, the voussoirs, whose joints
  // run towards the arch's centre, with a keystone at the crown; the coursed wall is cut to meet the ring's outer
  // edge (the extrados), and a gateway's upright sides below the springing are jamb stones, long and short in turn,
  // laid in the wall's own courses (the parts as named by Ashurst and Dimes, 1990, above). A gateway's head is a half
  // circle about the springing's centre; a bridge's is a low oval about the foot of the opening, and its joints run
  // from that centre stretched by the oval's axes (near enough to square with the oval for a low arch).
  // The place round the ring is measured by the same turn-like measure as the tower's (across over the sum of across
  // and up), which needs no arctangent: equal steps of it give stones a little unequal, wider at the crown.
  // The distance to the oval's outer edge is the first-order estimate, the field over the length of its gradient
  // (G. Taubin, "Estimation of planar curves, surfaces and nonplanar space curves defined by implicit equations",
  // 1991); for the gateway's circle it is exact.
  const gate = shape === 'gate', arch = gate || shape === 'bridge';
  const ringAx = archA, ringAy = gate ? archA : archH, springY = gate ? archH - archA : 0;
  const ringT = Math.max(0.05, Math.min(1.25 * cH, 0.3 * Math.min(ringAx, ringAy), 0.75 * (H - archH)));
  const outA = ringAx + ringT, outB = ringAy + ringT;
  let ringN = Math.max(5, Math.round((1.5708 * (ringAx + ringAy + ringT)) / (0.9 * cH)));
  if ((ringN & 1) === 0) ringN++;
  const keyJ = (ringN - 1) >> 1;
  // (the distance from a place to the joint that runs out from the centre at a step `tb` of the turn-like measure)
  const toJoint = (x: number, y: number, tb: number) => { const dx = ringAx * tb, dy = ringAy * (1 - abs(tb)); return abs(x * dy - y * dx) / hyp(dx, dy); };
  // The crag under a crag plinth (see the head of this file). Its blocks are cut along x at about 1.7 m, a little
  // unequal. The crag's top rises and falls along the wall in broad swells about `rock`, and each block's top stands
  // a step above or below the swell and slopes its own way, gently uneven, kept a course and more under the wall's top. Its faces stand forward of the wall's by a hand to a foot (each block and
  // side its own) and spread outward a fifth of their fall; its shoulder falls away at about 30 degrees from the
  // wall's face, so no flat shelf is left beside the wall.
  const crag = shape === 'crag-plinth', s5 = (seed ^ 0x6c8e9cf5) | 0, s6 = (seed ^ 0x3ad2f1c7) | 0, vary = f.rockVary ?? 0.5;
  const rockLo = 0.2, rockHi = Math.max(rockLo + 0.1, H - 1.2 * cH), rockMid = Math.min(rockHi, Math.max(rockLo, f.rock ?? 1.2));
  const rockAmp = vary * Math.min(0.5 * (rockHi - rockLo), 1.2), rockL = W / Math.max(2, Math.round(W / 1.7)), rockBed = 0.42, dipT = 0.07, spread = 0.2, fall = 0.6;
  const scarR = 0.45, scarsR = createScars((seed ^ 0x0b4e2a91) | 0), tiltR = 0.3 + 0.4 * rough;
  const jointAt = (i: number) => (i + (unit1(i, s5) - 0.5) * 0.5) * rockL;
  const locate = (x: number) => { let i = Math.floor(x / rockL); while (x < jointAt(i)) i--; while (x >= jointAt(i + 1)) i++; return i; };
  // (the swell and the unevenness are the same for every block at one place along, so they are kept for the last place
  // asked: each reading of the field asks for three blocks there, twice)
  let swellX = NaN, swellV = 0;
  const topAt = (i: number, x: number) => {
    if (x !== swellX) { swellX = x; swellV = rockAmp * vnoise(x / 3, 0.3, 1.7, s5) + 0.08 * vary * vnoise(x / 0.6, 0.5, 0.7, s6); }
    const a = jointAt(i), b = jointAt(i + 1), t = rockMid + swellV + rockAmp * 0.35 * (2 * unit3(i, 0, 3, s5) - 1) + 0.5 * vary * (unit3(i, 0, 4, s5) - 0.5) * (x - 0.5 * (a + b));
    return t < rockLo ? rockLo : t > rockHi ? rockHi : t;
  };
  // (one block of the rock, as a distance: `full` with its faces and shoulder, or else only its top and ends, the
  // shape the wall's stones are scribed to)
  // (a corner rounded by `r`: the larger of two distances, but near where they meet the distance to a quarter circle)
  const rmax = (p: number, q: number, r: number) => (p > -r && q > -r ? hyp(p + r, q + r) - r : p > q ? p : q);
  const rockBlock = (i: number, x: number, y: number, z: number, full: boolean) => {
    const a = jointAt(i), b = jointAt(i + 1), t = topAt(i, x), side = abs(x - 0.5 * (a + b)) - 0.5 * (b - a), az = abs(z);
    const cap = rmax(side, y - t + (full && az > hz ? fall * (az - hz) : 0), 0.12);
    if (!full) return cap;
    // (inside the wall's thickness the face is a tenth of a metre and more away, so the block is there just as the
    // wall's stones are scribed to it, and no hollow is left between them)
    return rmax(cap, az - (hz + 0.1 + 0.25 * unit3(i, z > 0 ? 1 : 2, 5, s5) + spread * (t > y ? t - y : 0)), 0.1);
  };
  // (the beds: about `rockBed` apart, dipping gently along the crag and wavering; as a count up through them)
  const bedAt = (x: number, y: number, z: number) => (y + dipT * x + 0.12 * vnoise(x * 0.5, y * 0.3, z * 0.5, s5)) / rockBed;
  const rockUnder = (x: number, y: number) => { const i = locate(x); return Math.min(rockBlock(i - 1, x, y, 0, false), rockBlock(i, x, y, 0, false), rockBlock(i + 1, x, y, 0, false)); };
  const rockAt = (x: number, y: number, z: number) => {
    const i = locate(x);
    let d = Math.min(rockBlock(i - 1, x, y, z, true), rockBlock(i, x, y, z, true), rockBlock(i + 1, x, y, z, true));
    if (d < 0.6) {
      // (its weathering, only away from the wall, which stands on the rock's own top: grooves along the joints, grooves
      // of their own depth between the beds and the soft beds worn back, broad swells, the broken faces' scars, and a
      // finer unevenness)
      const fade = smooth((abs(z) - hz - 0.02) / 0.12);
      if (fade > 0) {
        const tb = bedAt(x, y, z), j = Math.floor(tb), fb = tb - j, toJoint = Math.min(x - jointAt(i), jointAt(i + 1) - x);
        const lower = unit1(j, s6), upper = unit1(j + 1, s6), soft = lower < 0.3 ? 0.06 * (1 - lower / 0.3) * 4 * fb * (1 - fb) : 0;
        const groove = (lower > 0.35 ? 0.045 * lower : 0) * (fb * rockBed < 0.05 ? 1 - (fb * rockBed) / 0.05 : 0) + (upper > 0.35 ? 0.045 * upper : 0) * ((1 - fb) * rockBed < 0.05 ? 1 - ((1 - fb) * rockBed) / 0.05 : 0);
        d += fade * (groove + soft + 0.05 * (toJoint < 0.1 ? 1 - toJoint / 0.1 : 0) + 0.12 * vnoise(x * 0.6, y * 0.6, z * 0.6, s5)
          + (0.3 + rough) * (0.04 * vnoise(x * 1.9, y * 1.9, z * 1.9, s6) + 0.5 * scarR * (scarsR(x / scarR, y / scarR, z / scarR, tiltR) + 0.02 * tiltR)));
      }
    }
    const end = abs(x) - hx;
    if (end > d) d = end;
    return -under - y > d ? -under - y : d;
  };
  const cellK = new Int32Array(2), near = new Float64Array(1);
  // Where a place is in the wall's own frame: `s` along it, `c` up through its courses, and `e` the plain wall's
  // distance at that place (negative inside).
  const frame = (x: number, y: number, z: number, out: Float64Array) => {
    if (paving) { out[0] = x; out[1] = z; const side = Math.max(abs(x) - hx, abs(z) - hz), d = y - H; out[2] = side > d ? side : d; return; }
    if (tower) { const rr = Math.sqrt(x * x + z * z); out[0] = (round4(x, z) / 4) * around; out[1] = y; const side = abs(rr - Rmid) - hz - batter * (y < H ? H - y : 0) * (rr > Rmid ? 1 : 0); out[2] = side > y - H ? side : y - H; return; }
    if (corner && z > hz) {
      // (the second arm runs along +z from the corner; its stones are counted along z)
      out[0] = z + 0.37 * sL; out[1] = y; const side = Math.max(abs(x) - hz, z - hx, -hz - z); out[2] = side > y - H ? side : y - H; return;
    }
    out[0] = x; out[1] = y;
    const thick = hz + batter * (y < H ? H - y : 0);
    let side = Math.max(corner ? Math.max(x - hx, -hz - x) : abs(x) - hx, z - thick, -hz - z);
    if (corner) { const arm = Math.max(abs(x) - hz, z - hx, -hz - z); if (arm < side) side = arm; }
    let top = y - H;
    if (steps) { const at = (z + hz) / tread, k = Math.floor(at), rise = smooth((at - k - 1) / 0.06 + 1); top = y - cH * (k + 1 + rise > n ? n : k + 1 + rise) * (H / (n * cH)); }
    out[2] = side > top ? side : top;
  };
  const fr = new Float64Array(3);
  const wall = (x: number, y: number, z: number) => {
    frame(x, y, z, fr);
    const s = fr[0], c = fr[1], e = fr[2];
    if (e > 0.4) return e * 0.8;
    let k = Math.floor(c / cH);
    if (c < courseAt(k)) k--; else if (c >= courseAt(k + 1)) k++;
    const c0 = courseAt(k), c1 = courseAt(k + 1);
    let i = Math.floor(s / sL - 0.5 * (k & 1));
    while (s < stoneAt(k, i)) i--;
    while (s >= stoneAt(k, i + 1)) i++;
    const a = stoneAt(k, i), b = stoneAt(k, i + 1);
    let dj = Math.min(s - a, b - s, c - c0, c1 - c);
    cellK[0] = k; cellK[1] = i;
    let lot = unit3(i, k, 1, s3), ringStone = false;
    if (arch) {
      // (the arch's own stones: a voussoir in the ring, a jamb stone below the springing, or else a wall stone whose
      // joint follows the ring's edge)
      const ax = abs(s), yy = c - springY;
      if (yy >= 0) {
        const q2 = hyp(s / outA, yy / outB), gq = hyp(s / (outA * outA), yy / (outB * outB));
        const dOut = gq > 1e-12 ? ((q2 - 1) * q2) / gq : -ringT;
        if (dOut < 0) {
          const u = s / ringAx, v = yy / ringAy, m = abs(u) + v, t = m > 1e-12 ? u / m : 0;
          let j = Math.floor((t + 1) * 0.5 * ringN);
          if (j < 0) j = 0; else if (j > ringN - 1) j = ringN - 1;
          const lo = toJoint(s, yy, -1 + (2 * j) / ringN), hi = toJoint(s, yy, -1 + (2 * (j + 1)) / ringN);
          dj = Math.min(-dOut, lo, hi);
          cellK[0] = 40000 + j; cellK[1] = j; ringStone = true;
          // (the keystone stands a finger proud of the rest)
          lot = j === keyJ ? -0.7 : unit3(j, 40000, 1, s3);
        } else {
          dj = Math.min(dj, dOut);
          if (gate) { const over = ax - (ringAx + ringT * (k & 1 ? 1.5 : 1)); dj = Math.min(dj, hyp(over > 0 ? over : 0, yy)); }
        }
      } else if (gate) {
        const jambW = ringAx + ringT * (k & 1 ? 1.5 : 1);
        if (ax < jambW) {
          dj = Math.min(jambW - ax, -yy, c - c0, c1 - c);
          cellK[0] = k; cellK[1] = 30000 + (s > 0 ? 1 : 0); ringStone = true;
          lot = unit3(30000 + (s > 0 ? 1 : 0), k, 1, s3);
        } else dj = Math.min(dj, ax - jambW);
      } else {
        // (below a bridge's springing the wall's courses run on, jointed under the ring and up its sides)
        dj = Math.min(dj, ax <= outA ? -yy : hyp(ax - outA, yy));
      }
    }
    if (crag) {
      // (a stone left only a sliver high over the rock is not one stone but small levelling stones side by side; and
      // every stone's bottom and ends are scribed to the rock, a mortar joint following it)
      const tm = topAt(locate(0.5 * (a + b)), 0.5 * (a + b));
      if (tm > c0 && c1 - tm < 0.45 * cH) {
        const m = Math.max(2, Math.round((b - a) / (0.3 * sL + 0.1))), pl = (b - a) / m;
        let p = Math.floor((s - a) / pl);
        if (p < 0) p = 0; else if (p > m - 1) p = m - 1;
        const pa = a + p * pl;
        dj = Math.min(s - pa, pa + pl - s, c - c0, c1 - c);
        cellK[0] = k; cellK[1] = 50000 + i * 16 + p;
        lot = 0.3 + 0.7 * unit3(p, i, k, s4);
      }
      const over = rockUnder(s, c);
      if (over < dj) dj = over;
    }
    near[0] = dj;
    const mid = 0.5 * (a + b);
    // A stone that is not there: above a ruin's broken top, or in a crenel between two merlons.
    let absent = false;
    if (shape === 'ruin') absent = c1 > H * (0.35 + 0.6 * (0.5 + 0.5 * vnoise(mid / (0.35 * W), 0.3, 1.1, s1)) + 0.1 * lot) && c0 > 0.2 * H;
    if (absent) return (dj + 0.01 > e ? dj + 0.01 : e) * 0.8;
    // (its face: forward or back of its neighbours by a finger, a little dished or bellied, and broken)
    let face = e + stand * lot + (tilt > 0 ? 0.5 * scar * (scars(x / scar, y / scar, z / scar, tilt) + 0.02 * tilt) : 0);
    const edge = gap - dj, soft = 0.01 + 0.05 * round * Math.min(cH, sL);
    const g = face > edge ? face - edge : edge - face;
    let stone = (face > edge ? face : edge) + (g < soft ? ((soft - g) * (soft - g)) / (4 * soft) : 0);
    // (a stone fallen from the face leaves a recess as deep as it was)
    if (!ringStone && unit3(i, k, 2, s3) < 0.5 * loss && c0 > 0.05) stone = e + hollow * smooth(dj / 0.04);
    const core = e + rake;
    let d = stone < core ? stone : core;
    if (crenels && y > H - merlon) {
      // (crenels: gaps along the top, each as wide as a third of a merlon and gap together)
      const at = s / pitch, t = at - Math.floor(at), into = Math.min(t - 0.62, 1 - t) * pitch, cut = into < y - (H - merlon) ? into : y - (H - merlon);
      if (cut > d) d = cut;
    }
    if (shape === 'slit') {
      // (an arrow slit: a hand wide outside, splayed to an arm's width within)
      const wide = 0.06 + 0.3 * ((hz - z) / D), cut = Math.min(wide - abs(x), y - slitY, slitY + slitH - y);
      if (cut > d) d = cut;
    }
    if (shape === 'gate' || shape === 'bridge') {
      // (the opening: upright sides and a half-round head for a gate, a low oval for a bridge)
      let cut: number;
      if (shape === 'gate') { const spring = archH - archA, yy = y > spring ? y - spring : 0; cut = archA - Math.sqrt(x * x + yy * yy); if (y + 0.1 < cut) cut = y + 0.1; }
      else { const yy = y > 0 ? y : 0, q = Math.sqrt((x * x) / (archA * archA) + (yy * yy) / (archH * archH)); cut = (1 - q) * Math.min(archA, archH) * 0.8; if (y + 0.1 < cut) cut = y + 0.1; }
      if (cut > d) d = cut;
    }
    return (-under - y > d ? -under - y : d) * 0.8;
  };
  // (a crag plinth: the wall and the rock it stands on, one solid)
  const make = (_fine: boolean): HeldField => {
    const field = (crag ? (x: number, y: number, z: number) => { const w = wall(x, y, z), k = rockAt(x, y, z) * 0.8; return w < k ? w : k; } : wall) as HeldField;
    field.hold = () => {};
    field.release = () => {};
    return field;
  };
  const extra = batter * (H + under) + 0.05;
  const bounds: { min: V; max: V } = tower ? { min: [-Rout - extra, -under, -Rout - extra], max: [Rout + extra, H, Rout + extra] }
    : corner ? { min: [-hz, -under, -hz], max: [hx, H, hx] } : { min: [-hx, -under, -hz], max: [hx, H, hz + extra] };
  // (the rock reaches further out than the wall, front and back: its furthest face, and the rough of its skin)
  if (crag) { const out = hz + 0.4 + spread * (rockHi + rockAmp + under) + 0.2; bounds.min[2] = -out; bounds.max[2] = out; }
  // (which is rock: the place is nearer inside the rock than inside the wall)
  const cragOf = (): Crag => ({
    isRock: (x, y, z) => rockAt(x, y, z) * 0.8 < wall(x, y, z),
    top: (x) => topAt(locate(x), x),
    about: {
      seed: s6, bedN: [-dipT / hyp(1, dipT), 1 / hyp(1, dipT), 0], along: [1 / hyp(1, dipT), dipT / hyp(1, dipT), 0],
      block(x, y, z, out) { out[0] = Math.floor(bedAt(x, y, z)); out[1] = 20000 + locate(x); out[2] = 0; },
    },
  });
  return {
    seed, shift: 0, bounds, kept: Math.max(1, Math.round((crag ? H - rockMid : H) / cH)), reach: Math.min(0.3, 0.4 * Math.min(cH, sL)),
    field: (o) => make(o.fine),
    block(x, y, z, out) { wall(x, y, z); out[0] = cellK[0]; out[1] = cellK[1]; out[2] = 0; },
    ...(crag ? { crag: cragOf() } : {}),
  };
}
