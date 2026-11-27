import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { BUDGET, build, closed, defaults, fingerprint, flatShare, kitOf, mapSize, normalise, silhouette, validate, type Recipe } from '@crag/core';

// Every recipe in rocks/, as the gate reads them.
const recipes: Recipe[] = [];
const walk = (dir: string) => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) walk(p); else if (f === 'recipe.json') recipes.push(JSON.parse(readFileSync(p, 'utf8'))); } };
walk(new URL('../../../rocks', import.meta.url).pathname.replace(/%20/g, ' '));

describe('build', () => {
  it('finds the recipes, all valid', () => {
    expect(recipes.length).toBeGreaterThan(0);
    for (const r of recipes) expect(validate(r), r.id).toEqual([]);
  });
  for (const recipe of recipes) describe(recipe.id, () => {
    const rock = build(recipe), levels = rock.pieces[0].levels, budget = BUDGET[rock.size];
    it('has four levels within budget, each closed and facing out', () => {
      expect(levels.length).toBe(4);
      levels.forEach((l, i) => {
        expect(l.triangles, `level ${i}`).toBeLessThanOrEqual(budget.triangles[i]);
        expect(closed(l), `level ${i}`).toMatchObject({ ok: true, openEdges: 0, sharedEdges: 0, zeroTriangles: 0, pinched: 0 });
        expect(l.maps!.size).toBe(mapSize(rock.size, i));
      });
    });
    it('keeps its outline and its volume down the levels', () => {
      const least = [1, 0.97, 0.94, 0.88], volume = closed(levels[0]).volume;
      levels.forEach((l, i) => {
        expect(silhouette(levels[0], l), `level ${i}`).toBeGreaterThanOrEqual(least[i]);
        expect(Math.abs(closed(l).volume - volume) / volume, `level ${i}`).toBeLessThan(0.05);
      });
    });
    it('has whole maps: charts that do not overlap, unit normals, nothing left empty', () => {
      for (const l of levels) {
        const m = l.maps!;
        expect(m.overlap).toBeLessThan(0.005);
        expect(m.cover).toBeGreaterThan(0.25);
        for (let i = 0; i < m.normal.length; i += 4 * 37) {
          const x = m.normal[i] / 127.5 - 1, y = m.normal[i + 1] / 127.5 - 1, z = m.normal[i + 2] / 127.5 - 1;
          expect(Math.abs(Math.hypot(x, y, z) - 1)).toBeLessThan(0.06);
          expect(m.colour[i + 3]).toBe(255);
        }
      }
    });
    it('reaches below the ground line by at least its bury depth', () => {
      const r = { ...defaults(recipe.kind).form, ...recipe.form };
      expect(rock.pieces[0].bounds.min[1]).toBeLessThanOrEqual(-r.bury + 1e-6);
    });
    it('keeps a share of its surface along its beds, joints and broken faces', () => {
      expect(flatShare(levels[0], rock.facts.planes)).toBeGreaterThan(0.2);
    });
    it('builds the same bytes every time, and a preview too', () => {
      expect(fingerprint(build(recipe))).toBe(fingerprint(rock));
      const a = build(recipe, { quality: 'preview' }), b = build(recipe, { quality: 'preview' });
      expect(fingerprint(a)).toBe(fingerprint(b));
      expect(a.pieces[0].levels.length).toBe(1);
      expect(closed(a.pieces[0].levels[0]).ok).toBe(true);
      expect(a.pieces[0].levels[0].colours!.length).toBe(a.pieces[0].levels[0].positions.length);
    });
    it('changes with the seed, and one layer at a time', () => {
      expect(fingerprint(build({ ...recipe, seed: recipe.seed + 1 }, { quality: 'preview' }))).not.toBe(fingerprint(build(recipe, { quality: 'preview' })));
      // (a colour changes no geometry)
      const p = build(recipe, { quality: 'preview' }), q = build({ ...recipe, surface: { ...recipe.surface, colour: '#335577' } } as Recipe, { quality: 'preview' });
      expect(Buffer.from(q.pieces[0].levels[0].positions.buffer).equals(Buffer.from(p.pieces[0].levels[0].positions.buffer))).toBe(true);
      expect(Buffer.from(q.pieces[0].levels[0].colours!.buffer).equals(Buffer.from(p.pieces[0].levels[0].colours!.buffer))).toBe(false);
    });
  });
  it('builds across the sliders without ever opening the mesh', () => {
    const base = defaults('boulder');
    const tries: Partial<Recipe>[] = [
      { form: { ...base.form, width: 0.5, height: 0.4, depth: 0.45 } },
      { fabric: { ...base.fabric, dip: 35, jointAngle: 60, beds: 0.2 }, weather: { round: 1, open: 1, recess: 1 } },
      { break: { loss: 1, depth: 3, rough: 1, chips: 12, chipDepth: 1 }, seed: 99 },
      { fabric: { ...base.fabric, beds: 1.5, jointA: 2, jointB: 2 } },
      { weather: { round: 0, open: 0, recess: 0 }, break: { loss: 0, depth: 1, rough: 0, chips: 0, chipDepth: 0 } },
      { ...defaults('cliff'), seed: 4 },
      { ...defaults('cliff'), seed: 9, weather: { round: 1, open: 1, recess: 1 }, break: { loss: 1, depth: 3, rough: 1, chips: 4, chipDepth: 0.5 } },
    ];
    for (const t of tries) {
      const rock = build({ ...base, ...t } as Recipe, { quality: 'preview' });
      expect(closed(rock.pieces[0].levels[0]).ok, JSON.stringify(t)).toBe(true);
    }
  });
});

describe('build at the ends of the sliders', () => {
  it('closes every level of the block with its rounding and its loss turned right up', () => {
    const block = recipes.find((r) => r.id === 'block') ?? defaults('boulder');
    for (const weather of [{ round: 1, open: 1, recess: 1 }, { round: 0.85, open: 0, recess: 0.3 }]) for (const seed of [block.seed, 5, 11]) {
      const rock = build({ ...block, seed, weather, break: { loss: 0.9, depth: 2, rough: 0.6, chips: 8, chipDepth: 0.6 } } as Recipe);
      for (const l of rock.pieces[0].levels) expect(closed(l).ok, `${JSON.stringify(weather)} seed ${seed}`).toBe(true);
    }
  });

  describe('a kit', () => {
    const one = defaults('cliff'), kit = { ...one, id: 'kit', form: { ...one.form, variants: 3 } } as Recipe;
    it('is one piece for a boulder or a cliff of one variant; walls, a cap, a nose and a corner for more', () => {
      expect(kitOf(normalise(defaults('boulder'))).map((k) => k.name)).toEqual(['piece']);
      expect(kitOf(one).map((k) => k.name)).toEqual(['piece']);
      expect(kitOf(kit).map((k) => `${k.name} ${k.at} ${k.turned} ${k.role}`)).toEqual(['wall-a 0 false wall', 'wall-b 10 false wall', 'wall-c 20 false wall', 'cap 30 false cap', 'nose 50 true nose', 'corner 70 true corner']);
      expect(() => build(kit, { quality: 'preview', piece: 'arch' })).toThrow(/no piece called "arch"/);
    });
    it('builds every piece closed, named after the recipe, and a piece the same bytes twice', () => {
      for (const k of kitOf(kit)) {
        const rock = build(kit, { quality: 'preview', piece: k.name });
        expect(rock.pieces[0].name).toBe(`kit-${k.name}`);
        expect(closed(rock.pieces[0].levels[0]).ok, k.name).toBe(true);
      }
      expect(fingerprint(build(kit, { quality: 'preview', piece: 'wall-b' }))).toBe(fingerprint(build(kit, { quality: 'preview', piece: 'wall-b' })));
      expect(fingerprint(build(kit, { quality: 'preview', piece: 'wall-b' }))).not.toBe(fingerprint(build(kit, { quality: 'preview', piece: 'wall-a' })));
    });
    it('cuts its walls side by side from one rock: where one ends the next begins, and none turns back at its ends', () => {
      const [a, b] = ['wall-a', 'wall-b'].map((piece) => build(kit, { quality: 'preview', piece }).pieces[0].bounds);
      // (a's right end in the row is b's left end, to within the mesh's own step and a block's lean)
      expect(Math.abs(a.max[0] - (10 + b.min[0]))).toBeLessThan(1.2);
      // (a wall keeps its full depth to its very ends: a nose, whose ends turn back, is no deeper at its middle)
      const nose = build(kit, { quality: 'preview', piece: 'nose' }).pieces[0].levels[0].positions, wall = build(kit, { quality: 'preview', piece: 'wall-a' }).pieces[0].levels[0].positions;
      const frontNear = (p: Float32Array, x0: number, x1: number) => { let z = -Infinity; for (let i = 0; i < p.length; i += 3) if (p[i] >= x0 && p[i] <= x1 && p[i + 1] > 1 && p[i + 1] < 5) z = Math.max(z, p[i + 2]); return z; };
      expect(frontNear(wall, 4.2, 4.9)).toBeGreaterThan(frontNear(nose, 4.2, 4.9) + 0.5);
    });
    it('gives a cap whose top falls away behind its brow, and a corner whose face goes round', () => {
      const of = (piece: string) => build(kit, { quality: 'preview', piece }).pieces[0].levels[0].positions;
      const top = (p: Float32Array, z0: number, z1: number) => { let y = -Infinity; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]) < 3 && p[i + 2] >= z0 && p[i + 2] <= z1) y = Math.max(y, p[i + 1]); return y; };
      // (near its back a cap's top is well below a wall's)
      expect(top(of('wall-a'), -2.6, -2) - top(of('cap'), -2.6, -2)).toBeGreaterThan(0.4);
      // (a corner's face near its ends stands metres further back than a wall's, and its body is deeper)
      const front = (p: Float32Array, x0: number, x1: number) => { let z = -Infinity; for (let i = 0; i < p.length; i += 3) if (p[i] >= x0 && p[i] <= x1 && p[i + 1] > 1 && p[i + 1] < 4) z = Math.max(z, p[i + 2]); return z; };
      expect(front(of('wall-a'), 4.2, 4.9) - front(of('corner'), 4.2, 4.9)).toBeGreaterThan(1);
      let back = 0;
      const c = of('corner');
      for (let i = 2; i < c.length; i += 3) back = Math.min(back, c[i]);
      expect(back).toBeLessThan(-4.5);
    });
  });
});
