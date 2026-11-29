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
// laid flat), a `bridge` (a wall thick enough to walk on, with a low arch under it) and a `plinth` (a battered
// footing, for a wall standing on a crag).
// The parts and their names are those of J. Ashurst and F. G. Dimes, "Conservation of Building and Decorative
// Stone" (1990), and of any builder's handbook; nothing here is taken from a drawing or a model.

import { type V, RAD, cos, sin } from './kit';
import { type HeldField, createScars } from './mass';
import { unit1, unit3, vnoise } from './noise';
import type { Recipe } from './recipe';

export interface Masonry {
  seed: number;
  shift: number;
  bounds: { min: V; max: V };
  /** How many courses stand above the ground. */
  kept: number;
  reach: number;
  field(o: { fine: boolean }): HeldField;
  block(x: number, y: number, z: number, out: Int32Array): void;
}

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const abs = (v: number) => (v < 0 ? -v : v);

export function createMasonry(r: Recipe, seed: number, piece: { name?: string; role?: string }): Masonry {
  const f = r.form, picked = f.shape ?? 'kit', shape = picked === 'kit' ? (piece.name ?? 'wall') : picked;
  const W = f.width, H = f.height, D = f.depth, hx = W / 2, hz = D / 2, under = f.bury + 0.05, batter = sin((f.batter ?? 0) * RAD) / cos((f.batter ?? 0) * RAD) + (shape === 'plinth' ? 0.22 : 0);
  const cH = r.fabric.beds, sL = r.fabric.jointA, vH = 0.6 * (r.fabric.bedVary ?? 0.2), vL = 0.6 * (r.fabric.jointVary ?? 0.4), open = r.weather.open ?? 0.5, round = r.weather.round ?? 0.3, rough = r.break.rough, loss = r.break.loss ?? 0;
  const s1 = (seed ^ 0x1b873593) | 0, s2 = (seed ^ 0x7ed55d16) | 0, s3 = (seed ^ 0x45d9f3b3) | 0, s4 = (seed ^ 0x2f8a6d15) | 0;
  // (the joint: half its width, and how far it is raked back; a dry wall's is wider and much deeper)
  const gap = 0.006 + 0.012 * open, rake = 0.012 + 0.05 * open * open, hollow = Math.min(0.4 * D, 0.22), stand = 0.012 + 0.02 * rough, scar = Math.max(0.04, 0.5 * Math.min(cH, sL)), scars = createScars(s4), tilt = 0.35 * rough;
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
  const make = (fine: boolean): HeldField => {
    const field = ((x: number, y: number, z: number) => {
      frame(x, y, z, fr);
      const s = fr[0], c = fr[1], e = fr[2];
      if (e > 0.4) return e * 0.8;
      let k = Math.floor(c / cH);
      if (c < courseAt(k)) k--; else if (c >= courseAt(k + 1)) k++;
      const c0 = courseAt(k), c1 = courseAt(k + 1);
      let i = Math.floor(s / sL - 0.5 * (k & 1));
      while (s < stoneAt(k, i)) i--;
      while (s >= stoneAt(k, i + 1)) i++;
      const a = stoneAt(k, i), b = stoneAt(k, i + 1), dj = Math.min(s - a, b - s, c - c0, c1 - c);
      cellK[0] = k; cellK[1] = i; near[0] = dj;
      const lot = unit3(i, k, 1, s3), mid = 0.5 * (a + b);
      // A stone that is not there: above a ruin's broken top, or in a crenel between two merlons.
      let absent = false;
      if (shape === 'ruin') absent = c1 > H * (0.35 + 0.6 * (0.5 + 0.5 * vnoise(mid / (0.35 * W), 0.3, 1.1, s1)) + 0.1 * lot) && c0 > 0.2 * H;
      if (absent) return (dj + 0.01 > e ? dj + 0.01 : e) * 0.8;
      // (its face: forward or back of its neighbours by a finger, a little dished or bellied, and broken)
      let face = e + stand * lot + (tilt > 0 ? 0.5 * scar * (scars(x / scar, y / scar, z / scar, tilt) + 0.02 * tilt) : 0);
      if (fine) face += 0.004 * rough * vnoise(x * 31, y * 31, z * 31, s2);
      const edge = gap - dj, soft = 0.01 + 0.05 * round * Math.min(cH, sL);
      const g = face > edge ? face - edge : edge - face;
      let stone = (face > edge ? face : edge) + (g < soft ? ((soft - g) * (soft - g)) / (4 * soft) : 0);
      // (a stone fallen from the face leaves a recess as deep as it was)
      if (unit3(i, k, 2, s3) < 0.5 * loss && c0 > 0.05) stone = e + hollow * smooth(dj / 0.04);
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
    }) as HeldField;
    field.hold = () => {};
    field.release = () => {};
    return field;
  };
  const extra = batter * (H + under) + 0.05;
  const bounds: { min: V; max: V } = tower ? { min: [-Rout - extra, -under, -Rout - extra], max: [Rout + extra, H, Rout + extra] }
    : corner ? { min: [-hz, -under, -hz], max: [hx, H, hx] } : { min: [-hx, -under, -hz], max: [hx, H, hz + extra] };
  const probe = make(false);
  return {
    seed, shift: 0, bounds, kept: Math.max(1, Math.round(H / cH)), reach: Math.min(0.3, 0.4 * Math.min(cH, sL)),
    field: (o) => make(o.fine),
    block(x, y, z, out) { probe(x, y, z); out[0] = cellK[0]; out[1] = cellK[1]; out[2] = 0; },
  };
}
