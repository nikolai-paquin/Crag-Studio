// From a field to a closed mesh. The field is sampled at the corners of a grid of cubes; every cube the surface
// passes through gets a vertex, placed where the surface's planes meet, so flat faces stay flat and edges stay sharp
// (marching cubes would bevel them).
//
// - T. Ju, F. Losasso, S. Schaefer and J. Warren, "Dual contouring of Hermite data" (SIGGRAPH 2002): where the
//   surface crosses a cube's edge, the crossing point and the surface's direction there are kept, and the cube's
//   vertex is the point closest to all those planes (a least-squares problem, solved here through the eigenvectors
//   of its 3 x 3 matrix, with the weak directions left at the crossings' mean, as the paper does, after
//   P. Lindstrom, "Out-of-core simplification of large polygonal models", SIGGRAPH 2000).
// - G. M. Nielson, "Dual marching cubes" (IEEE Visualization 2004), and S. Schaefer, T. Ju and J. Warren, "Manifold
//   dual contouring" (IEEE TVCG, 2007): a cube crossed by two separate sheets of surface gets a vertex for each, so
//   two sheets never share a vertex and every edge of the mesh has exactly two triangles.
// - Where two sheets of surface touch along an edge or at a point (two blocks meeting corner to corner, a groove
//   closing to nothing), the mesh there is parted: the vertex is given once to each sheet, so every edge again has
//   exactly two triangles (A. Guéziec, G. Taubin, F. Lazarus and B. Horn, "Cutting and stitching: converting sets of
//   polygons to manifold surfaces", IEEE TVCG, 2001).
// - The eigenvectors by Jacobi's rotations (C. G. J. Jacobi, 1846), the standard method for small symmetric matrices.
import { hyp } from './kit';
import type { Field } from './mass';

export interface Solid { positions: Float64Array; indices: Uint32Array }

// A cube's corners are numbered by three bits (x, y, z). Its 12 edges: edge a*4 + o1 + 2*o2 runs along axis a from
// the corner offset by o1 along axis (a+1)%3 and o2 along axis (a+2)%3.
const EDGE_A: number[] = [], EDGE_B: number[] = [];
for (let a = 0; a < 3; a++) for (let o = 0; o < 4; o++) {
  const c = ((o & 1) << ((a + 1) % 3)) | ((o >> 1) << ((a + 2) % 3));
  EDGE_A.push(c); EDGE_B.push(c | (1 << a));
}
// Its 6 faces: for each, the four corners in order round the face and the edge between each corner and the next.
const FACE_CORNERS: number[][] = [], FACE_EDGES: number[][] = [];
for (let a = 0; a < 3; a++) for (let s = 0; s < 2; s++) {
  const u = (a + 1) % 3, v = (a + 2) % 3, c = (i: number, j: number) => (s << a) | (i << u) | (j << v);
  FACE_CORNERS.push([c(0, 0), c(1, 0), c(1, 1), c(0, 1)]);
  FACE_EDGES.push([u * 4 + 0 + 2 * s, v * 4 + s + 2, u * 4 + 1 + 2 * s, v * 4 + s]);
}

/** Eigenvalues (into w) and eigenvectors (columns of v, row-major) of a symmetric 3 x 3 matrix [a00, a01, a02, a11, a12, a22]. */
function eigen(m: number[], w: number[], v: number[]) {
  const a = [m[0], m[1], m[2], m[1], m[3], m[4], m[2], m[4], m[5]];
  v[0] = v[4] = v[8] = 1; v[1] = v[2] = v[3] = v[5] = v[6] = v[7] = 0;
  for (let sweep = 0; sweep < 12; sweep++) {
    if (Math.abs(a[1]) + Math.abs(a[2]) + Math.abs(a[5]) < 1e-18) break;
    for (let p = 0; p < 2; p++) for (let q = p + 1; q < 3; q++) {
      const apq = a[p * 3 + q];
      if (Math.abs(apq) < 1e-300) continue;
      const theta = (a[q * 3 + q] - a[p * 3 + p]) / (2 * apq), t = (theta >= 0 ? 1 : -1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 3; k++) { const kp = a[k * 3 + p], kq = a[k * 3 + q]; a[k * 3 + p] = c * kp - s * kq; a[k * 3 + q] = s * kp + c * kq; }
      for (let k = 0; k < 3; k++) { const pk = a[p * 3 + k], qk = a[q * 3 + k]; a[p * 3 + k] = c * pk - s * qk; a[q * 3 + k] = s * pk + c * qk; }
      for (let k = 0; k < 3; k++) { const kp = v[k * 3 + p], kq = v[k * 3 + q]; v[k * 3 + p] = c * kp - s * kq; v[k * 3 + q] = s * kp + c * kq; }
    }
  }
  w[0] = a[0]; w[1] = a[4]; w[2] = a[8];
}

/**
 * The surface of `field` inside the box from `min` to `max`, on a grid of cubes of side `h`, as one closed mesh
 * (the largest, if the field has loose bits). The box must hold the whole surface with a cube to spare.
 */
export function contour(field: Field, min: readonly number[], max: readonly number[], h: number): Solid {
  const nx = Math.max(2, Math.ceil((max[0] - min[0]) / h)), ny = Math.max(2, Math.ceil((max[1] - min[1]) / h)), nz = Math.max(2, Math.ceil((max[2] - min[2]) / h));
  const sx = nx + 1, sy = ny + 1, sxy = sx * sy;
  const val = new Float32Array(sx * sy * (nz + 1));
  for (let z = 0, i = 0; z <= nz; z++) for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) val[i++] = field(min[0] + x * h, min[1] + y * h, min[2] + z * h);

  // Crossed grid edges, each with its crossing point, the surface's direction there, and the four cubes' vertices round it.
  const slotOf = new Map<number, number>();
  const hp: number[] = [], hn: number[] = [], ev: number[] = [], ekey: number[] = [];
  const eps = h * 0.01;
  const crossing = (corner: number, a: number): number => {
    const key = corner * 3 + a;
    let s = slotOf.get(key);
    if (s !== undefined) return s;
    s = ekey.length;
    slotOf.set(key, s);
    ekey.push(key);
    const cx = corner % sx, cy = Math.floor(corner / sx) % sy, cz = Math.floor(corner / sxy);
    const p = [min[0] + cx * h, min[1] + cy * h, min[2] + cz * h];
    const inside = val[corner] < 0;
    let lo = 0, hi = 1;
    for (let i = 0; i < 6; i++) {
      const mid = (lo + hi) / 2;
      p[a] += mid * h;
      const f = field(p[0], p[1], p[2]) < 0;
      p[a] -= mid * h;
      if (f === inside) lo = mid; else hi = mid;
    }
    p[a] += ((lo + hi) / 2) * h;
    let gx = field(p[0] + eps, p[1], p[2]) - field(p[0] - eps, p[1], p[2]), gy = field(p[0], p[1] + eps, p[2]) - field(p[0], p[1] - eps, p[2]), gz = field(p[0], p[1], p[2] + eps) - field(p[0], p[1], p[2] - eps);
    const l = hyp(gx, gy, gz);
    if (l > 1e-12) { gx /= l; gy /= l; gz /= l; } else { gx = gy = gz = 0; (a === 0 ? (gx = inside ? 1 : -1) : a === 1 ? (gy = inside ? 1 : -1) : (gz = inside ? 1 : -1)); }
    hp.push(p[0], p[1], p[2]); hn.push(gx, gy, gz); ev.push(-1, -1, -1, -1);
    return s;
  };

  const verts: number[] = [];
  const parent = new Int8Array(12), slot = new Int32Array(12), w = [0, 0, 0], vec = new Array<number>(9).fill(0), ata = new Array<number>(6).fill(0);
  const find = (e: number): number => { while (parent[e] !== e) e = parent[e]; return e; };
  const cornerOff = [0, 1, sx, sx + 1, sxy, sxy + 1, sxy + sx, sxy + sx + 1];
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const base = x + sx * y + sxy * z;
    let mask = 0;
    for (let c = 0; c < 8; c++) if (val[base + cornerOff[c]] < 0) mask |= 1 << c;
    if (mask === 0 || mask === 255) continue;
    for (let e = 0; e < 12; e++) { parent[e] = e; slot[e] = ((mask >> EDGE_A[e]) & 1) !== ((mask >> EDGE_B[e]) & 1) ? crossing(base + cornerOff[EDGE_A[e]], e >> 2) : -1; }
    // Join the crossed edges into sheets, face by face. A face with all four edges crossed has two rock corners on a
    // diagonal: each is cut off by its own line (a rule read from the face alone, so both cubes sharing it agree).
    for (let f = 0; f < 6; f++) {
      const C = FACE_CORNERS[f], E = FACE_EDGES[f];
      const in0 = (mask >> C[0]) & 1, in1 = (mask >> C[1]) & 1, in2 = (mask >> C[2]) & 1, in3 = (mask >> C[3]) & 1;
      const x0 = in0 !== in1, x1 = in1 !== in2, x2 = in2 !== in3, x3 = in3 !== in0, n = +x0 + +x1 + +x2 + +x3;
      if (n === 4) {
        if (in0) { parent[find(E[3])] = find(E[0]); parent[find(E[1])] = find(E[2]); } else { parent[find(E[0])] = find(E[1]); parent[find(E[2])] = find(E[3]); }
      } else if (n === 2) {
        const a = x0 ? E[0] : x1 ? E[1] : E[2], b = x3 ? E[3] : x2 ? E[2] : E[1];
        parent[find(a)] = find(b);
      }
    }
    for (let root = 0; root < 12; root++) {
      if (slot[root] < 0 || find(root) !== root) continue;
      // One sheet: its vertex is the point nearest all its crossings' planes.
      let mx = 0, my = 0, mz = 0, n = 0;
      for (let e = 0; e < 12; e++) if (slot[e] >= 0 && find(e) === root) { const s = slot[e] * 3; mx += hp[s]; my += hp[s + 1]; mz += hp[s + 2]; n++; }
      mx /= n; my /= n; mz /= n;
      ata.fill(0);
      let bx = 0, by = 0, bz = 0;
      for (let e = 0; e < 12; e++) if (slot[e] >= 0 && find(e) === root) {
        const s = slot[e] * 3, a = hn[s], b = hn[s + 1], c = hn[s + 2], d = a * (hp[s] - mx) + b * (hp[s + 1] - my) + c * (hp[s + 2] - mz);
        ata[0] += a * a; ata[1] += a * b; ata[2] += a * c; ata[3] += b * b; ata[4] += b * c; ata[5] += c * c;
        bx += a * d; by += b * d; bz += c * d;
      }
      eigen(ata, w, vec);
      const top = Math.max(w[0], w[1], w[2]);
      let px = mx, py = my, pz = mz;
      for (let k = 0; k < 3; k++) if (w[k] > 0.1 * top) {
        const t = (vec[k] * bx + vec[3 + k] * by + vec[6 + k] * bz) / w[k];
        px += t * vec[k]; py += t * vec[3 + k]; pz += t * vec[6 + k];
      }
      // The vertex is held just inside its own cube, so no two vertices ever coincide and the surface cannot fold
      // through itself. If the best point lies outside, the best point inside is found instead: each coordinate in
      // turn set to its best value given the other two and held to the cube, a few times round (projected
      // Gauss-Seidel: C. W. Cryer, "The solution of a quadratic programming problem using systematic
      // overrelaxation", SIAM J. Control, 1971). Clamping alone would pull the vertex off the planes it should lie on.
      const m = h * 0.02, lox = min[0] + x * h + m, loy = min[1] + y * h + m, loz = min[2] + z * h + m, hi = h - 2 * m;
      if (px < lox || px > lox + hi || py < loy || py > loy + hi || pz < loz || pz > loz + hi) {
        let qx = Math.min(lox + hi, Math.max(lox, px)) - mx, qy = Math.min(loy + hi, Math.max(loy, py)) - my, qz = Math.min(loz + hi, Math.max(loz, pz)) - mz;
        for (let it = 0; it < 24; it++) {
          if (ata[0] > 1e-9) qx = Math.min(lox + hi - mx, Math.max(lox - mx, (bx - ata[1] * qy - ata[2] * qz) / ata[0]));
          if (ata[3] > 1e-9) qy = Math.min(loy + hi - my, Math.max(loy - my, (by - ata[1] * qx - ata[4] * qz) / ata[3]));
          if (ata[5] > 1e-9) qz = Math.min(loz + hi - mz, Math.max(loz - mz, (bz - ata[2] * qx - ata[4] * qy) / ata[5]));
        }
        px = mx + qx; py = my + qy; pz = mz + qz;
      }
      const id = verts.length / 3;
      verts.push(px, py, pz);
      for (let e = 0; e < 12; e++) if (slot[e] >= 0 && find(e) === root) {
        const o = e & 3, o1 = o & 1, o2 = o >> 1;
        ev[slot[e] * 4 + (o2 ? (o1 ? 0 : 1) : o1 ? 3 : 2)] = id;
      }
    }
  }

  // One quad round every crossed edge, facing out of the rock, cut along its flatter diagonal.
  const tris: number[] = [];
  const P = (i: number, a: number) => verts[i * 3 + a];
  const flat = (a: number, b: number, c: number, d: number) => {
    // (how nearly triangles abc and acd face the same way)
    const n = (p: number, q: number, r: number) => {
      const ux = P(q, 0) - P(p, 0), uy = P(q, 1) - P(p, 1), uz = P(q, 2) - P(p, 2), vx = P(r, 0) - P(p, 0), vy = P(r, 1) - P(p, 1), vz = P(r, 2) - P(p, 2);
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = hyp(x, y, z) || 1;
      return [x / l, y / l, z / l];
    };
    const m = n(a, b, c), k = n(a, c, d);
    return m[0] * k[0] + m[1] * k[1] + m[2] * k[2];
  };
  for (let s = 0; s < ekey.length; s++) {
    let a = ev[s * 4], b = ev[s * 4 + 1], c = ev[s * 4 + 2], d = ev[s * 4 + 3];
    if (a < 0 || b < 0 || c < 0 || d < 0) throw new Error('The surface reaches the edge of the grid.');
    if (!(val[Math.floor(ekey[s] / 3)] < 0)) { const t = a; a = d; d = t; const u = b; b = c; c = u; }
    if (flat(a, b, c, d) >= flat(b, c, d, a) - 1e-9) tris.push(a, b, c, a, c, d); else tris.push(b, c, d, b, d, a);
  }
  return largest(part({ positions: Float64Array.from(verts), indices: Uint32Array.from(tris) }));
}

/** The largest connected part of a mesh (by triangles), with unused vertices dropped. */
export function largest(m: Solid): Solid {
  const nv = m.positions.length / 3, nt = m.indices.length / 3;
  const parent = new Int32Array(nv).map((_, i) => i);
  const find = (v: number) => { while (parent[v] !== v) { parent[v] = parent[parent[v]]; v = parent[v]; } return v; };
  for (let t = 0; t < nt; t++) { const a = find(m.indices[t * 3]), b = find(m.indices[t * 3 + 1]), c = find(m.indices[t * 3 + 2]); const r = Math.min(a, b, c); parent[a] = parent[b] = parent[c] = r; }
  const count = new Int32Array(nv);
  for (let t = 0; t < nt; t++) count[find(m.indices[t * 3])]++;
  let best = 0;
  for (let v = 1; v < nv; v++) if (count[v] > count[best]) best = v;
  const remap = new Int32Array(nv).fill(-1), pos: number[] = [], idx: number[] = [];
  for (let t = 0; t < nt; t++) {
    if (find(m.indices[t * 3]) !== best) continue;
    for (let c = 0; c < 3; c++) {
      const v = m.indices[t * 3 + c];
      if (remap[v] < 0) { remap[v] = pos.length / 3; pos.push(m.positions[v * 3], m.positions[v * 3 + 1], m.positions[v * 3 + 2]); }
      idx.push(remap[v]);
    }
  }
  return { positions: Float64Array.from(pos), indices: Uint32Array.from(idx) };
}

/**
 * Parts a mesh wherever sheets of surface touch along an edge or at a point, so that every edge has two triangles
 * and every vertex one fan. Round an edge with more than two triangles, each is matched with the one next to it on
 * its rock side: the two then wrap one body of rock, and bodies that only touched are left as separate surfaces.
 * (Where that leaves one sheet folded back on itself along the edge, the match is made across the air side there
 * instead, which parts it.) Vertices are then given once to each fan of triangles round them. The triangles and
 * their order do not change.
 */
export function part(m: Solid): Solid {
  const P = m.positions, T = m.indices, nv = P.length / 3, nt = T.length / 3;
  // Every edge's triangles, by its two vertices (lower number first).
  const edges = new Map<number, number[]>();
  const keyOf = (corner: number) => { const t = Math.floor(corner / 3), a = T[corner], b = T[t * 3 + (corner % 3 + 1) % 3]; return a < b ? a * nv + b : b * nv + a; };
  for (let i = 0; i < nt * 3; i++) { const key = keyOf(i), list = edges.get(key); if (list) list.push(i); else edges.set(key, [i]); }
  const busy: [number, { corner: number; angle: number; forward: boolean }[]][] = [];
  for (const [key, list] of edges) {
    if (list.length <= 2) continue;
    const a = Math.floor(key / nv), b = key % nv;
    let ex = P[b * 3] - P[a * 3], ey = P[b * 3 + 1] - P[a * 3 + 1], ez = P[b * 3 + 2] - P[a * 3 + 2];
    const el = hyp(ex, ey, ez) || 1;
    ex /= el; ey /= el; ez /= el;
    // (two directions square to the edge, to measure each triangle's angle round it)
    let ux = Math.abs(ex) < 0.9 ? 0 : ey, uy = Math.abs(ex) < 0.9 ? -ez : -ex, uz = Math.abs(ex) < 0.9 ? ey : 0;
    const ul = hyp(ux, uy, uz) || 1;
    ux /= ul; uy /= ul; uz /= ul;
    const wx = ey * uz - ez * uy, wy = ez * ux - ex * uz, wz = ex * uy - ey * ux;
    busy.push([key, list.map((corner) => {
      const t = Math.floor(corner / 3), third = T[t * 3 + (corner % 3 + 2) % 3];
      const dx = P[third * 3] - P[a * 3], dy = P[third * 3 + 1] - P[a * 3 + 1], dz = P[third * 3 + 2] - P[a * 3 + 2];
      // (a triangle that runs a to b has its rock on the side of falling angle; one that runs b to a, of rising angle)
      return { corner, angle: Math.atan2(dx * wx + dy * wy + dz * wz, dx * ux + dy * uy + dz * uz), forward: T[corner] === a };
    }).sort((p, q) => p.angle - q.angle || p.corner - q.corner)]);
  }
  if (!busy.length) {
    // (no edge is crowded; a vertex may still hold two fans, which the pass below parts)
    let simple = true;
    for (const list of edges.values()) if (list.length !== 2) { simple = false; break; }
    if (!simple) return m;
  }
  const airSide = new Set<number>(), cornerOf = (t: number, v: number) => t * 3 + (T[t * 3] === v ? 0 : T[t * 3 + 1] === v ? 1 : 2);
  let out = m;
  for (let round = 0; round < 4; round++) {
    // mate[t*3+c]: the triangle across the edge that leaves corner c of triangle t.
    const mate = new Int32Array(nt * 3).fill(-1);
    for (const list of edges.values()) if (list.length === 2) { mate[list[0]] = Math.floor(list[1] / 3); mate[list[1]] = Math.floor(list[0] / 3); }
    for (const [key, around] of busy) {
      const step = airSide.has(key) ? 1 : -1, n = around.length;
      for (let i = 0; i < n; i++) {
        if (!around[i].forward) continue;
        // (the nearest triangle on that side that runs the other way and is not yet matched)
        for (let k = 1; k < n; k++) {
          const o = around[(i + step * k + n * k) % n];
          if (o.forward || mate[o.corner] >= 0) continue;
          mate[around[i].corner] = Math.floor(o.corner / 3); mate[o.corner] = Math.floor(around[i].corner / 3);
          break;
        }
      }
    }
    // Fans: the corners at a vertex that are joined through matched edges are one vertex.
    const parent = new Int32Array(nt * 3).map((_, i) => i);
    const find = (i: number) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    for (let t = 0; t < nt; t++) for (let c = 0; c < 3; c++) {
      const o = mate[t * 3 + c];
      if (o < 0) continue;
      parent[find(cornerOf(o, T[t * 3 + c]))] = find(t * 3 + c);
      parent[find(cornerOf(o, T[t * 3 + (c + 1) % 3]))] = find(t * 3 + (c + 1) % 3);
    }
    const id = new Int32Array(nt * 3).fill(-1), pos: number[] = [], idx = new Uint32Array(nt * 3);
    for (let i = 0; i < nt * 3; i++) {
      const r = find(i);
      if (id[r] < 0) { id[r] = pos.length / 3; pos.push(P[T[r] * 3], P[T[r] * 3 + 1], P[T[r] * 3 + 2]); }
      idx[i] = id[r];
    }
    if (pos.length === P.length && !busy.length) return m;
    out = { positions: Float64Array.from(pos), indices: idx };
    // Any edge still crowded is one sheet touching itself: match it the other way and part again.
    const count = pos.length / 3, used = new Set<number>();
    let again = false;
    for (let i = 0; i < nt * 3; i++) {
      const k = idx[i] * count + idx[Math.floor(i / 3) * 3 + (i % 3 + 1) % 3];
      if (!used.has(k)) { used.add(k); continue; }
      const key = keyOf(i);
      if (!airSide.has(key)) { airSide.add(key); again = true; }
    }
    if (!again) break;
  }
  return out;
}
