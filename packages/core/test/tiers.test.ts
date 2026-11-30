import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUDGET, build, closed, createRandom, fingerprint, kitOf, normalise, standLine, type Recipe, type StandPiece } from '@crag/core';
import { blockAt, createMass } from '../src/mass';

// A tall face: the canyon kit with pieces for three rows, stood along a straight line 90 m long (ten walls a row,
// nine metres apart) on level ground.
const canyon = JSON.parse(readFileSync(new URL('../../../rocks/cliff/canyon-kit/recipe.json', import.meta.url), 'utf8')) as Recipe;
const tall: Recipe = { ...canyon, form: { ...canyon.form, tiers: 3 } }, r = normalise(tall), kit = kitOf(r);
const seed = createRandom(r.seed).fork(r.kind).fork('fabric').next();
const pieces: StandPiece[] = kit.map((k) => ({ id: k.name, kind: 'cliff', width: r.form.width, height: r.form.height, depth: r.form.depth, bury: r.form.bury, role: k.role as StandPiece['role'], tier: k.tier, up: k.up, back: k.back }));
const stood = standLine([[0, 0], [90, 0]], 'right', pieces, { tiers: 3 });

describe('a kit cut for tiers', () => {
  it('gives walls, a nose and a corner for each row above the first, cut higher and further back', () => {
    expect(kit.map((k) => k.name)).toEqual(['wall-a', 'wall-b', 'wall-c', 'cap', 'nose', 'corner', 'wall-a@1', 'wall-b@1', 'wall-c@1', 'nose@1', 'corner@1', 'wall-a@2', 'wall-b@2', 'wall-c@2', 'nose@2', 'corner@2']);
    const a1 = kit.find((k) => k.name === 'wall-a@1')!, a2 = kit.find((k) => k.name === 'wall-a@2')!;
    expect([a1.tier, a1.up, a1.back, a1.at]).toEqual([1, 0.75 * 9, 1.5, 4.5]);
    expect([a2.tier, a2.up, a2.back, a2.at]).toEqual([2, 1.5 * 9, 3, 0]);
    // (no tiers: the kit is as it was)
    expect(kitOf(normalise(canyon)).map((k) => k.name)).toEqual(['wall-a', 'wall-b', 'wall-c', 'cap', 'nose', 'corner']);
  });

  it('stands each row from its own pieces, at the rise and set-back they were cut for', () => {
    for (const row of [0, 1, 2]) {
      const mine = stood.filter((s) => s.row === row);
      expect(mine.length).toBe(10);
      for (const s of mine) { expect(s.y).toBeCloseTo(0.75 * 9 * row, 9); expect(s.z).toBeCloseTo(-1.5 * row, 9); expect(row ? s.piece.endsWith(`@${row}`) : !s.piece.includes('@')).toBe(true); }
      expect([mine[0].piece, mine[9].piece]).toEqual(row ? [`nose@${row}`, `nose@${row}`] : ['nose', 'nose']);
    }
  });

  it('carries the beds and joints on across each row seam', () => {
    // Points where a piece and the piece over it both are (the upper's foot behind the lower's top), read in each
    // piece's own rock: which bed and which block of each joint set the point is in must be the same in both.
    const massOf = new Map(kit.map((k) => [k.name, createMass(r, seed, k as Parameters<typeof createMass>[2])]));
    const atOf = new Map(kit.map((k) => [k.name, k.at]));
    const rand = createRandom(7), a = new Int32Array(3), b = new Int32Array(3);
    let same = 0, beds = 0, sameAsBefore = 0, n = 0;
    for (const row of [1, 2]) {
      const lower = stood.filter((s) => s.row === row - 1), upper = stood.filter((s) => s.row === row);
      for (let place = 1; place < 9; place++) {
        const lo = lower[place], up = upper[place], first = up.piece.replace(/@\d$/, '');
        const x0 = Math.max(lo.x, up.x) - 5, x1 = Math.min(lo.x, up.x) + 5, y0 = up.y - r.form.bury, y1 = lo.y + r.form.height, z0 = lo.z - r.form.depth, z1 = up.z;
        for (let k = 0; k < 60; k++) {
          const x = rand.range(x0, x1), y = rand.range(y0, y1), z = rand.range(z0, z1);
          blockAt(massOf.get(lo.piece)!, x - lo.x + atOf.get(lo.piece)!, y - lo.y, z - lo.z, a);
          blockAt(massOf.get(up.piece)!, x - up.x + atOf.get(up.piece)!, y - up.y, z - up.z, b);
          n++;
          if (a[0] === b[0]) beds++;
          if (a[0] === b[0] && a[1] === b[1] && a[2] === b[2]) same++;
          // (and as it was: the first row's piece of the same name stood in the upper row's place)
          blockAt(massOf.get(first)!, x - up.x + atOf.get(first)!, y - up.y, z - up.z, b);
          if (a[0] === b[0]) sameAsBefore++;
        }
      }
    }
    expect(n).toBe(960);
    expect(beds).toBe(n);
    expect(same).toBe(n);
    // (with the first row's pieces again, a point is in the same bed above and below the seam no more than by chance)
    expect(sameAsBefore / n).toBeLessThan(0.5);
  });

  it('builds a raised piece as a closed solid within the cliff budget, the same bytes twice', () => {
    const one = build(tall, { piece: 'wall-a@1' }), again = build(tall, { piece: 'wall-a@1' });
    expect(one.pieces[0].name).toBe('canyon-kit-wall-a@1');
    one.pieces[0].levels.forEach((l, i) => { expect(closed(l).ok, `level ${i}`).toBe(true); expect(l.triangles).toBeLessThanOrEqual(BUDGET.cliff.triangles[i]); });
    expect(fingerprint(again)).toBe(fingerprint(one));
    // (and it is other rock than the first row's piece of the same name)
    expect(fingerprint(build(tall, { piece: 'wall-a' }))).not.toBe(fingerprint(one));
  });
});

describe('rows of a kit with no pieces of their own', () => {
  it('take the walls in turn starting one further on, so a row is not the row below again', () => {
    const plain: StandPiece[] = ['a', 'b'].map((id) => ({ id, kind: 'cliff', width: 10, height: 7, depth: 3, role: 'wall' }));
    const rows = standLine([[0, 0], [90, 0]], 'right', plain, { tiers: 3 }), order = (row: number) => rows.filter((s) => s.row === row).map((s) => s.piece).join('');
    expect(order(0)).toBe('ababababab');
    expect(order(1)).toBe('bababababa');
    expect(order(1)).not.toBe(order(0));
    expect(order(2)).not.toBe(order(1));
    // (the first row is as it always was)
    expect(standLine([[0, 0], [90, 0]], 'right', plain).map((s) => s.piece).join('')).toBe(order(0));
  });
});
