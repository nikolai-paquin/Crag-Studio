// Whole-number hashing and lattice noise. Everything here works on 32-bit whole numbers until the last step, so the
// same input gives the same bits on every machine (no sines, no float hashes).
//
// The hash is the 32-bit finaliser of MurmurHash3 (Austin Appleby, 2011, public domain) over the lattice point's
// three coordinates, each multiplied by a large odd constant. The noise is value noise on a cubic lattice with a
// smooth fade between lattice points, as in K. Perlin, "An image synthesizer" (SIGGRAPH 1985).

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

/** Value noise at a point, about -1..1. */
export function vnoise(x: number, y: number, z: number, seed: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const h = (i: number, j: number, k: number) => hash3(xi + i, yi + j, zi + k, seed);
  const x00 = h(0, 0, 0) + (h(1, 0, 0) - h(0, 0, 0)) * u, x10 = h(0, 1, 0) + (h(1, 1, 0) - h(0, 1, 0)) * u;
  const x01 = h(0, 0, 1) + (h(1, 0, 1) - h(0, 0, 1)) * u, x11 = h(0, 1, 1) + (h(1, 1, 1) - h(0, 1, 1)) * u;
  const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
  return (y0 + (y1 - y0) * w) / 2147483648 - 1;
}
