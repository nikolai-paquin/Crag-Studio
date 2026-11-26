// From a closed mesh to one that can carry maps: triangles gathered into flat-ish charts, each laid on the picture
// by looking straight along one of the six axes, and the charts packed into a square.
//
// - J. Maillot, H. Yahia and A. Verroust, "Interactive texture mapping" (SIGGRAPH 1993): triangles are sorted by the
//   direction they face and neighbours facing the same way are joined into a chart. Rock is mostly flat faces, so
//   charts are few and lie almost undistorted.
// - Charts are packed in rows by height ("next-fit decreasing height": E. G. Coffman, M. R. Garey, D. S. Johnson and
//   R. E. Tarjan, "Performance bounds for level-oriented two-dimensional packing algorithms", 1980), at the largest
//   scale that fits, found by halving.
// - Where two triangles of a chart meet at more than 40 degrees their corner is split, so a sharp edge is shaded
//   sharp. Tangents follow the convention of M. Mikkelsen, "Simulation of wrinkled surfaces revisited" (2008), as
//   glTF asks: the tangent runs with u across the picture, the bitangent is normal x tangent and runs up it.
import { hyp, cos } from './kit';
import type { Solid } from './contour';

export interface Unwrapped {
  positions: Float32Array; normals: Float32Array; tangents: Float32Array; uvs: Float32Array; indices: Uint32Array;
  /** For each vertex, the vertex of the closed mesh it was split from. */
  weld: Uint32Array;
  charts: number;
  /** Pixels a metre on the map. */
  density: number;
}

// For a chart facing along +x, -x, +y, -y, +z, -z: the axes that run across (u) and down (v) its picture, chosen so
// that normal x u points up the picture (v is measured down it, as glTF does).
const U_AXIS = [2, 1, 0, 2, 1, 0], V_AXIS = [1, 2, 2, 0, 0, 1];
const CREASE = cos((40 * Math.PI) / 180);

/** Lays `mesh` out on a square map of `size` pixels, with `gutter` pixels kept clear round every chart. */
export function unwrap(mesh: Solid, size: number, gutter: number): Unwrapped {
  const P = mesh.positions, T = mesh.indices, nv = P.length / 3, nt = T.length / 3;
  const N = new Float64Array(nt * 3), area = new Float64Array(nt), facing = new Uint8Array(nt);
  for (let t = 0; t < nt; t++) {
    const a = T[t * 3] * 3, b = T[t * 3 + 1] * 3, c = T[t * 3 + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = hyp(x, y, z);
    area[t] = l / 2;
    N[t * 3] = l ? x / l : 0; N[t * 3 + 1] = l ? y / l : 1; N[t * 3 + 2] = l ? z / l : 0;
    const ax = Math.abs(N[t * 3]), ay = Math.abs(N[t * 3 + 1]), az = Math.abs(N[t * 3 + 2]);
    facing[t] = ax >= ay && ax >= az ? (N[t * 3] >= 0 ? 0 : 1) : ay >= az ? (N[t * 3 + 1] >= 0 ? 2 : 3) : N[t * 3 + 2] >= 0 ? 4 : 5;
  }
  // The triangle across each edge (in a closed mesh every edge a->b has its twin b->a).
  const across = new Int32Array(nt * 3).fill(-1), half = new Map<number, number>();
  for (let t = 0; t < nt; t++) for (let c = 0; c < 3; c++) half.set(T[t * 3 + c] * nv + T[t * 3 + (c + 1) % 3], t);
  for (let t = 0; t < nt; t++) for (let c = 0; c < 3; c++) across[t * 3 + c] = half.get(T[t * 3 + (c + 1) % 3] * nv + T[t * 3 + c]) ?? -1;

  // Charts: neighbours facing the same axis. A chart is laid out by looking straight along that axis, so it must
  // not pass under or over itself (a ledge under an overhang, joined round the side): each chart keeps a coarse
  // record of how deep it lies at each place, and a triangle that would lie at a place the chart already covers at
  // another depth is left for a chart of its own.
  let mean = 0;
  for (let t = 0; t < nt; t++) mean += area[t];
  const grid = 0.25 * Math.sqrt(mean / Math.max(1, nt)) || 1, apart = 2.5 * grid;
  const chart = new Int32Array(nt).fill(-1);
  let charts = 0;
  for (let s = 0; s < nt; s++) {
    if (chart[s] >= 0) continue;
    const f = facing[s], ua = U_AXIS[f], va = V_AXIS[f], da = f >> 1, depth = new Map<number, number>();
    const fits = (t: number, note: boolean) => {
      // (every cell of the record the triangle's picture touches, with the triangle's depth there)
      const p0 = T[t * 3] * 3, p1 = T[t * 3 + 1] * 3, p2 = T[t * 3 + 2] * 3;
      const u0 = P[p0 + ua] / grid, v0 = P[p0 + va] / grid, u1 = P[p1 + ua] / grid, v1 = P[p1 + va] / grid, u2 = P[p2 + ua] / grid, v2 = P[p2 + va] / grid;
      const det = (u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0);
      const iu0 = Math.floor(Math.min(u0, u1, u2)), iu1 = Math.floor(Math.max(u0, u1, u2)), iv0 = Math.floor(Math.min(v0, v1, v2)), iv1 = Math.floor(Math.max(v0, v1, v2));
      for (let iv = iv0; iv <= iv1; iv++) for (let iu = iu0; iu <= iu1; iu++) {
        let w1 = 1 / 3, w2 = 1 / 3;
        if (Math.abs(det) > 1e-12) {
          w1 = ((iu + 0.5 - u0) * (v2 - v0) - (u2 - u0) * (iv + 0.5 - v0)) / det; w2 = ((u1 - u0) * (iv + 0.5 - v0) - (iu + 0.5 - u0) * (v1 - v0)) / det;
          // (a cell whose middle lies well outside the triangle is not its own; one just outside is read at the edge)
          if (w1 < -0.5 || w2 < -0.5 || w1 + w2 > 1.5) continue;
          w1 = Math.min(1, Math.max(0, w1)); w2 = Math.min(1 - w1, Math.max(0, w2));
        }
        const d = P[p0 + da] * (1 - w1 - w2) + P[p1 + da] * w1 + P[p2 + da] * w2, key = iu * 73856093 + iv * 19349663, was = depth.get(key);
        if (was !== undefined && Math.abs(was - d) > apart) return false;
        if (note && was === undefined) depth.set(key, d);
      }
      return true;
    };
    const stack = [s];
    chart[s] = charts;
    fits(s, true);
    while (stack.length) {
      const t = stack.pop()!;
      for (let c = 0; c < 3; c++) {
        const o = across[t * 3 + c];
        if (o >= 0 && chart[o] < 0 && facing[o] === f && fits(o, false)) { fits(o, true); chart[o] = charts; stack.push(o); }
      }
    }
    charts++;
  }
  // Corners: two triangles' corners at a vertex are one if the triangles share an edge there, a chart, and nearly a direction.
  const parent = new Int32Array(nt * 3).map((_, i) => i);
  const find = (i: number) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const cornerOf = (t: number, v: number) => t * 3 + (T[t * 3] === v ? 0 : T[t * 3 + 1] === v ? 1 : 2);
  for (let t = 0; t < nt; t++) for (let c = 0; c < 3; c++) {
    const o = across[t * 3 + c];
    if (o < t || chart[o] !== chart[t] || N[t * 3] * N[o * 3] + N[t * 3 + 1] * N[o * 3 + 1] + N[t * 3 + 2] * N[o * 3 + 2] < CREASE) continue;
    const a = T[t * 3 + c], b = T[t * 3 + (c + 1) % 3];
    parent[find(cornerOf(o, a))] = find(t * 3 + c);
    parent[find(cornerOf(o, b))] = find(t * 3 + (c + 1) % 3);
  }
  const vertexOf = new Int32Array(nt * 3).fill(-1), weld: number[] = [], vchart: number[] = [], indices = new Uint32Array(nt * 3);
  for (let i = 0; i < nt * 3; i++) {
    const r = find(i);
    if (vertexOf[r] < 0) { vertexOf[r] = weld.length; weld.push(T[r]); vchart.push(chart[Math.floor(r / 3)]); }
    indices[i] = vertexOf[r];
  }
  const count = weld.length, normals = new Float32Array(count * 3), sum = new Float64Array(count * 3);
  for (let t = 0; t < nt; t++) for (let c = 0; c < 3; c++) { const v = indices[t * 3 + c]; for (let a = 0; a < 3; a++) sum[v * 3 + a] += N[t * 3 + a] * area[t]; }
  const positions = new Float32Array(count * 3), tangents = new Float32Array(count * 4), uvs = new Float32Array(count * 2);
  const face = new Uint8Array(charts);
  for (let t = 0; t < nt; t++) face[chart[t]] = facing[t];
  // Each chart's picture, in metres, and the box it fills.
  const lo = new Float64Array(charts * 2).fill(Infinity), hi = new Float64Array(charts * 2).fill(-Infinity), flat = new Float64Array(count * 2);
  for (let v = 0; v < count; v++) {
    const w = weld[v] * 3, c = vchart[v], f = face[c];
    let l = hyp(sum[v * 3], sum[v * 3 + 1], sum[v * 3 + 2]);
    if (!l) { sum[v * 3 + (f >> 1)] = f & 1 ? -1 : 1; l = 1; }
    const nx = sum[v * 3] / l, ny = sum[v * 3 + 1] / l, nz = sum[v * 3 + 2] / l;
    positions[v * 3] = P[w]; positions[v * 3 + 1] = P[w + 1]; positions[v * 3 + 2] = P[w + 2];
    normals[v * 3] = nx; normals[v * 3 + 1] = ny; normals[v * 3 + 2] = nz;
    // (the tangent: the chart's u axis, made square to the normal)
    const t = [0, 0, 0];
    t[U_AXIS[f]] = 1;
    const d = t[0] * nx + t[1] * ny + t[2] * nz;
    let tx = t[0] - nx * d, ty = t[1] - ny * d, tz = t[2] - nz * d;
    const tl = hyp(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    tangents[v * 4] = tx; tangents[v * 4 + 1] = ty; tangents[v * 4 + 2] = tz; tangents[v * 4 + 3] = 1;
    const u = P[w + U_AXIS[f]], vv = P[w + V_AXIS[f]];
    flat[v * 2] = u; flat[v * 2 + 1] = vv;
    lo[c * 2] = Math.min(lo[c * 2], u); lo[c * 2 + 1] = Math.min(lo[c * 2 + 1], vv); hi[c * 2] = Math.max(hi[c * 2], u); hi[c * 2 + 1] = Math.max(hi[c * 2 + 1], vv);
  }
  // Pack at the largest scale that fits: tallest charts first, in rows.
  const order = Array.from({ length: charts }, (_, i) => i).sort((a, b) => (hi[b * 2 + 1] - lo[b * 2 + 1]) - (hi[a * 2 + 1] - lo[a * 2 + 1]) || a - b);
  const px = new Int32Array(charts), py = new Int32Array(charts);
  const pack = (k: number) => {
    let x = 0, y = 0, row = 0;
    for (const c of order) {
      const w = Math.max(1, Math.ceil((hi[c * 2] - lo[c * 2]) * k)) + 2 * gutter, h = Math.max(1, Math.ceil((hi[c * 2 + 1] - lo[c * 2 + 1]) * k)) + 2 * gutter;
      if (w > size) return false;
      if (x + w > size) { x = 0; y += row; row = 0; }
      if (y + h > size) return false;
      px[c] = x; py[c] = y;
      x += w; row = Math.max(row, h);
    }
    return true;
  };
  let total = 0;
  for (let t = 0; t < nt; t++) total += area[t];
  let fits = 0, over = (size / Math.sqrt(total || 1)) * 2;
  for (let i = 0; i < 22; i++) { const mid = (fits + over) / 2; if (pack(mid)) fits = mid; else over = mid; }
  if (!pack(fits)) throw new Error('The charts do not fit the map.');
  for (let v = 0; v < count; v++) {
    const c = vchart[v];
    uvs[v * 2] = (px[c] + gutter + (flat[v * 2] - lo[c * 2]) * fits) / size;
    uvs[v * 2 + 1] = (py[c] + gutter + (flat[v * 2 + 1] - lo[c * 2 + 1]) * fits) / size;
  }
  return { positions, normals, tangents, uvs, indices, weld: Uint32Array.from(weld), charts, density: fits };
}
