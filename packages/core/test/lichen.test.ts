import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { build, closed, defaults, fingerprint, validate, type Recipe } from '@crag/core';

// Lichen in colonies, and ice that lets light through: both are in the surface, and both must leave a rock that has
// neither exactly as it was.
const stone = (surface: Record<string, number | string> = {}): Recipe => ({ ...defaults('boulder'), id: 't-lichen', name: 'Lichen', seed: 11, form: { width: 0.7, height: 0.5, depth: 0.6, bury: 0.05 }, surface: { ...defaults('boulder').surface, ...surface } });
const same = (a: ArrayLike<number>, b: ArrayLike<number>) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
const recorded = JSON.parse(readFileSync(new URL('../../../tests/fingerprints.json', import.meta.url), 'utf8')) as Record<string, string>;
const recipeOf = (kind: string, id: string) => JSON.parse(readFileSync(new URL(`../../../rocks/${kind}/${id}/recipe.json`, import.meta.url), 'utf8'));

describe('a rock without lichen or ice', () => {
  it('builds to the bytes recorded for it before lichen and ice were added', () => {
    for (const id of ['pebble', 'cobble']) expect(fingerprint(build(recipeOf('boulder', id))), id).toBe(recorded[id]);
  });
  it('builds the same with lichen and clear at 0 as with them absent', () => {
    expect(fingerprint(build(stone({ lichen: 0, clear: 0 })))).toBe(fingerprint(build(stone())));
    expect(build(stone({ clear: 0 })).clear).toBeUndefined();
  });
});

describe('lichen', () => {
  it('has its fields in the recipe', () => {
    expect(validate(stone({ lichen: 0.8, lichenSize: 0.2 }))).toEqual([]);
    expect(validate(stone({ lichenSize: 2 }))[0]).toMatch(/surface.lichenSize/);
  });
  it('changes the colour and the normals but not the shape, and is closed and the same twice', () => {
    const bare = build(stone()), grown = build(stone({ lichen: 0.9, lichenSize: 0.08 })), again = build(stone({ lichen: 0.9, lichenSize: 0.08 }));
    expect(fingerprint(grown)).toBe(fingerprint(again));
    grown.pieces[0].levels.forEach((l, i) => {
      const b = bare.pieces[0].levels[i];
      expect(same(l.positions, b.positions), `level ${i} positions`).toBe(true);
      expect(same(l.maps!.colour, b.maps!.colour), `level ${i} colour`).toBe(false);
      expect(closed(l).ok, `level ${i} closed`).toBe(true);
    });
    expect(same(grown.pieces[0].levels[0].maps!.normal, bare.pieces[0].levels[0].maps!.normal)).toBe(false);
  });
  it('grows more on what faces up than under an overhang', () => {
    // (the colour of each vertex of a preview, which is open to the sky everywhere: lichen's own share up and down)
    const bare = build(stone(), { quality: 'preview' }).pieces[0].levels[0], grown = build(stone({ lichen: 1, lichenSize: 0.05 }), { quality: 'preview' }).pieces[0].levels[0];
    let up = 0, upN = 0, down = 0, downN = 0;
    for (let v = 0; v < bare.positions.length; v += 3) {
      if (bare.positions[v + 1] < 0.12) continue;
      const changed = bare.colours![v] !== grown.colours![v] || bare.colours![v + 1] !== grown.colours![v + 1] || bare.colours![v + 2] !== grown.colours![v + 2] ? 1 : 0, ny = bare.normals[v + 1];
      if (ny > 0.6) { up += changed; upN++; } else if (ny < -0.6) { down += changed; downN++; }
    }
    expect(upN).toBeGreaterThan(20);
    expect(up / upN).toBeGreaterThan(0.2);
    if (downN > 10) expect(down / downN).toBeLessThan(up / upN);
  });
});

describe('clear ice', () => {
  it('is carried out onto the built rock, and changes the maps but not the shape', () => {
    const rock = build(stone({ clear: 0.8 })), opaque = build(stone());
    expect(rock.clear).toBe(0.8);
    expect(opaque.clear).toBeUndefined();
    expect(same(rock.pieces[0].levels[0].positions, opaque.pieces[0].levels[0].positions)).toBe(true);
    expect(same(rock.pieces[0].levels[0].maps!.colour, opaque.pieces[0].levels[0].maps!.colour)).toBe(false);
    // (solid ice is smoother than any rock is drawn: some of its roughness is under rock's least)
    const orm = rock.pieces[0].levels[0].maps!.orm;
    let least = 255;
    for (let i = 1; i < orm.length; i += 4) least = Math.min(least, orm[i]);
    expect(least).toBeLessThan(Math.round(255 * 0.2));
  });
});
