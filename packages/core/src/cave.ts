// A cave piece: a length of passage with the rock round it. Where every other piece is rock seen from outside, this is
// rock seen from within: a thick shell about a hollow, closed like any other piece (its outside is in the hill and
// is never seen; its openings are flat rings made to stand against the next piece). The piece's origin is on the
// passage floor at the middle of its front opening; the passage runs back along -z; x is across it and y up.
//
// The passage is an arch: upright walls to a spring line three tenths of the way up, a rounded roof above, a floor
// that is nearly flat. Its width, its height and its line wander slowly along its length, the walls stand in and out
// by beds (a soft bed is eaten back into a ledge-roofed slot, as water does in bedded limestone), and the whole is
// rough at about arm's length. The maps add the small scallops that flowing water cuts in a passage wall
// (R. L. Curl, "Scallops and flutes", Transactions of the Cave Research Group of Great Britain, 1966, describes them
// and what sets their size).
//
// One recipe gives a set of pieces, all of one passage's width and height:
//   mouth       flares toward the open air, with rock standing wide round it
//   tunnel      a straight length
//   bend-left   a quarter turn to the left (as one walks in), and bend-right its mirror
//   fork        a straight length with a side passage leaving to the left
//   chamber     the passage swollen to about twice its width and height
//   pillar      a chamber with a column of rock left standing in it
//   rise        a length whose floor climbs half the passage's height (walked the other way, a descent)
//   squeeze     a length that narrows to a crawl in its middle
//   end         the passage closing in a rounded wall
// Every opening is the same plain arch, square to the passage there: all that wanders dies away toward an opening, so
// any piece meets any other. `ports` says where a piece's openings are and which way each looks.

import { unit1, vnoise } from './noise';
import type { HeldField } from './mass';
import type { Recipe } from './recipe';

type V = [number, number, number];
export type CaveRole = 'mouth' | 'tunnel' | 'bend-left' | 'bend-right' | 'fork' | 'chamber' | 'pillar' | 'rise' | 'squeeze' | 'end';
export const CAVE_ROLES: readonly CaveRole[] = ['mouth', 'tunnel', 'bend-left', 'bend-right', 'fork', 'chamber', 'pillar', 'rise', 'squeeze', 'end'];

/** An opening of a cave piece: the middle of its floor line in the piece's own space, and the way it looks out of
 * the piece, as a unit direction over the ground (x, z). The next piece's front opening goes here, looking back. */
export interface Port { x: number; y: number; z: number; out: [number, number] }

export interface Cave {
  seed: number;
  /** Always 0: a cave piece is not read from a place along a formation's face (see mass.ts). */
  shift: number;
  bounds: { min: V; max: V };
  /** Always 1: the piece is one body of rock. */
  kept: number;
  /** The furthest from the surface the field is true, metres. */
  reach: number;
  /** The piece's openings: the front one first (none for a mouth, whose front is the open air). */
  ports: Port[];
  /** The rock as a field. `fine` adds what only the maps can hold: the scallops on the walls. */
  field(o: { fine: boolean }): HeldField;
  /** Which bed a place is in, and which stretch of the passage: three whole numbers written to `out`, for the colour. */
  block(x: number, y: number, z: number, out: Int32Array): void;
}

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const QUARTER = 1.5707963267948966; // a quarter turn, radians: the length of a quarter circle of radius 1

export function createCave(r: Recipe, seed: number, piece: { at: number; role?: string }): Cave {
  const { form } = r, a = form.width / 2, H = form.height, L = form.depth, bury = form.bury, role = (piece.role ?? 'tunnel') as CaveRole;
  const beds = r.fabric.beds, recess = r.weather.recess, solution = r.weather.solution ?? 0, rough = r.break.rough;
  const mouth = role === 'mouth', end = role === 'end', bend = role === 'bend-left' || role === 'bend-right', fork = role === 'fork';
  const big = role === 'chamber' || role === 'pillar', rise = role === 'rise', squeeze = role === 'squeeze';
  // (a right bend is a left bend seen in a mirror: everything is worked out for the left one with x turned over)
  const flip = role === 'bend-right' ? -1 : 1;
  // The rock round the passage: thick enough to hold everything the walls can do; wider round a mouth and a chamber.
  const wall = Math.max(0.6, 0.18 * form.width), spring = 0.3;
  const halfX = (mouth ? 2.7 : big ? 3.75 : 2.05) * a + wall, climb = rise ? 0.5 * H : 0, top = (mouth ? 1.85 : big ? 2.45 : 1.4) * H + wall + climb;
  // (the rock under the floor goes a little below `bury`, so that what is built reaches it whatever the mesh's grid)
  const under = bury + 0.1;
  // A bend turns about a point a radius to its left; a fork's side passage leaves a little way in and turns likewise,
  // then runs straight out through the piece's left side.
  const R = bend ? 0.5 * L : 0.36 * L, lead = bend ? 0 : 0.1 * L;
  const xLo = bend ? -R : -halfX, xHi = halfX, zLo = bend ? -R - halfX : -L;
  const s1 = (seed ^ 0x1b873593) | 0, s2 = (seed ^ 0x7ed55d16) | 0, s3 = (seed ^ 0x45d9f3b3) | 0, s4 = (seed ^ 0x2b7e1516) | 0, s5 = (seed ^ 0x3c6ef372) | 0, s6 = (seed ^ 0x510e527f) | 0, s7 = (seed ^ 0x1f83d9ab) | 0;
  // (how soft each bed is, 0 to 1: most beds hard, a few soft, as in mass.ts)
  const soft = (i: number) => { const u = unit1(i, s3); return u > 0.7 ? (u - 0.7) / 0.3 : 0; };
  const closeFrom = L - wall - 1.3 * a > 0.25 * L ? L - wall - 1.3 * a : 0.25 * L, closeOver = L - wall - closeFrom;
  // (the column left standing in a pillared chamber: a little off the middle)
  const pillarX = 0.35 * a, pillarZ = -0.5 * L, pillarR = Math.max(0.5, 0.32 * a);

  const make = (fine: boolean): HeldField => {
    // The arch at one place along a passage. `side` is how far to the side of the passage's line the point is,
    // `lift` how far above its floor line there, `along` how far along the whole passage (for what wanders),
    // `free` how freely it may wander (0 at an opening), `wide` and `tall` the passage's size there in its own
    // widths and heights, `closing` 1 but toward a dead end. Returns how far outside the hollow the point is, metres
    // (negative within it).
    const arch = (x: number, y: number, z: number, side: number, lift: number, along: number, free: number, wide: number, tall: number, closing: number) => {
      const half = a * wide * (1 + free * 0.3 * vnoise(along / (0.8 * form.width), 1.7, 0.2, s2)), high = H * tall * (1 + free * 0.22 * vnoise(along / (0.9 * form.width), 0.9, 2.6, s4));
      // The walls stand in and out by beds: a soft bed is eaten back, with a rounded lip above and below; a slot is
      // deeper in one wall than the other, and comes and goes along the passage.
      const bed = Math.floor(y / beds), within = y / beds - bed, edge = within < 0.5 ? within : 1 - within, here = soft(bed), next = soft(within < 0.5 ? bed - 1 : bed + 1);
      const eaten = here + (next - here) * 0.5 * (1 - smooth(edge / 0.18));
      const slot = free * recess * 0.42 * a * eaten * (0.3 + 1.1 * (0.5 + vnoise(along / 2.3, bed * 1.3, side < 0 ? 4.1 : 9.7, s5)));
      // (and are rough at about arm's length; the maps add scallops a hand or two across where water has run)
      let lumps = free * a * (0.16 * vnoise(x / 1.5, y / 1.2, z / 1.7, s6) + 0.07 * vnoise(x / 0.55, y / 0.5, z / 0.6, s4)) + free * rough * 0.05 * vnoise(x / 0.25, y / 0.25, z / 0.25, s7);
      if (fine && solution > 0) { const c = 0.5 + vnoise(x / 0.14, y / 0.11, z / 0.2, s7); lumps += free * solution * 0.035 * (c < 0.5 ? c * c * 2 : 0.5 + (c - 0.5) * 0.4); }
      // (held inside the rock round it, whatever the walls do)
      const widest = halfX - 0.6 * wall, across = (half + slot + lumps < widest ? half + slot + lumps : widest) * closing, up = high * closing;
      if (!(across > 1e-6 && up > 1e-6)) return 1;
      const u = side / across, over = lift - spring * up, v = over > 0 ? over / ((1 - spring) * up) : 0, out = Math.sqrt(u * u + v * v);
      let hollow = (out - 1) * (across < (1 - spring) * up ? across : (1 - spring) * up);
      // (the floor: nearly flat, a little uneven, never below the floor line, so it meets the ground of whatever it is stood in)
      const floor = 0.03 + free * 0.035 * H * (1 + vnoise(x / 1.4, 0.5, z / 1.9, s2)) - lift;
      if (floor > hollow) hollow = floor;
      return hollow;
    };
    const field = ((px: number, y: number, z: number) => {
      const x = px * flip, into = -z;
      // (noise is read at the piece's own place along the cave, so that no two pieces wander alike)
      const nz = z - piece.at, nx = px;
      let hollow: number;
      if (bend) {
        // A quarter turn about (-R, 0): from the front opening at z = 0 round to the side opening at x = -R.
        const dx = x + R, dz = z, radial = Math.sqrt(dx * dx + dz * dz), turned = dx > 0 && dz < 0 ? -dz / (dx - dz) : dz >= 0 ? 0 : 1;
        // (everything that wanders dies away within 0.7 m of either opening's plane)
        const toFront = -z, toSide = x + R, free = smooth((toFront < toSide ? toFront : toSide) / 0.7);
        hollow = arch(nx, y, nz, radial - R, y, piece.at + turned * QUARTER * R, free, 1, 1, 1);
      } else {
        const toFront = mouth ? Infinity : into, toBack = end ? Infinity : L - into;
        const free = smooth((toFront < toBack ? toFront : toBack) / 0.7), t = into / L, swell = smooth(t / 0.32) * smooth((1 - t) / 0.32);
        let wide = 1, tall = 1, closing = 1, lift = y;
        if (big) { wide += 1.1 * swell; tall += 0.8 * swell; }
        if (squeeze) { wide -= 0.62 * swell; tall -= 0.48 * swell; }
        if (rise) lift = y - climb * smooth(t);
        // (a mouth flares toward the open air over its first two and a half metres)
        if (mouth && into < 2.5) { const f = 1 - (into < 0 ? 0 : into) / 2.5, grow = 1 + 0.32 * f * f; wide *= grow; tall *= grow; }
        // (an end closes: the passage narrows to nothing along a quarter circle, short of the piece's back)
        if (end && into > closeFrom) { const c = (into - closeFrom) / closeOver; closing = c >= 1 ? 0 : Math.sqrt(1 - c * c); }
        const line = free * 0.3 * a * vnoise((into + piece.at) / (1.3 * form.width), 0.31, 0.73, s1);
        hollow = arch(nx, y, nz, x - line, lift, into + piece.at, free, wide, tall, closing);
        if (fork) {
          // The side passage: straight in with the main one for a little, a quarter turn to the left, then straight
          // out through the piece's left side. It is one hollow with the main passage, the two joined by a rounded
          // edge, not a crease.
          const dx = x + R, dz = z + lead;
          let side: number, far: number;
          if (dz >= 0) { side = x; far = into; }
          else if (dx > 0) { side = Math.sqrt(dx * dx + dz * dz) - R; far = lead + (-dz / (dx - dz)) * QUARTER * R; }
          else { side = -(dz + R); far = lead + QUARTER * R - dx; }
          const toSide = x + halfX, branchFree = smooth((toSide < into ? toSide : into) / 0.7);
          const branch = arch(nx, y, nz, side, y, piece.at + 0.37 * L + far, branchFree, 1, 1, 1), gapTo = branch > hollow ? branch - hollow : hollow - branch, join = 0.5;
          // (and the rounding dies away toward every opening with the rest: an opening is the plain arch)
          hollow = (branch < hollow ? branch : hollow) - (free < branchFree ? free : branchFree) * (gapTo < join ? ((join - gapTo) * (join - gapTo)) / (4 * join) : 0);
          // (the rounding is for the walls: where the two floors meet it would sink the floor below its line)
          if (0.03 - y > hollow) hollow = 0.03 - y;
        }
        if (role === 'pillar') {
          // A column of rock left standing from floor to roof, waisted, a little out of true.
          const dx = x - pillarX - 0.25 * vnoise(y / 1.7, 0.4, 3.1, s6), dz = z - pillarZ - 0.25 * vnoise(y / 1.9, 2.2, 0.8, s1), up = y / (H * 1.8), waist = 2 * up - 1;
          const column = pillarR * (0.75 + 0.6 * waist * waist + 0.18 * vnoise(x / 0.7, y / 0.9, z / 0.7, s4)) - Math.sqrt(dx * dx + dz * dz);
          if (column > hollow) hollow = column;
        }
      }
      // The rock: everything within the piece's box that is not hollow. (A mouth's front is not sawn flat: it stands
      // in and out by half a metre or so, as a cliff's face does.)
      const front = mouth ? z + 0.45 + 0.9 * vnoise(x / 2.3, y / 2.1, 6.6, s1) * (0.4 + 0.6 * smooth((x < 0 ? -x : x) / (1.3 * a) - 0.6)) : z;
      let box = x - xHi;
      if (xLo - x > box) box = xLo - x;
      if (y - top > box) box = y - top;
      if (-under - y > box) box = -under - y;
      if (front > box) box = front;
      if (zLo - z > box) box = zLo - z;
      return -hollow > box ? -hollow : box;
    }) as HeldField;
    field.hold = () => {};
    field.release = () => {};
    return field;
  };
  // Where the openings are. (In the piece's own space, so a right bend's side opening is on its right.)
  const frontPort: Port = { x: 0, y: 0, z: 0, out: [0, 1] }, backPort: Port = { x: 0, y: climb, z: -L, out: [0, -1] };
  const ports: Port[] = mouth ? [backPort] : end ? [frontPort] : bend ? [frontPort, { x: -R * flip, y: 0, z: -R, out: [-flip, 0] }]
    : fork ? [frontPort, backPort, { x: -halfX, y: 0, z: -lead - R, out: [-1, 0] }] : [frontPort, backPort];
  const lo = flip > 0 ? xLo : -xHi, hi = flip > 0 ? xHi : -xLo;
  return {
    seed, shift: 0, kept: 1, reach: 0.3, ports,
    bounds: { min: [lo, -under, zLo], max: [hi, top, mouth ? 1 : 0] },
    field: (o) => make(o.fine),
    block(x, y, z, out) { out[0] = Math.floor(y / beds); out[1] = Math.floor((piece.at - z) / 4); out[2] = x < 0 ? -1 : 0; },
  };
}
