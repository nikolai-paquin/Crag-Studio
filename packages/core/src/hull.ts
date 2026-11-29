// A simple shape to collide with: a piece's box, and a convex hull of a few dozen corners round its lowest level of
// detail. A game's physics wants something far lighter than the mesh that is drawn, and a hull of forty points is
// what most engines take for a "convex" body.
//
// The hull is built a point at a time: start from four points that make a solid, and for each further point outside
// it take away the faces that point can see and join the rim they leave to the point (the incremental construction
// that C. B. Barber, D. P. Dobkin and H. Huhdanpaa's "The Quickhull algorithm for convex hulls", ACM Transactions on
// Mathematical Software, 1996, is a faster ordering of). To keep it small, only the mesh's furthest point along each
// of a fixed set of directions is offered to it, so the hull lies just inside the true one and touches it in every
// one of those directions.
import { cos, sin } from './kit';

export interface Collision {
  /** The piece's box in its own space, metres. */
  box: { min: [number, number, number]; max: [number, number, number] };
  /** A closed convex mesh round the piece: corners (x, y, z each) and triangles, faces outward. */
  hull: { positions: Float32Array; indices: Uint16Array };
}

/** The convex hull of some of a point set's outermost points: at most about `most` corners. */
export function hull(points: ArrayLike<number>, most = 40): Collision['hull'] {
  const n = Math.floor(points.length / 3), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n * 3; i++) { if (points[i] < lo[i % 3]) lo[i % 3] = points[i]; if (points[i] > hi[i % 3]) hi[i % 3] = points[i]; }
  const boxed = (): Collision['hull'] => ({
    positions: Float32Array.from([0, 1, 2, 3, 4, 5, 6, 7].flatMap((c) => [c & 1 ? hi[0] : lo[0], c & 2 ? hi[1] : lo[1], c & 4 ? hi[2] : lo[2]])),
    indices: Uint16Array.from([0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5]),
  });
  if (n < 4) return boxed();
  // The furthest point along each direction: the six axes' ends, and directions spread evenly over the ball (a
  // spiral turned by the golden angle from pole to pole).
  const chosen = new Set<number>(), dirs: number[][] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (let i = 0; i < most; i++) { const y = 1 - (2 * (i + 0.5)) / most, r = Math.sqrt(1 - y * y), a = 2.399963229728653 * i; dirs.push([r * cos(a), y, r * sin(a)]); }
  for (const d of dirs) { let best = 0, far = -Infinity; for (let i = 0; i < n; i++) { const t = d[0] * points[3 * i] + d[1] * points[3 * i + 1] + d[2] * points[3 * i + 2]; if (t > far) { far = t; best = i; } } chosen.add(best); }
  const P = [...chosen].sort((a, b) => a - b).map((i) => [points[3 * i], points[3 * i + 1], points[3 * i + 2]]);
  const size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), eps = 1e-7 * (size || 1);
  const sub = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crossOf = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dotOf = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // Four points that make a solid: the two furthest apart along x, the one furthest from their line, and the one
  // furthest from the plane of those three.
  let i0 = 0, i1 = 0;
  P.forEach((p, i) => { if (p[0] < P[i0][0]) i0 = i; if (p[0] > P[i1][0]) i1 = i; });
  if (i0 === i1) return boxed();
  const line = sub(P[i1], P[i0]);
  let i2 = -1, far = eps * eps;
  P.forEach((p, i) => { const c = crossOf(line, sub(p, P[i0])), d = dotOf(c, c); if (d > far) { far = d; i2 = i; } });
  if (i2 < 0) return boxed();
  const flat = crossOf(line, sub(P[i2], P[i0]));
  let i3 = -1, off = eps * Math.sqrt(dotOf(flat, flat));
  P.forEach((p, i) => { const d = Math.abs(dotOf(flat, sub(p, P[i0]))); if (d > off) { off = d; i3 = i; } });
  if (i3 < 0) return boxed();
  const mid = [0, 1, 2].map((a) => (P[i0][a] + P[i1][a] + P[i2][a] + P[i3][a]) / 4);
  let faces: number[][] = [];
  const add = (a: number, b: number, c: number) => { const nrm = crossOf(sub(P[b], P[a]), sub(P[c], P[a])); faces.push(dotOf(nrm, sub(mid, P[a])) > 0 ? [a, c, b] : [a, b, c]); };
  add(i0, i1, i2); add(i0, i1, i3); add(i0, i2, i3); add(i1, i2, i3);
  const sees = (f: number[], p: number[]) => { const nrm = crossOf(sub(P[f[1]], P[f[0]]), sub(P[f[2]], P[f[0]])); return dotOf(nrm, sub(p, P[f[0]])) > eps * Math.sqrt(dotOf(nrm, nrm)); };
  for (let i = 0; i < P.length; i++) {
    if (i === i0 || i === i1 || i === i2 || i === i3) continue;
    const seen = faces.map((f) => sees(f, P[i]));
    if (!seen.includes(true)) continue;
    // (the rim: edges of a seen face whose other side belongs to a face that is not seen)
    const edges = new Map<string, boolean>();
    faces.forEach((f, k) => { if (seen[k]) for (let e = 0; e < 3; e++) edges.set(`${f[e]},${f[(e + 1) % 3]}`, true); });
    const rim: number[][] = [];
    for (const key of edges.keys()) { const [a, b] = key.split(',').map(Number); if (!edges.has(`${b},${a}`)) rim.push([a, b]); }
    faces = faces.filter((_, k) => !seen[k]);
    for (const [a, b] of rim) faces.push([a, b, i]);
  }
  const used = [...new Set(faces.flat())].sort((a, b) => a - b), slot = new Map(used.map((v, k) => [v, k]));
  return { positions: Float32Array.from(used.flatMap((v) => P[v])), indices: Uint16Array.from(faces.flat().map((v) => slot.get(v)!)) };
}

/** A piece's collision shape, from its box and its lowest level of detail. */
export function collide(piece: { bounds: Collision['box']; levels: { positions: ArrayLike<number> }[] }, most = 40): Collision {
  return { box: { min: [...piece.bounds.min], max: [...piece.bounds.max] }, hull: hull(piece.levels[piece.levels.length - 1].positions, most) };
}
