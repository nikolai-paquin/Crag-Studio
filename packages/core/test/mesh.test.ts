import { describe, expect, it } from 'vitest';
import { closed } from '@crag/core';
import { contour, largest } from '../src/contour';
import { simplify } from '../src/simplify';
import { unwrap } from '../src/unwrap';
import { hash3, unit3, vnoise } from '../src/noise';

const asLevel = (m: { positions: Float64Array; indices: Uint32Array }) => ({ positions: m.positions, indices: m.indices, weld: Uint32Array.from({ length: m.positions.length / 3 }, (_, i) => i) });
// A box with one corner cut off, and a ball: flat faces with sharp edges, and a curved one. (The box's faces lie off
// the grid's own planes, as a rock's do.)
const box = (x: number, y: number, z: number) => Math.max(Math.abs(x) - 0.513, Math.abs(y) - 0.347, Math.abs(z) - 0.431, (x + y + z - 0.9) / Math.sqrt(3));
const ball = (x: number, y: number, z: number) => Math.hypot(x, y, z) - 0.5;

describe('contour', () => {
  it('gives a closed surface that faces outward', () => {
    for (const [f, volume] of [[box, 0], [ball, (4 / 3) * Math.PI * 0.125]] as const) {
      const m = contour(f, [-0.7, -0.7, -0.7], [0.7, 0.7, 0.7], 0.05), c = closed(asLevel(m));
      expect(c).toMatchObject({ ok: true, openEdges: 0, sharedEdges: 0, zeroTriangles: 0, pinched: 0 });
      if (volume) expect(Math.abs(c.volume - volume) / volume).toBeLessThan(0.02);
    }
  });
  it('keeps flat faces flat and corners sharp', () => {
    const m = contour(box, [-0.7, -0.7, -0.7], [0.7, 0.7, 0.7], 0.05);
    let far = 0, off = 0, corner = Infinity;
    for (let v = 0; v < m.positions.length; v += 3) {
      const d = Math.abs(box(m.positions[v], m.positions[v + 1], m.positions[v + 2]));
      far = Math.max(far, d);
      if (d > 0.004) off++;
      corner = Math.min(corner, Math.hypot(m.positions[v] + 0.513, m.positions[v + 1] + 0.347, m.positions[v + 2] + 0.431));
    }
    // (every vertex lies on the surface, but for the odd one whose cube sees three faces whose corner lies in the
    // next cube: that one is held inside its own cube, within a quarter of a cube of the surface. And a vertex sits
    // in the far corner, not bevelled off by half a cube)
    expect(off / (m.positions.length / 3)).toBeLessThan(0.005);
    expect(far).toBeLessThan(0.25 * 0.05);
    expect(corner).toBeLessThan(0.004);
  });
  it('keeps two separate sheets in one cube apart', () => {
    // Two slabs a third of a cube apart: every cube between them holds both surfaces.
    const two = (x: number, y: number, z: number) => Math.max(Math.abs(x) - 0.4, Math.abs(z) - 0.4, Math.min(Math.abs(y - 0.2) - 0.15, Math.abs(y + 0.2) - 0.15, Math.max(Math.abs(y) - 0.3, Math.hypot(x, z) - 0.1)));
    const m = contour(two, [-0.6, -0.6, -0.6], [0.6, 0.6, 0.6], 0.07);
    expect(closed(asLevel(m)).ok).toBe(true);
  });
  it('drops loose bits', () => {
    const both = (x: number, y: number, z: number) => Math.min(ball(x, y, z), Math.hypot(x - 1.2, y, z) - 0.15);
    const m = contour(both, [-0.7, -0.7, -0.7], [1.5, 0.7, 0.7], 0.05);
    let right = -Infinity;
    for (let v = 0; v < m.positions.length; v += 3) right = Math.max(right, m.positions[v]);
    expect(right).toBeLessThan(0.6);
    expect(largest(m).indices.length).toBe(m.indices.length);
  });
});

describe('simplify', () => {
  const dense = contour(box, [-0.7, -0.7, -0.7], [0.7, 0.7, 0.7], 0.04);
  it('reaches the target and stays closed', () => {
    for (const target of [2000, 400, 60, 14]) {
      const s = simplify(dense, target), c = closed(asLevel(s));
      expect(s.indices.length / 3).toBeLessThanOrEqual(target);
      expect(c.ok).toBe(true);
      // (a box with a corner cut has seven flat faces: thinning them costs no volume, until there are too few
      // triangles left to make seven faces at all)
      if (target >= 60) expect(Math.abs(c.volume - closed(asLevel(dense)).volume)).toBeLessThan(0.001);
    }
  });
  it('never goes below a tetrahedron, and gives the same mesh every time', () => {
    expect(simplify(dense, 1).indices.length / 3).toBeGreaterThanOrEqual(4);
    expect(Buffer.from(simplify(dense, 300).positions.buffer).equals(Buffer.from(simplify(dense, 300).positions.buffer))).toBe(true);
  });
});

describe('unwrap', () => {
  const m = simplify(contour(box, [-0.7, -0.7, -0.7], [0.7, 0.7, 0.7], 0.04), 200), u = unwrap(m, 256, 2);
  it('keeps the mesh closed through its welds, and inside the map', () => {
    expect(closed(u).ok).toBe(true);
    for (const v of u.uvs) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
    expect(u.charts).toBeGreaterThanOrEqual(6);
  });
  it('gives unit normals and tangents square to them', () => {
    for (let v = 0; v < u.positions.length / 3; v++) {
      const n = [u.normals[v * 3], u.normals[v * 3 + 1], u.normals[v * 3 + 2]], t = [u.tangents[v * 4], u.tangents[v * 4 + 1], u.tangents[v * 4 + 2]];
      expect(Math.hypot(...n)).toBeCloseTo(1, 4);
      expect(Math.hypot(...t)).toBeCloseTo(1, 4);
      expect(Math.abs(n[0] * t[0] + n[1] * t[1] + n[2] * t[2])).toBeLessThan(1e-4);
      expect(u.tangents[v * 4 + 3]).toBe(1);
    }
  });
  it('lays every triangle the same way up, so no chart is mirrored', () => {
    for (let t = 0; t < u.indices.length; t += 3) {
      const [a, b, c] = [u.indices[t], u.indices[t + 1], u.indices[t + 2]];
      const area = (u.uvs[b * 2] - u.uvs[a * 2]) * (u.uvs[c * 2 + 1] - u.uvs[a * 2 + 1]) - (u.uvs[c * 2] - u.uvs[a * 2]) * (u.uvs[b * 2 + 1] - u.uvs[a * 2 + 1]);
      // (v runs down the picture, so a triangle seen from outside turns clockwise in it)
      expect(area).toBeLessThanOrEqual(1e-9);
    }
  });
});

describe('noise', () => {
  it('is the same whole numbers everywhere', () => {
    expect(hash3(1, 2, 3, 4)).toBe(hash3(1, 2, 3, 4));
    expect(hash3(1, 2, 3, 4)).not.toBe(hash3(1, 2, 3, 5));
    expect(unit3(-5, 0, 9, 1)).toBeGreaterThanOrEqual(0);
    expect(unit3(-5, 0, 9, 1)).toBeLessThan(1);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < 2000; i++) { const v = vnoise(i * 0.37, i * 0.11, i * 0.23, 9); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    expect(lo).toBeGreaterThanOrEqual(-1);
    expect(hi).toBeLessThanOrEqual(1);
    expect(hi - lo).toBeGreaterThan(1);
  });
});

describe('part', () => {
  it('gives two boxes that touch along an edge a surface each', async () => {
    const { part } = await import('../src/contour');
    // Two unit cubes, corner to corner along the z edge at x = y = 1: 16 vertices if apart, 14 as given (two shared).
    const cube = (ox: number, oy: number, share: Map<string, number>, pos: number[]) => {
      const id = (x: number, y: number, z: number) => { const k = `${x},${y},${z}`; if (!share.has(k)) { share.set(k, pos.length / 3); pos.push(x, y, z); } return share.get(k)!; };
      const v = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => id(ox + (i & 1), oy + ((i >> 1) & 1), (i >> 2) & 1));
      return [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]].flatMap(([a, b, c, d]) => [v[a], v[b], v[c], v[a], v[c], v[d]]);
    };
    const share = new Map<string, number>(), pos: number[] = [];
    const idx = [...cube(0, 0, share, pos), ...cube(1, 1, share, pos)];
    const joined = { positions: Float64Array.from(pos), indices: Uint32Array.from(idx) };
    expect(joined.positions.length / 3).toBe(14);
    expect(closed(asLevel(joined)).ok).toBe(false);
    const parted = part(joined), c = closed(asLevel(parted));
    expect(parted.positions.length / 3).toBe(16);
    expect(c).toMatchObject({ ok: true, openEdges: 0, sharedEdges: 0, pinched: 0 });
    expect(c.volume).toBeCloseTo(2, 9);
    // (each cube is then a surface of its own)
    expect(largest(parted).indices.length).toBe(36);
    // A mesh with nothing to part comes back as it was.
    const dense = contour(ball, [-0.7, -0.7, -0.7], [0.7, 0.7, 0.7], 0.1);
    expect(part(dense)).toBe(dense);
  });
});
