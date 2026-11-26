// Small shared pieces: vector helpers on plain tuples. Taken from Foliage's kit.ts (same author, MIT), without its
// plant parts.

export type V = [number, number, number];

// Sines, cosines and lengths made only from adding, multiplying, dividing and square roots, which every machine
// rounds the same way. JavaScript's own Math.sin, Math.cos, Math.tan and Math.hypot may differ in their last bit from
// one engine to the next, and a rock must be the same bytes in Node and in every browser.
const HALF_PI = 1.5707963267948966;
const sinNear = (r: number) => { const q = r * r; return r * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q * (1 / 362880 + q * (-1 / 39916800 + q * (1 / 6227020800 + q * (-1 / 1307674368000)))))))); };
const cosNear = (r: number) => { const q = r * r; return 1 + q * (-1 / 2 + q * (1 / 24 + q * (-1 / 720 + q * (1 / 40320 + q * (-1 / 3628800 + q * (1 / 479001600 + q * (-1 / 87178291200))))))); };
/** The sine of an angle in radians (by its Taylor series about the nearest quarter turn). */
export function sin(a: number): number { const k = Math.round(a / HALF_PI), r = a - k * HALF_PI, m = ((k % 4) + 4) % 4; return m === 0 ? sinNear(r) : m === 1 ? cosNear(r) : m === 2 ? -sinNear(r) : -cosNear(r); }
/** The cosine of an angle in radians. */
export const cos = (a: number) => sin(a + HALF_PI);
/** The length of (x, y, z). */
export const hyp = (x: number, y: number, z = 0) => Math.sqrt(x * x + y * y + z * z);
export const UP: V = [0, 1, 0];
export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V) => hyp(a[0], a[1], a[2]);
export const norm = (a: V, fallback: V = UP): V => { const l = len(a); return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : fallback; };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export const smooth = (e0: number, e1: number, x: number) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
export const RAD = Math.PI / 180;

/** v turned by angle a about the unit axis k (Rodrigues' rotation formula). */
export function rotate(v: V, k: V, a: number): V {
  const c = cos(a), s = sin(a), kv = cross(k, v), d = dot(k, v) * (1 - c);
  return [v[0] * c + kv[0] * s + k[0] * d, v[1] * c + kv[1] * s + k[1] * d, v[2] * c + kv[2] * s + k[2] * d];
}

/** The inverse of the 3 x 3 matrix whose rows are a, b, c (as rows), or null if they lie in one plane. */
export function inverseRows(a: V, b: V, c: V): [V, V, V] | null {
  const bc = cross(b, c), ca = cross(c, a), ab = cross(a, b), det = dot(a, bc);
  if (Math.abs(det) < 1e-12) return null;
  // (the columns of the inverse are the cross products over the determinant; returned as rows)
  return [[bc[0] / det, ca[0] / det, ab[0] / det], [bc[1] / det, ca[1] / det, ab[1] / det], [bc[2] / det, ca[2] / det, ab[2] / det]];
}
