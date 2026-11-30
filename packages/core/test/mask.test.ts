import { describe, expect, it } from 'vitest';
import { standMask, type Mask, type StandPiece } from '@crag/core';

// A picture 201 samples a side over 200 m, so a sample a metre; the mask's middle is the origin.
const N = 201, E = 200, at = (i: number) => -E / 2 + i;
const picture = (share: (x: number, z: number) => number, height: (x: number, z: number) => number = () => 0): Mask => {
  const s = new Float32Array(N * N), h = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { s[j * N + i] = share(at(i), at(j)); h[j * N + i] = height(at(i), at(j)); }
  return { width: N, height: N, share: s, extent: E, heights: h };
};
const stack: StandPiece = { id: 'stack', kind: 'landform', width: 5, height: 9, depth: 4, bury: 0.8 };
const boulder: StandPiece = { id: 'boulder', kind: 'boulder', width: 2, height: 1.3, depth: 1.8, bury: 0.45 };
const stone: StandPiece = { id: 'stone', kind: 'boulder', width: 0.6, height: 0.4, depth: 0.5, bury: 0.1 };
const loose = [stack, boulder, stone], byId = new Map(loose.map((p) => [p.id, p]));
const reach = (p: StandPiece, k: number) => 0.5 * Math.hypot(p.width, p.depth) * k;

// A round field of rock 60 m across the middle, on ground that is level in the west and climbs at 45 degrees east of
// x = 30, and more gently (20 degrees) between x = 0 and x = 30.
const ground = (x: number) => (x < 0 ? 0 : x < 30 ? x * 0.364 : 30 * 0.364 + (x - 30));
const field = picture((x, z) => (Math.hypot(x, z) < 60 ? 1 : 0), ground);

describe('standMask: loose pieces', () => {
  const stood = standMask(field, loose, { density: 2, seed: 5 });
  it('stands pieces, the same list every time for a seed and another for another seed', () => {
    expect(stood.length).toBeGreaterThan(50);
    expect(standMask(field, loose, { density: 2, seed: 5 })).toEqual(stood);
    expect(standMask(field, loose, { density: 2, seed: 6 })).not.toEqual(stood);
    for (const p of loose) expect(stood.some((s) => s.piece === p.id), p.id).toBe(true);
  });
  it('stands nothing outside the mask, and no footprint past its edge', () => {
    for (const s of stood) expect(Math.hypot(s.x, s.z) + reach(byId.get(s.piece)!, s.scale[0])).toBeLessThan(61);
  });
  it('keeps every footprint clear of every other', () => {
    for (let a = 0; a < stood.length; a++) for (let b = a + 1; b < stood.length; b++) {
      const p = stood[a], q = stood[b];
      expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(reach(byId.get(p.piece)!, p.scale[0]) + reach(byId.get(q.piece)!, q.scale[0]) - 1e-9);
    }
  });
  it('sizes each uniformly within a quarter of its own, and never on ground too steep for it', () => {
    for (const s of stood) {
      expect(s.scale[0]).toBeGreaterThanOrEqual(0.75); expect(s.scale[0]).toBeLessThanOrEqual(1.25);
      expect(s.scale[1]).toBe(s.scale[0]); expect(s.scale[2]).toBe(s.scale[0]);
      // (none on the 45-degree ground; a stack, whose foot reaches 0.8 m down under a footprint 5 m long, none on
      // the 20-degree ground either, which falls 0.91 m across half of it)
      expect(s.x).toBeLessThan(30 - 0.3);
      if (s.piece === 'stack') expect(s.x).toBeLessThan(1);
      // (and stood no higher than the ground under its middle, low enough that its buried part reaches the ground)
      expect(s.y).toBeLessThanOrEqual(ground(s.x) + 1e-4);
      expect(s.y).toBeGreaterThan(ground(s.x) - (byId.get(s.piece)!.bury ?? 0.5) * s.scale[0]);
    }
    expect(stood.some((s) => s.x > 5 && s.piece !== 'stack')).toBe(true);
  });
  it('stands about as many as asked: one each 100 square metres at density 1, half as many where the mask is a half', () => {
    const whole = picture(() => 1), half = picture(() => 0.5);
    const full = standMask(whole, [stone], { density: 1 }).length, halved = standMask(half, [stone], { density: 1 }).length;
    expect(full).toBeGreaterThanOrEqual(380); expect(full).toBeLessThanOrEqual(400);
    expect(halved).toBeGreaterThan(160); expect(halved).toBeLessThan(240);
    expect(standMask(whole, [stone], { density: 1, most: 25 }).length).toBe(25);
  });
  it('faces each down the slope when asked', () => {
    const slope = picture(() => 1, (x) => -0.2 * x), faced = standMask(slope, [boulder], { density: 0.5, turn: 'slope', steepest: 30 });
    expect(faced.length).toBeGreaterThan(50);
    // (the ground falls to the east: each piece's +z turned to face +x)
    for (const s of faced) expect(s.turn).toBeCloseTo(Math.PI / 2, 6);
  });
});

describe('standMask: a cliff kit', () => {
  const kit: StandPiece[] = [{ id: 'a', kind: 'cliff', width: 10, height: 7, depth: 3, role: 'wall' }, { id: 'b', kind: 'cliff', width: 10, height: 7, depth: 3, role: 'wall' }, { id: 'nose', kind: 'cliff', width: 10, height: 7, depth: 3, role: 'nose' }, { id: 'corner', kind: 'cliff', width: 10, height: 7, depth: 3, role: 'corner' }];
  it('stands walls round the edge of a mesa, faces looking out, a corner at each corner', () => {
    // (a mesa 80 m square and 20 m high; the mask is its top)
    const top = (x: number, z: number) => (Math.max(Math.abs(x), Math.abs(z)) < 40 ? 1 : 0);
    const mesa = picture(top, (x, z) => (Math.max(Math.abs(x), Math.abs(z)) < 40 ? 20 : 0)), stood = standMask(mesa, kit);
    expect(stood.length).toBeGreaterThan(24);
    expect(standMask(mesa, kit)).toEqual(stood);
    expect(stood.filter((s) => s.piece === 'corner').length).toBe(4);
    expect(stood.some((s) => s.piece === 'nose')).toBe(false);
    for (const s of stood) {
      // (on the edge, looking away from the middle)
      expect(Math.abs(Math.max(Math.abs(s.x), Math.abs(s.z)) - 40)).toBeLessThan(1.5);
      expect(Math.sin(s.turn) * s.x + Math.cos(s.turn) * s.z).toBeGreaterThan(0);
    }
    // (rows above the first are standLine's, as asked)
    expect(new Set(standMask(mesa, kit, { line: { tiers: 2 } }).map((s) => s.row))).toEqual(new Set([0, 1]));
  });
  it('stands an open edge with a nose at each end, and leaves out an edge whose outside is the higher ground', () => {
    // (rock to the west of x = 0; the ground falls to the east, so the face looks east)
    const west = (x: number) => (x < 0 ? 1 : 0), scarp = standMask(picture(west, (x) => (x < 0 ? 15 : 0)), kit);
    expect(scarp.length).toBeGreaterThan(15);
    for (const s of scarp) { expect(Math.abs(s.x)).toBeLessThan(1.5); expect(s.turn).toBeCloseTo(Math.PI / 2, 6); }
    expect(scarp.filter((s) => s.piece === 'nose').length).toBe(2);
    // (the same mask on ground that climbs to the east: that edge is the back of a face, and nothing stands on it)
    expect(standMask(picture(west, (x) => (x < 0 ? 0 : 15)), kit).length).toBe(0);
  });
  it('keeps loose pieces given with a kit clear of its walls', () => {
    const top = (x: number, z: number) => (Math.max(Math.abs(x), Math.abs(z)) < 40 ? 1 : 0), all = standMask(picture(top), [...kit, boulder], { density: 1 });
    const walls = all.filter((s) => s.kind === 'cliff'), stones = all.filter((s) => s.kind === 'boulder');
    expect(walls.length).toBeGreaterThan(0); expect(stones.length).toBeGreaterThan(0);
    for (const s of stones) for (const w of walls) expect(Math.hypot(s.x - w.x, s.z - w.z)).toBeGreaterThanOrEqual(reach(boulder, s.scale[0]) + 0.5 * Math.hypot(10, 3) - 1e-9);
  });
});
