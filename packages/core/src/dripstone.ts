// Dripstone: the stone that grows in a cave where water drips. It is not broken rock: nothing here has beds, joints
// or blocks. Each form is a body of revolution about a line that leans a little, its width set by how far along it
// the point is, and ringed, because it grew a skin at a time and no two skins were quite alike.
//
// A recipe gives single growths, all from one base width and one height:
//   stalagmite   stands on the floor: broad at the foot, where the splash spreads, narrowing to a blunt top
//   stalactite   hangs from the roof: slimmer, tapering. Its origin is where it meets the roof, and it hangs below
//                that (y negative); a little of it goes up into the roof
//   column       the two grown together from floor to roof, narrowest part way up
// or, with `group` above 1, pieces of that many growths run together:
//   cluster      stalagmites of unequal height on one foot
//   fringe       stalactites of unequal length along a line in the roof
// (A cluster or a fringe is held to a block's budgets, not a boulder's, by the owner's word of 2026-11-28: with a
// boulder's 80 triangles at the coarsest level shared among several growths it could not keep its box within 2% or
// its volume within 5% of level 0's, at three seeds out of three. A block's coarsest level has 150.)
// A stalagmite is wider than the stalactite above it and blunt, a stalactite slim and pointed, because the drop falls
// from a point and splashes where it lands (the shapes, and why: C. A. Hill and P. Forti, "Cave Minerals of the
// World", second edition, 1997).
//
// Standing forms reach `bury` below the floor line; hanging forms reach `bury` above the roof line.

import { unit1, vnoise } from './noise';
import type { HeldField } from './mass';
import type { Recipe } from './recipe';

type V = [number, number, number];
export type DripRole = 'stalagmite' | 'stalactite' | 'column' | 'cluster' | 'fringe';
export const DRIP_ROLES: readonly DripRole[] = ['stalagmite', 'stalactite', 'column', 'cluster', 'fringe'];

export interface Dripstone {
  seed: number;
  /** Always 0 (see mass.ts). */
  shift: number;
  bounds: { min: V; max: V };
  /** How many growths the piece is made of. */
  kept: number;
  reach: number;
  /** True for a piece that hangs: its origin is on the roof line and its body below it. */
  hangs: boolean;
  field(o: { fine: boolean }): HeldField;
  block(x: number, y: number, z: number, out: Int32Array): void;
}

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/** One growth: where its foot is (x, z), its width at the foot and its length, metres, and a number of its own. */
interface Growth { x: number; z: number; base: number; length: number; key: number }

export function createDripstone(r: Recipe, seed: number, piece: { role?: string }): Dripstone {
  const role = (piece.role ?? 'stalagmite') as DripRole, b = r.form.width / 2, h = r.form.height, lumpy = r.break.rough;
  const hangs = role === 'stalactite' || role === 'fringe', column = role === 'column', group = Math.max(2, Math.min(4, Math.round(r.form.group ?? 4))), under = r.form.bury + 0.05;
  const s1 = (seed ^ 0x1b873593) | 0, s2 = (seed ^ 0x7ed55d16) | 0, s3 = (seed ^ 0x45d9f3b3) | 0;
  const growths: Growth[] = role === 'stalagmite' ? [{ x: 0, z: 0, base: b, length: h, key: 1 }]
    : role === 'stalactite' ? [{ x: 0, z: 0, base: 0.62 * b, length: 0.85 * h, key: 2 }]
    : column ? [{ x: 0, z: 0, base: 0.9 * b, length: 1.3 * h, key: 3 }]
    // (the tallest first, then others round it, each shorter and slimmer than the last)
    : role === 'cluster' ? [{ x: 0, z: 0, base: b, length: h, key: 4 }, { x: 1.45 * b, z: 0.5 * b, base: 0.7 * b, length: 0.58 * h, key: 5 }, { x: -1.15 * b, z: 1.1 * b, base: 0.62 * b, length: 0.42 * h, key: 6 }, { x: 0.25 * b, z: -1.5 * b, base: 0.56 * b, length: 0.3 * h, key: 7 }].slice(0, group)
    : [{ x: 0, z: -0.12 * b, base: 0.72 * b, length: 0.8 * h, key: 9 }, { x: -1.5 * b, z: 0.1 * b, base: 0.62 * b, length: 0.52 * h, key: 8 }, { x: 1.55 * b, z: 0.08 * b, base: 0.6 * b, length: 0.4 * h, key: 10 }, { x: 2.9 * b, z: -0.08 * b, base: 0.56 * b, length: 0.62 * h, key: 11 }].slice(0, group);
  // How far outside one growth a point is, metres (negative within it). `up` is the height along the growth from its
  // foot toward its tip (so for a hanging one it is measured downward from the roof).
  const growth = (g: Growth, x: number, up: number, z: number, fine: boolean) => {
    const t = up / g.length, lean = 0.1 * g.length * (unit1(g.key, s3) - 0.5), lean2 = 0.1 * g.length * (unit1(g.key + 40, s3) - 0.5);
    const dx = x - g.x - lean * (t < 0 ? 0 : t > 1 ? 1 : t) * t, dz = z - g.z - lean2 * (t < 0 ? 0 : t > 1 ? 1 : t) * t, round = Math.sqrt(dx * dx + dz * dz);
    let wide: number;
    if (column) {
      // (a column is narrowest part way up, nearer its top, and spreads into floor and roof)
      const w = 2 * t - 1.15, past = t < 0 ? -t : t > 1 ? t - 1 : 0;
      wide = 0.48 + 0.52 * w * w + 0.9 * past * (g.length / g.base < 4 ? 1 : 4 * g.base / g.length);
    // (in the floor or the roof it goes on as wide as it is where it meets them: a rim spreading there would be the
    // first thing a coarse level lost, and the piece's box would move)
    } else if (t <= 0) wide = hangs ? 1 : 1.3;
    // (a stalactite is a carrot; a stalagmite keeps its width longer, ends blunt, and spreads at its foot)
    // (neither ends in a needle: a tip finer than a coarse level can hold is lost from it, and the piece gets shorter)
    // (and each ends in a small flat, not a point: the coarsest level, simplified, carried a point on outward past
    // where it ended, and the piece came out a hand taller. A flat end is a face the simplifier keeps.)
    else { const s = 1 - 0.95 * (t < 1 ? t : 1); wide = hangs ? Math.sqrt(s) * (0.42 + 0.58 * s) : Math.sqrt(s) * (0.62 + 0.38 * s) + 0.3 * (1 - smooth(t / 0.2)); }
    // The rings: each skin a little thicker or thinner than the last, and a little off round.
    const rings = vnoise(up / (0.3 * g.base) + g.key * 7.1, 0.3, 0.9, s1), about = vnoise((dx / (round + 0.05 * g.base)) * 1.4 + g.key, up / (0.9 * g.base), (dz / (round + 0.05 * g.base)) * 1.4, s2);
    let skin = 1 + lumpy * (0.16 * rings + 0.16 * about);
    if (fine) skin += lumpy * 0.04 * vnoise(up / (0.07 * g.base), about * 3, g.key, s3);
    // (the factor allows for the side's slope: this is not a true distance, and must not be read as more than one)
    const side = (round - g.base * wide * skin) * 0.7, past = column ? -Infinity : up - g.length;
    return past > side ? past : side;
  };
  const xs = growths.map((g) => g.x), barMid = (Math.min(...xs) + Math.max(...xs)) / 2, barHalf = (Math.max(...xs) - Math.min(...xs)) / 2 + 0.3 * b;
  const make = (fine: boolean): HeldField => {
    const field = ((x: number, y: number, z: number) => {
      const up = hangs ? -y : y;
      let v = growth(growths[0], x, up, z, fine);
      for (let i = 1; i < growths.length; i++) {
        // (two growths run into each other in a rounded hollow, not a crease)
        const d = growth(growths[i], x, up, z, fine), gapTo = d > v ? d - v : v - d, join = 0.3 * b;
        v = (d < v ? d : v) - (gapTo < join ? ((join - gapTo) * (join - gapTo)) / (4 * join) : 0);
      }
      if (role === 'fringe') {
        // (a fringe's stalactites do not touch below the roof: they are one piece by a bar of stone joining their
        // roots within it, where it is never seen. Without it the piece is several solids, and only one is built.)
        const ax = x - barMid, az = z, bar = Math.max((ax < 0 ? -ax : ax) - barHalf, (az < 0 ? -az : az) - 0.45 * b, up);
        if (bar < v) v = bar;
      }
      // (cut flat a little beyond `bury`, in the floor for a standing piece, in the roof for a hanging one, both for a column)
      if (-under - up > v) v = -under - up;
      if (column && up - growths[0].length - under > v) v = up - growths[0].length - under;
      return v;
    }) as HeldField;
    field.hold = () => {};
    field.release = () => {};
    return field;
  };
  let reachX = 0, reachZ = 0, longest = 0;
  for (const g of growths) { const out = 1.6 * g.base + 0.12 * g.length; reachX = Math.max(reachX, Math.abs(g.x) + out); reachZ = Math.max(reachZ, Math.abs(g.z) + out); longest = Math.max(longest, g.length); }
  const far = longest + 0.05, near = column ? longest + under : far;
  return {
    seed, shift: 0, kept: growths.length, reach: Math.min(0.3, 0.4 * b), hangs,
    bounds: hangs ? { min: [-reachX, -far, -reachZ], max: [reachX, under, reachZ] } : { min: [-reachX, -under, -reachZ], max: [reachX, near, reachZ] },
    field: (o) => make(o.fine),
    // (rings a hand high for the colour's banding; and which growth)
    block(x, y, z, out) { out[0] = Math.floor(y / 0.12); out[1] = x < 0 ? -1 : 0; out[2] = z < 0 ? -1 : 0; },
  };
}
