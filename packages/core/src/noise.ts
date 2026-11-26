// Whole-number hashing and lattice noise. Everything here works on 32-bit whole numbers until the last step, so the
// same input gives the same bits on every machine (no sines, no float hashes).
//
// The hash is the 32-bit finaliser of MurmurHash3 (Austin Appleby, 2011, public domain) over the lattice point's
// three coordinates, each multiplied by a large odd constant. The noise is value noise on a cubic lattice with a
// smooth fade between lattice points, as in K. Perlin, "An image synthesizer" (SIGGRAPH 1985); the table look-up is
// the one of his "Improving noise" (SIGGRAPH 2002).

const mix = (h: number) => {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
};

/** A whole number in 0..2^32-1 from three whole numbers and a seed. */
export const hash3 = (x: number, y: number, z: number, seed: number) =>
  mix((Math.imul(x | 0, 0x8da6b343) ^ Math.imul(y | 0, 0xd8163841) ^ Math.imul(z | 0, 0xcb1ab31f) ^ seed) | 0);
/** A number in [0, 1) from one whole number and a seed. */
export const unit1 = (k: number, seed: number) => mix((Math.imul(k | 0, 0x9e3779b1) ^ seed) | 0) / 4294967296;
/** A number in [0, 1) from three whole numbers and a seed. */
export const unit3 = (x: number, y: number, z: number, seed: number) => hash3(x, y, z, seed) / 4294967296;

// The lattice's values come from two small tables made once from the hash above (a shuffled list of 0..255, after
// Perlin's permutation table, and 256 values), so a lattice point costs three look-ups. The seed moves the point
// about the tables. The pattern repeats every 256 lattice steps each way, far beyond any one rock.
const PERM = new Uint8Array(512), VALUE = new Float64Array(256);
{
  const order = Array.from({ length: 256 }, (_, i) => i);
  // (the shuffle of R. A. Fisher and F. Yates, 1938, in R. Durstenfeld's form, 1964)
  for (let i = 255; i > 0; i--) { const j = hash3(i, 7, 13, 0x2c1b3c6d) % (i + 1), t = order[i]; order[i] = order[j]; order[j] = t; }
  for (let i = 0; i < 512; i++) PERM[i] = order[i & 255];
  for (let i = 0; i < 256; i++) VALUE[i] = hash3(i, 3, 5, 0x297a2d39) / 2147483648 - 1;
}

/** Value noise at a point, about -1..1. */
export function vnoise(x: number, y: number, z: number, seed: number): number {
  const xf = Math.floor(x), yf = Math.floor(y), zf = Math.floor(z);
  let u = x - xf, v = y - yf, w = z - zf;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const xi = (xf + seed) & 255, yi = (yf + (seed >>> 8)) & 255, zi = (zf + (seed >>> 16)) & 255, turn = seed >>> 24;
  const a = PERM[xi] + yi, b = PERM[xi + 1] + yi, aa = PERM[a] + zi, ab = PERM[a + 1] + zi, ba = PERM[b] + zi, bb = PERM[b + 1] + zi;
  const at = (i: number) => VALUE[(PERM[i] + turn) & 255];
  const x00 = at(aa) + (at(ba) - at(aa)) * u, x10 = at(ab) + (at(bb) - at(ab)) * u;
  const x01 = at(aa + 1) + (at(ba + 1) - at(aa + 1)) * u, x11 = at(ab + 1) + (at(bb + 1) - at(ab + 1)) * u;
  const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
  return y0 + (y1 - y0) * w;
}
