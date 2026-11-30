// Lichen as it grows on bare rock: crustose colonies, each a roughly round thallus that has grown outward from where
// it settled, until it met its neighbours along a dark line. In the maps only (colour, finish, and a little relief in
// the normal map); nothing of it is worked out at run time.
//
// - Where the colonies settled are the points of S. Worley, "A cellular texture basis function" (SIGGRAPH 1996):
//   space is cut into cells, each with one point a little off its middle. A colony is there or not by lot, the lot
//   weighed by how well lichen does at a place, and each has its own age, so its own radius (most young and small, a
//   few old and large). A place belongs to the colony whose edge is nearest, its distance from the colony's middle
//   less its radius (Worley's nearest-point measure with each point given a weight of its own): so a colony is round
//   where it borders bare rock, and where two have grown into one another they meet along a line that bends round the
//   smaller, as two thalli that grew at one rate and settled at different times do.
// - Several species, each colony one by lot: map lichen (yellow-green areoles on a black rim, as Rhizocarpon
//   geographicum), a pale grey crust with a whiter margin (as Lecanora), a chalky white (as Ochrolechia), orange (as
//   Xanthoria and Caloplaca, which want the nitrogen of bird droppings, so mostly on the highest parts of a rock where
//   birds perch), and a dark grey-green. The areoles (the little plates a crust is cracked into) are a finer set of
//   plain Worley cells. Large grey and orange colonies die back in their middles, leaving rings.
// - Where it grows: more on open faces and tops than in hollows (the bake's occlusion), little under overhangs, and
//   fading out near the ground line, where soil, splash and grazing keep rock bare. These are plain observation of
//   lichen on rock, not a model of its growth.
import { hash3, unit1, vnoise } from './noise';

/** One species: its body colour, its margin and its border line (linear light), its finish, whether its crust is
 * cracked into areoles, how lobed its edge is, and whether large colonies die back in the middle. */
interface Kind { body: number[]; rim: number[]; line: number[]; finish: number; areoles: boolean; lobe: number; ring: boolean }
const MAP: Kind = { body: [0.33, 0.4, 0.04], rim: [0.012, 0.012, 0.01], line: [0.01, 0.01, 0.009], finish: 0.9, areoles: true, lobe: 0, ring: false };
const GREY: Kind = { body: [0.3, 0.31, 0.28], rim: [0.46, 0.46, 0.43], line: [0.08, 0.08, 0.075], finish: 0.95, areoles: true, lobe: 0.05, ring: true };
const WHITE: Kind = { body: [0.46, 0.46, 0.42], rim: [0.56, 0.56, 0.52], line: [0.14, 0.14, 0.13], finish: 0.97, areoles: false, lobe: 0.05, ring: false };
const ORANGE: Kind = { body: [0.58, 0.18, 0.012], rim: [0.68, 0.28, 0.02], line: [0.15, 0.055, 0.01], finish: 0.9, areoles: false, lobe: 0.2, ring: true };
const DARK: Kind = { body: [0.07, 0.09, 0.055], rim: [0.035, 0.04, 0.03], line: [0.012, 0.012, 0.011], finish: 0.93, areoles: true, lobe: 0, ring: false };

/** Plain Worley cells (S. Worley, 1996), for the areoles: out[0] the distance to the nearest point, out[1] to the
 * second nearest, in cell units, from the 27 cells round the place. */
function cells(u: number, v: number, w: number, seed: number, out: Float64Array) {
  const iu = Math.floor(u), iv = Math.floor(v), iw = Math.floor(w);
  let d1 = 1e9, d2 = 1e9;
  for (let n = 0; n < 27; n++) {
    const i = iu + (n % 3) - 1, j = iv + (((n / 3) | 0) % 3) - 1, k = iw + ((n / 9) | 0) - 1, h = hash3(i, j, k, seed);
    const du = u - (i + 0.5 + ((h & 255) / 255 - 0.5) * 0.8), dv = v - (j + 0.5 + (((h >>> 8) & 255) / 255 - 0.5) * 0.8), dw = w - (k + 0.5 + (((h >>> 16) & 255) / 255 - 0.5) * 0.8), q = du * du + dv * dv + dw * dw;
    if (q < d1) { d2 = d1; d1 = q; } else if (q < d2) d2 = q;
  }
  out[0] = Math.sqrt(d1); out[1] = Math.sqrt(d2);
}

const smooth = (a: number, b: number, x: number) => { const t = (x - a) / (b - a), s = t <= 0 ? 0 : t >= 1 ? 1 : t; return s * s * (3 - 2 * s); };

export interface Lichen {
  /** Lays lichen over a colour (linear red, green, blue in rgb[0..2]) at a point whose outward direction has `ny` as
   * its upward part, and whose openness to the sky is `open` (1 open, toward 0 in a hollow). Returns how much of the
   * place it covers, 0 to 1, and writes the finish it wants into finish[0]. */
  paint(x: number, y: number, z: number, ny: number, open: number, rgb: Float64Array, finish: Float64Array): number;
  /** A little height (metres) for the normal map: a colony's crust stands a hair proud of the rock.
   * `ny` and `open` as for paint() (1 when not given), so the relief is only where the colour is. */
  relief(x: number, y: number, z: number, ny?: number, open?: number): number;
}

/** Lichen of an amount (0 to 1), its colonies about `size` metres apart (drawn no smaller than the maps can hold,
 * from `grain`, about two and a half texels), on a piece whose top is `top` metres above the ground line. */
export function createLichen(amount: number, size: number, seed: number, grain: number, top: number): Lichen {
  const c = Math.max(size, 7 * grain), lineW = Math.max(0.0035, 0.45 * grain), rimW = 2.2 * lineW, texel = grain / 2.5;
  const ca = Math.max(1.8 * grain, 0.12 * c), fade = Math.max(0.02, Math.min(0.4, 0.3 * top));
  const s1 = (seed ^ 0x7f4a7c15) | 0, s2 = (seed ^ 0x1b873593) | 0, s3 = (seed ^ 0x2c1b3c6d) | 0, s4 = (seed ^ 0x68e31da4) | 0;
  const fine = new Float64Array(2);
  // (where lichen does well, apart from which way the rock faces: in patches a few colonies across, and not low down)
  const ground = (x: number, y: number, z: number) => {
    if (y <= 0) return 0;
    const patch = 0.55 + 0.55 * vnoise(x * 0.16 / c, y * 0.16 / c, z * 0.16 / c, s3) + 0.25 * vnoise(x * 0.5 / c, y * 0.5 / c, z * 0.5 / c, s4);
    return amount * (0.3 + 1.3 * (patch < 0 ? 0 : patch > 1 ? 1 : patch)) * smooth(0, fade, y);
  };
  // (little under an overhang, a little more on what faces up, less in hollows)
  const suits = (ny: number, open: number) => (ny < 0 ? Math.max(0, 1 + 1.5 * ny) : 1 + 0.35 * ny) * smooth(0.45, 0.9, open);
  // The colony a place belongs to and where in it the place lies; null for bare rock. `does` is how well lichen does
  // there (0 to about 1.6): the share of cells with a colony, and how far the colonies have grown.
  const colony = (x: number, y: number, z: number, does: number) => {
    if (does <= 0.02) return null;
    // (the lattice is turned, so no rows of colonies run along the axes: the turn the crystals' cells have)
    const u = (0.6 * x + 0.64 * y + 0.48 * z) / c, v = (-0.8 * x + 0.48 * y + 0.36 * z) / c, w = (-0.6 * y + 0.8 * z) / c;
    // (the edges wander a little, so no colony is a true circle)
    const wobble = 1 + 0.08 * vnoise(x * 6 / c, y * 6 / c, z * 6 / c, s2) + 0.04 * vnoise(x * 17 / c, y * 17 / c, z * 17 / c, s4);
    const grow = 0.55 + 0.45 * Math.min(1, does), iu = Math.floor(u), iv = Math.floor(v), iw = Math.floor(w);
    let e1 = 1e9, e2 = 1e9, h1 = 0, r1 = 1, d1 = 0, y1 = 0;
    for (let n = 0; n < 27; n++) {
      const i = iu + (n % 3) - 1, j = iv + (((n / 3) | 0) % 3) - 1, k = iw + ((n / 9) | 0) - 1, h = hash3(i, j, k, s1);
      if ((h >>> 24) / 256 >= does) continue;
      const pu = i + 0.5 + ((h & 255) / 255 - 0.5) * 0.8, pv = j + 0.5 + (((h >>> 8) & 255) / 255 - 0.5) * 0.8, pw = k + 0.5 + (((h >>> 16) & 255) / 255 - 0.5) * 0.8;
      const du = u - pu, dv = v - pv, dw = w - pw, d = Math.sqrt(du * du + dv * dv + dw * dw);
      // (its age: most colonies young and small, a few old and large, up to about a cell's breadth, which is as far
      // as the cells read round the place reach for certain)
      const age = unit1(h | 0, s2), r = (0.28 + 0.72 * age * age) * grow * wobble, e = d - r;
      if (e < e1) { e2 = e1; e1 = e; h1 = h | 0; r1 = r; d1 = d; y1 = 0.64 * pu + 0.48 * pv - 0.6 * pw; } else if (e < e2) e2 = e;
    }
    if (e1 * c >= texel) return null;
    // (which species: orange mostly high up, where birds perch; the rest by lot)
    const perch = smooth(0.55 * top, 0.95 * top, y1 * c), pick = unit1(h1, s3), orange = 0.03 + 0.7 * perch, rest = 1 - orange;
    const kind = pick < orange ? ORANGE : pick < orange + rest * 0.34 ? MAP : pick < orange + rest * 0.64 ? GREY : pick < orange + rest * 0.74 ? WHITE : DARK;
    // (orange's foliose edge is lobed far more than a crust's)
    const lobes = kind.lobe ? kind.lobe * r1 * vnoise(x * 11 / c, y * 11 / c, z * 11 / c, s3) : 0;
    return { kind, edge: (lobes - e1) * c, meet: 0.5 * (e2 - e1) * c, inner: d1 / r1, reach: r1, u, v, w };
  };
  return {
    paint(x, y, z, ny, open, rgb, finish) {
      const at = colony(x, y, z, ground(x, y, z) * suits(ny, open));
      if (!at || at.edge <= -texel) return 0;
      const k = at.kind, border = Math.min(at.edge, at.meet);
      let share = 0.93 * smooth(-texel, texel, at.edge);
      // (large grey and orange colonies die back in the middle, leaving a ring)
      if (k.ring) share *= 1 - 0.55 * smooth(0.45, 0.1, at.inner) * smooth(0.35, 0.6, at.reach);
      // (the crust's own tone wanders a little)
      const tone = 0.85 + 0.3 * vnoise(x * 3 / c, y * 3 / c, z * 3 / c, s4), col = [k.body[0] * tone, k.body[1] * tone, k.body[2] * tone];
      const mix = (to: number[], t: number) => { for (let i = 0; i < 3; i++) col[i] += (to[i] - col[i]) * t; };
      if (k.areoles && border > lineW) {
        cells(at.u * c / ca, at.v * c / ca, at.w * c / ca, s2, fine);
        mix(k.line, 0.75 * smooth(0.45 * lineW, 0.2 * lineW, 0.5 * (fine[1] - fine[0]) * ca));
      }
      // (the growing margin, where it borders bare rock: paler in the greys, black in map lichen)
      if (at.edge < at.meet) mix(k.rim, smooth(lineW + rimW, lineW, at.edge));
      // (the line where two colonies meet, and the outermost edge, dark)
      mix(k.line, smooth(lineW, 0.35 * lineW, border));
      for (let i = 0; i < 3; i++) rgb[i] += (col[i] - rgb[i]) * share;
      finish[0] = k.finish;
      return share;
    },
    relief(x, y, z, ny = 1, open = 1) {
      const at = colony(x, y, z, ground(x, y, z) * suits(ny, open));
      if (!at || at.edge <= -texel) return 0;
      // (only the crust's own rise, eased over a few texels: sunk border lines a texel wide cost a third more of a
      // piece's file in its normal map than the whole of the lichen's colour, and show no better for it)
      return 0.3 * lineW * smooth(-texel, 3 * texel, at.edge);
    },
  };
}
