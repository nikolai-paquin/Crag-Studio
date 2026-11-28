import { describe, expect, it } from 'vitest';
import { heightAt, stand, type Land, type StandPiece } from '@crag/core';

// A made-up land 400 m a side: flat at 100 m in the west, a 50-degree slope 30 m wide running north to south down
// to the east, then flat again. The slope is marked as cliff. Three loose rocks and one outcrop.
const size = 201, extent = 400, cell = extent / (size - 1), rise = Math.tan((50 * Math.PI) / 180);
const land: Land = { size, extent, height: new Float32Array(size * size), cliff: new Uint8Array(size * size), rocks: new Float32Array([-150, 20, 100, 2.4, 1.2, 0.7, 4, -140, -60, 100, 0.3, 0.4, 0.6, 0, 120, 0, 0, 1.2, 5.5, 0.5, 0, 10, 10, 0, 6, 0, 0.8, 5]) };
for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
  const x = i * cell - extent / 2;
  land.height[j * size + i] = x < -15 ? 100 : x > 15 ? 100 - 30 * rise : 100 - (x + 15) * rise;
  if (x > -13 && x < 13) land.cliff[j * size + i] = 255;
}
const pieces: StandPiece[] = [{ id: 'b', kind: 'boulder', width: 2, height: 1.2, depth: 1.8 }, { id: 'w', kind: 'cliff', width: 9, height: 7, depth: 3.5 }];

describe('stand', () => {
  const all = stand(land, pieces);
  it('reads the ground between samples', () => {
    expect(heightAt(land, -100, 0)).toBeCloseTo(100, 5);
    expect(heightAt(land, 0, 33.3)).toBeCloseTo(100 - 15 * rise, 3);
  });
  it('makes a boulder of each loose rock that is large enough, and leaves outcrops and small stones', () => {
    const boulders = all.filter((s) => s.kind === 'boulder');
    expect(boulders.length).toBe(2);
    expect(boulders[0]).toMatchObject({ piece: 'b', x: -150, z: 20, y: 100, turn: expect.closeTo(1.2, 5) });
    expect(boulders[0].scale[0]).toBeCloseTo(1.2, 5);
    // (its height over its width is 0.7 where the piece's is 0.6: stretched, but by no more than 15%)
    expect(boulders[0].scale[1] / boulders[0].scale[0]).toBeCloseTo(1.15, 5);
    expect(boulders[1].y).toBeCloseTo(100 - 30 * rise, 3);
  });
  it('stands cliff pieces along the slope, facing down it, in rows close enough to cover it, sunk into the ground behind', () => {
    const walls = all.filter((s) => s.kind === 'cliff');
    expect(walls.length).toBeGreaterThan(30);
    for (const w of walls) {
      expect(Math.abs(w.x)).toBeLessThan(13);
      // (down the slope is east: the piece's own +z turned to +x)
      expect(w.turn).toBeCloseTo(Math.PI / 2, 2);
      expect(w.y + 0.67 * 7).toBeLessThanOrEqual(heightAt(land, w.x - 3.5 * 0.8, w.z) + 1e-3);
      expect(w.y).toBeLessThanOrEqual(heightAt(land, w.x, w.z) + 1e-6);
      expect(w.scale).toEqual([1, 1, 1]);
    }
    // (no two nearer each other than: 0.6 of a width along the face, or half a depth up the slope (no more than 3 m of it counted),
    // or 0.4 of a height in the ground's height; along a row they are 0.9 of a width apart)
    for (let a = 0; a < walls.length; a++) for (let b = a + 1; b < walls.length; b++) {
      const rise = Math.abs(heightAt(land, walls[a].x, walls[a].z) - heightAt(land, walls[b].x, walls[b].z));
      expect(Math.abs(walls[a].z - walls[b].z) >= 0.6 * 9 - 1e-6 || Math.abs(walls[a].x - walls[b].x) >= 0.5 * 3 - 1e-6 || rise >= 0.4 * 7 - 1e-6).toBe(true);
    }
    // (and the slope is covered from top to bottom: rows at five heights or more down its 31 m)
    expect(new Set(walls.map((w) => w.row)).size).toBeGreaterThanOrEqual(5);
  });
  it('keeps to a circle when asked, stops at a count, and gives the same list every time', () => {
    const near = stand(land, pieces, { around: { x: 0, z: 0, radius: 40 } });
    expect(near.length).toBeGreaterThan(0);
    for (const s of near) expect(Math.hypot(s.x, s.z)).toBeLessThanOrEqual(40);
    expect(stand(land, pieces, { most: 5 }).filter((s) => s.kind === 'cliff').length).toBe(5);
    expect(stand(land, pieces)).toEqual(all);
    expect(stand(land, [pieces[0]]).every((s) => s.kind === 'boulder')).toBe(true);
  });
  it('stands a kit in rows: walls taking turns, a nose at each end, neighbours at one height', () => {
    const kit: StandPiece[] = [{ id: 'a', kind: 'cliff', width: 9, height: 7, depth: 3.5, role: 'wall' }, { id: 'b', kind: 'cliff', width: 9, height: 7, depth: 3.5, role: 'wall' }, { id: 'n', kind: 'cliff', width: 9, height: 7, depth: 3.5, role: 'nose' }];
    const walls = stand(land, kit), rows = new Map<number, typeof walls>();
    for (const w of walls) rows.set(w.row!, [...(rows.get(w.row!) ?? []), w]);
    expect(rows.size).toBeGreaterThan(3);
    for (const row of rows.values()) {
      expect(row[0].piece).toBe('n');
      expect(row[row.length - 1].piece).toBe('n');
      const inner = row.slice(1, -1).map((w) => w.piece);
      expect(inner.every((p, i) => p !== 'n' && (i === 0 || p !== inner[i - 1]))).toBe(true);
      // (this slope is the same all along, so a row stands at one height, nine tenths of a width apart; its height
      // steps only where it runs on past the row below and becomes the foot of the face, at most once toward each end)
      let steps = 0;
      for (let i = 1; i < row.length; i++) { if (Math.abs(row[i].y - row[i - 1].y) > 1e-6) steps++; expect(Math.hypot(row[i].x - row[i - 1].x, row[i].z - row[i - 1].z)).toBeCloseTo(0.9 * 9, 1); }
      expect(steps).toBeLessThanOrEqual(2);
    }
  });
  it('stands a cap along the rim of a face and a corner where the face bends outward', () => {
    // A round hill 30 m high whose side is cliff all round: every piece's neighbours face apart.
    const n = 161, hill: Land = { size: n, extent: 160, height: new Float32Array(n * n), cliff: new Uint8Array(n * n), rocks: new Float32Array(0) };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = Math.hypot(i - 80, j - 80); hill.height[j * n + i] = d < 14 ? 30 : d > 34 ? 0 : (30 * (34 - d)) / 20; if (d > 15.5 && d < 32.5) hill.cliff[j * n + i] = 255; }
    const kit: StandPiece[] = [{ id: 'a', kind: 'cliff', width: 9, height: 7, depth: 3.5, role: 'wall' }, { id: 'c', kind: 'cliff', width: 9, height: 7, depth: 3.5, role: 'cap' }, { id: 'n', kind: 'cliff', width: 9, height: 7, depth: 3.5, role: 'nose' }, { id: 'k', kind: 'cliff', width: 9, height: 7, depth: 3.5, role: 'corner' }];
    const stood = stand(hill, kit), plain = stand(hill, [kit[0], kit[2]]);
    expect(stood.length).toBe(plain.length);
    // (round a hill this small every bend is outward and sharp: corners at most places but the rows' ends)
    expect(stood.filter((s) => s.piece === 'k').length).toBeGreaterThan(0.5 * stood.length);
    // (on the long straight slope of the first land nothing bends: no corner, caps along the top row only, standing lower)
    // (with room for every piece the slope takes: at the usual limit of 400 the rows stop part way down it)
    const straight = stand(land, kit, { most: 5000 }), caps = straight.filter((s) => s.piece === 'c');
    expect(straight.some((s) => s.piece === 'k')).toBe(false);
    expect(caps.length).toBeGreaterThan(30);
    // (nearly all of them in the one row along the top; a few where a lower row runs on past its end)
    const perRow = new Map<number, number>();
    for (const c of caps) perRow.set(c.row!, (perRow.get(c.row!) ?? 0) + 1);
    expect(Math.max(...perRow.values())).toBeGreaterThan(0.85 * caps.length);
    // (a cap on the rim is stood up to 1.5 m further out than the place its height was worked out for, so that more
    // of its face shows; its buried part, 0.5 m here, still reaches the ground 1.5 m in front of where it stands)
    for (const s of caps) expect(s.y + 0.9 * 7).toBeLessThanOrEqual(heightAt(land, s.x - 3.5 * 0.8 - 1.5, s.z) + 1e-3);
    for (const s of caps) expect(s.y - 0.5 + 0.1).toBeLessThanOrEqual(heightAt(land, s.x + 1.5, s.z) + 1e-3);
    expect(caps.filter((s) => heightAt(land, s.x, s.z) <= s.y + 0.4 * 7 + 0.7).length).toBeGreaterThan(0.5 * caps.length);
  });
  it('makes no two pieces stand quite alike when asked, without moving any or changing its height', () => {
    const kit: StandPiece[] = [{ id: 'a', kind: 'cliff', width: 9, height: 7, depth: 3.5, role: 'wall' }, { id: 'b', kind: 'cliff', width: 9, height: 7, depth: 3.5, role: 'wall' }, { id: 'c', kind: 'cliff', width: 9, height: 7, depth: 3.5, role: 'wall' }];
    const same = stand(land, kit), varied = stand(land, kit, { vary: 1 });
    expect(varied.length).toBe(same.length);
    expect(stand(land, kit, { vary: 1 })).toEqual(varied);
    varied.forEach((w, i) => {
      expect([w.x, w.y, w.z]).toEqual([same[i].x, same[i].y, same[i].z]);
      expect(Math.abs(w.turn - same[i].turn)).toBeLessThanOrEqual(0.106);
      expect(w.scale[1]).toBe(1);
      expect(w.scale[0]).toBeGreaterThanOrEqual(0.92); expect(w.scale[0]).toBeLessThanOrEqual(1.08);
      expect(w.scale[2]).toBeGreaterThanOrEqual(1); expect(w.scale[2]).toBeLessThanOrEqual(1.12);
      // (never the same wall twice running along a row)
      if (i > 0 && varied[i - 1].row === w.row) expect(w.piece).not.toBe(varied[i - 1].piece);
    });
    expect(new Set(varied.map((w) => w.turn.toFixed(3))).size).toBeGreaterThan(20);
  });
  it('makes the lowest pieces of a face stand deeper than the ground in front of them asks of the others', () => {
    // (the foot row is laid first, so it is row 0; the rim's row is the one whose ground is highest)
    const walls = stand(land, [pieces[1]]), ground = (w: (typeof walls)[number]) => heightAt(land, w.x, w.z);
    const foot = walls.filter((w) => w.row === 0), top = walls.reduce((a, b) => (ground(b) > ground(a) ? b : a)), upper = walls.filter((w) => w.row === top.row);
    for (const w of walls) expect(ground(w)).toBeGreaterThanOrEqual(ground(foot[0]) - 1e-6);
    // (a piece's buried part, 0.5 m here, reaches the ground 0.9 of a depth in front at the foot of the face,
    // counting no more than 3 m of the piece's 3.5 m of depth: its face stands at its origin, not half a depth out)
    for (const w of foot) expect(w.y - 0.5 + 0.1).toBeLessThanOrEqual(heightAt(land, w.x + 0.9 * 3, w.z) + 1e-3);
    expect(heightAt(land, foot[0].x, foot[0].z) - foot[0].y).toBeGreaterThan(heightAt(land, upper[0].x, upper[0].z) - upper[0].y - 1e-6);
  });
  it('scatters fallen rock at the foot of a face when asked, the same every time, mostly small', () => {
    const none = stand(land, pieces).filter((s) => s.kind === 'boulder').length, some = stand(land, pieces, { talus: 0.6 }).filter((s) => s.kind === 'boulder');
    expect(none).toBe(2);
    expect(some.length).toBeGreaterThan(40);
    expect(stand(land, pieces, { talus: 0.6 })).toEqual(stand(land, pieces, { talus: 0.6 }));
    const widths = some.slice(2).map((s) => s.scale[0] * 2).sort((a, b) => a - b);
    expect(widths[0]).toBeGreaterThanOrEqual(0.4 - 1e-9);
    expect(widths[Math.floor(widths.length / 2)]).toBeLessThan(0.8);
    expect(widths[widths.length - 1]).toBeLessThan(2.5);
    for (const b of some.slice(2)) expect(b.y).toBeCloseTo(heightAt(land, b.x, b.z), 6);
  });
});
