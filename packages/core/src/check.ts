// The checks a rock must pass: closed, facing out, its lower levels keeping its outline. Pure functions over the
// typed arrays, used by the tests and by the gate.
import { hyp, cos } from './kit';
import type { Level } from './build';

export interface Closed { ok: boolean; openEdges: number; sharedEdges: number; zeroTriangles: number; pinched: number; volume: number }

/**
 * Whether a level is a closed surface: every edge used by exactly two triangles, once in each direction; no
 * triangle without area; no vertex where two separate fans meet. Also its enclosed volume (positive when the faces
 * look outward), by the divergence theorem.
 */
export function closed(level: { positions: ArrayLike<number>; indices: ArrayLike<number>; weld: ArrayLike<number> }): Closed {
  const { positions: P, indices: I, weld: W } = level;
  let top = 0;
  for (let i = 0; i < W.length; i++) top = Math.max(top, W[i] + 1);
  const uses = new Map<number, number>();
  let zero = 0, volume = 0;
  const fan = new Int32Array(top);
  for (let t = 0; t < I.length; t += 3) {
    const a = W[I[t]], b = W[I[t + 1]], c = W[I[t + 2]];
    if (a === b || b === c || c === a) { zero++; continue; }
    const p = I[t] * 3, q = I[t + 1] * 3, r = I[t + 2] * 3;
    const ux = P[q] - P[p], uy = P[q + 1] - P[p + 1], uz = P[q + 2] - P[p + 2], vx = P[r] - P[p], vy = P[r + 1] - P[p + 1], vz = P[r + 2] - P[p + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (hyp(nx, ny, nz) < 1e-12) zero++;
    volume += (P[p] * nx + P[p + 1] * ny + P[p + 2] * nz) / 6;
    for (const [m, n] of [[a, b], [b, c], [c, a]]) uses.set(m * top + n, (uses.get(m * top + n) ?? 0) + 1);
    fan[a]++; fan[b]++; fan[c]++;
  }
  let open = 0, shared = 0;
  for (const [key, n] of uses) {
    const a = Math.floor(key / top), b = key % top;
    if (n > 1) shared++;
    if (!uses.has(b * top + a)) open++;
  }
  // (round a vertex of a closed surface there are as many edges leaving it as triangles; a pinch has the right
  // counts too, so walk the fan: it must come back to its start having passed every triangle)
  let pinched = 0;
  if (!open && !shared && !zero) {
    const next = new Map<number, number>(), first = new Int32Array(top).fill(-1);
    for (let t = 0; t < I.length; t += 3) {
      const v = [W[I[t]], W[I[t + 1]], W[I[t + 2]]];
      for (let c = 0; c < 3; c++) { next.set(v[c] * top + v[(c + 1) % 3], v[(c + 2) % 3]); if (first[v[c]] < 0) first[v[c]] = v[(c + 1) % 3]; }
    }
    for (let v = 0; v < top; v++) {
      if (!fan[v]) continue;
      let at = first[v], steps = 0;
      do { at = next.get(v * top + at) ?? -1; steps++; } while (at !== first[v] && at >= 0 && steps <= fan[v]);
      if (at !== first[v] || steps !== fan[v]) pinched++;
    }
  }
  return { ok: !open && !shared && !zero && !pinched && volume > 0, openEdges: open, sharedEdges: shared, zeroTriangles: zero, pinched, volume };
}

const DIRECTIONS: number[][] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1].map((v) => v / Math.sqrt(3)))];

/** A level's outline seen from direction d, as a filled picture of `n` x `n` cells over the given box. */
function outline(level: Pick<Level, 'positions' | 'indices'>, d: number[], centre: number[], radius: number, n: number): Uint8Array {
  const out = new Uint8Array(n * n), { positions: P, indices: I } = level;
  const up = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let rx = up[1] * d[2] - up[2] * d[1], ry = up[2] * d[0] - up[0] * d[2], rz = up[0] * d[1] - up[1] * d[0];
  const rl = hyp(rx, ry, rz);
  rx /= rl; ry /= rl; rz /= rl;
  const ux = d[1] * rz - d[2] * ry, uy = d[2] * rx - d[0] * rz, uz = d[0] * ry - d[1] * rx, k = n / (2 * radius);
  const sx = (v: number) => ((P[v * 3] - centre[0]) * rx + (P[v * 3 + 1] - centre[1]) * ry + (P[v * 3 + 2] - centre[2]) * rz + radius) * k;
  const sy = (v: number) => ((P[v * 3] - centre[0]) * ux + (P[v * 3 + 1] - centre[1]) * uy + (P[v * 3 + 2] - centre[2]) * uz + radius) * k;
  for (let t = 0; t < I.length; t += 3) {
    const x0 = sx(I[t]), y0 = sy(I[t]), x1 = sx(I[t + 1]), y1 = sy(I[t + 1]), x2 = sx(I[t + 2]), y2 = sy(I[t + 2]);
    const det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(det) < 1e-12) continue;
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2))), maxX = Math.min(n - 1, Math.floor(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2))), maxY = Math.min(n - 1, Math.floor(Math.max(y0, y1, y2)));
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const cx = x + 0.5, cy = y + 0.5, w1 = ((cx - x0) * (y2 - y0) - (x2 - x0) * (cy - y0)) / det, w2 = ((x1 - x0) * (cy - y0) - (cx - x0) * (y1 - y0)) / det;
      if (w1 >= 0 && w2 >= 0 && w1 + w2 <= 1) out[y * n + x] = 1;
    }
  }
  return out;
}

/**
 * How well a lower level keeps level 0's outline: seen from 14 directions (the six axes and the eight diagonals),
 * the area both cover over the area either covers; the least of the 14. 1 is the same outline.
 */
export function silhouette(full: Pick<Level, 'positions' | 'indices'>, lower: Pick<Level, 'positions' | 'indices'>, n = 128): number {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < full.positions.length; i++) { min[i % 3] = Math.min(min[i % 3], full.positions[i]); max[i % 3] = Math.max(max[i % 3], full.positions[i]); }
  const centre = [0, 1, 2].map((a) => (min[a] + max[a]) / 2), radius = 0.55 * hyp(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  let worst = 1;
  for (const d of DIRECTIONS) {
    const a = outline(full, d, centre, radius, n), b = outline(lower, d, centre, radius, n);
    let both = 0, either = 0;
    for (let i = 0; i < a.length; i++) { both += a[i] & b[i]; either += a[i] | b[i]; }
    worst = Math.min(worst, either ? both / either : 1);
  }
  return worst;
}

/** The share of a level's surface lying within `degrees` of one of the given plane directions (either way). */
export function flatShare(level: Pick<Level, 'positions' | 'indices'>, planes: readonly (readonly number[])[], degrees = 10): number {
  const { positions: P, indices: I } = level, limit = cos((degrees * Math.PI) / 180);
  let flat = 0, all = 0;
  for (let t = 0; t < I.length; t += 3) {
    const p = I[t] * 3, q = I[t + 1] * 3, r = I[t + 2] * 3;
    const ux = P[q] - P[p], uy = P[q + 1] - P[p + 1], uz = P[q + 2] - P[p + 2], vx = P[r] - P[p], vy = P[r + 1] - P[p + 1], vz = P[r + 2] - P[p + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = hyp(nx, ny, nz);
    if (!l) continue;
    all += l;
    if (planes.some((n) => Math.abs(nx * n[0] + ny * n[1] + nz * n[2]) / l >= limit)) flat += l;
  }
  return all ? flat / all : 0;
}
