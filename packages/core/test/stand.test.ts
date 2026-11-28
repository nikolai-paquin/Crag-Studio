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
      // (on the cliff part of the slope, or, at its foot, stood out to where the steep ground ends at x = 15)
      expect(w.x).toBeGreaterThan(-13); expect(w.x).toBeLessThanOrEqual(15.01);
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
    // Two hills 30 m high whose sides are cliff all round: a round one, and a square one with four sharp edges.
    const n = 161, hillOf = (square: boolean) => {
      const hill: Land = { size: n, extent: 160, height: new Float32Array(n * n), cliff: new Uint8Array(n * n), rocks: new Float32Array(0) };
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = square ? Math.max(Math.abs(i - 80), Math.abs(j - 80)) : Math.hypot(i - 80, j - 80); hill.height[j * n + i] = d < 14 ? 30 : d > 34 ? 0 : (30 * (34 - d)) / 20; if (d > 15.5 && d < 32.5) hill.cliff[j * n + i] = 255; }
      return hill;
    };
    const kit: StandPiece[] = [{ id: 'a', kind: 'cliff', width: 9, height: 7, depth: 3.5, role: 'wall' }, { id: 'c', kind: 'cliff', width: 9, height: 7, depth: 3.5, role: 'cap' }, { id: 'n', kind: 'cliff', width: 9, height: 7, depth: 3.5, role: 'nose' }, { id: 'k', kind: 'cliff', width: 9, height: 7, depth: 3.5, role: 'corner' }];
    const round = stand(hillOf(false), kit), square = stand(hillOf(true), kit);
    expect(round.length).toBe(stand(hillOf(false), [kit[0], kit[2]]).length);
    // (round a hill the face bends all the way, but gently from one piece to the next, the more so as pieces stand
    // closer where it turns: walls take it, and no corner stands. A corner is for a sharp bend, 60 degrees or more
    // between the pieces either side, as at the square hill's edges; and never two corners side by side.)
    expect(round.some((s) => s.piece === 'k')).toBe(false);
    expect(square.filter((s) => s.piece === 'k').length).toBeGreaterThan(3);
    square.forEach((s, i) => { if (i > 0 && s.piece === 'k' && square[i - 1].row === s.row) expect(square[i - 1].piece).not.toBe('k'); });
    // (where the face turns, neighbours in a row stand closer: never further apart than a step times the cosine of
    // half the angle between their faces, a step being 0.9 of a width (to within 0.6 m: the step is shortened three
    // times at most, and a piece on the rim is afterwards stood a little further out))
    round.forEach((s, i) => {
      const q = round[i - 1];
      if (i === 0 || q.row !== s.row) return;
      expect(Math.hypot(s.x - q.x, s.z - q.z)).toBeLessThanOrEqual(0.9 * 9 * Math.abs(Math.cos((s.turn - q.turn) / 2)) + 0.6);
    });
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
    // (a row part way up the face stays on the cliff part of the slope)
    const byGround = [...new Set(walls.map((w) => w.row!))].filter((r) => r !== 0 && r !== top.row).map((r) => walls.find((w) => w.row === r)!).sort((a, b) => ground(a) - ground(b)), middle = byGround[Math.floor(byGround.length / 2)];
    expect(upper.length).toBeGreaterThan(0);
    expect(middle.x).toBeLessThan(13);
    // (and they are stood out to where the steep ground ends, so that no strip of slope shows below their faces:
    // past the cliff part of the slope, which ends at x = 13, with the ground half a metre in front of each no more
    // than half a metre lower)
    for (const w of foot) { expect(w.x).toBeGreaterThan(13); expect(ground(w) - heightAt(land, w.x + 0.5, w.z)).toBeLessThanOrEqual(0.5); }
    // (no piece's top stands more than a tenth of its height above the highest ground within three depths behind it)
    for (const w of walls) expect(w.y + 0.9 * 7).toBeLessThanOrEqual(Math.max(heightAt(land, w.x - 3.5, w.z), heightAt(land, w.x - 7, w.z), heightAt(land, w.x - 10.5, w.z)) + 1e-3);
  });
  it('sinks a piece that juts out little less far than one that juts out much', () => {
    const little = stand(land, [{ ...pieces[1], front: 0.3 }]), much = stand(land, [{ ...pieces[1], front: 1.4 }]), unsaid = stand(land, [pieces[1]]);
    expect(little.length).toBe(much.length);
    // (the same places; no piece lower for jutting out less, and some higher: on this slope it is mostly the ground
    // behind a piece that says how deep it stands, and the ground in front only here and there)
    little.forEach((w, i) => { expect(w.x).toBe(much[i].x); expect(w.y).toBeGreaterThanOrEqual(much[i].y - 1e-9); });
    expect(little.filter((w, i) => w.y > much[i].y + 0.5).length).toBeGreaterThan(0);
    // (not told how far a piece juts out, it is taken to reach half its depth, counting no more than 3 m of it)
    const told = stand(land, [{ ...pieces[1], front: (1.5 - 0.25) / 1.12 }]);
    unsaid.forEach((w, i) => expect(w.y).toBeCloseTo(told[i].y, 6));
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
  it('stands an outcrop on each rock that lies on a face: facing down the slope, near its size, sunk into the face', () => {
    // (three rocks on the 50 degree slope: 7 m, 2 m and 20 m across; and one loose rock, which is no outcrop)
    const rocky: Land = { ...land, rocks: new Float32Array([-6, 10, 0, 7, 0, 0.8, 5, 0, 40, 0, 2, 0, 0.8, 5, 6, 70, 0, 20, 0, 0.8, 5, 4, 100, 0, 7, 0, 0.8, 1]) };
    const tor: StandPiece = { id: 't', kind: 'outcrop', width: 7, height: 5.5, depth: 5.5, bury: 3.5 }, knob: StandPiece = { id: 'k', kind: 'outcrop', width: 6, height: 5, depth: 5, bury: 1 };
    const stood = stand(rocky, [tor]).filter((s) => s.kind === 'outcrop');
    expect(stood.length).toBe(3);
    expect(stood.map((s) => s.scale[0])).toEqual([1, 0.75, 1.25]);
    for (const s of stood) {
      // (down the slope is east: the piece's own +z turned to +x; one scale all three ways)
      expect(s.turn).toBeCloseTo(Math.PI / 2, 3);
      expect(s.scale[1]).toBe(s.scale[0]); expect(s.scale[2]).toBe(s.scale[0]);
      // (no higher than its ground; its buried part reaches the ground at its front edge, 0.45 of its depth out)
      expect(s.y).toBeLessThanOrEqual(heightAt(rocky, s.x, s.z) + 1e-6);
      expect(s.y - 3.5 * s.scale[0] + 0.1).toBeLessThanOrEqual(heightAt(rocky, s.x + 0.45 * 5.5 * s.scale[0], s.z) + 1e-3);
      // (and with a root this deep it stands right out of the face: its ground line at the ground it stands on)
      expect(s.y).toBeCloseTo(heightAt(rocky, s.x, s.z), 6);
    }
    // (with no outcrop piece given, none is stood; with two, each rock always gets the same one, and both are used over many rocks)
    expect(stand(rocky, pieces).some((s) => s.kind === 'outcrop')).toBe(false);
    const many: Land = { ...land, rocks: new Float32Array(Array.from({ length: 40 }, (_, i) => [-6 + (i % 5) * 3, -150 + i * 7, 0, 6, 0, 0.8, 5]).flat()) };
    const two = stand(many, [tor, knob]).filter((s) => s.kind === 'outcrop');
    expect(two).toEqual(stand(many, [tor, knob]).filter((s) => s.kind === 'outcrop'));
    expect(new Set(two.map((s) => s.piece)).size).toBe(2);
    // (and only within the circle asked for)
    expect(stand(rocky, [tor], { around: { x: 0, z: 40, radius: 12 } }).filter((s) => s.kind === 'outcrop').length).toBe(1);
  });
});
