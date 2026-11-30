import { describe, expect, it } from 'vitest';
import { build, buildGround, COVERS, defaults, dress, fingerprint, normalise, validate, type Recipe } from '@crag/core';

// Rock in the sea: the covers of a shore and a sea floor, the weathering water does, and the grounds of a sea bed.
const stone = (surface: Record<string, number | string> = {}): Recipe => ({ ...defaults('boulder'), id: 't-sea', name: 'Sea', seed: 5, surface: { ...defaults('boulder').surface, ...surface } });
const land = (shape: string, weather: Record<string, number> = {}): Recipe => ({ ...defaults('landform'), id: 't-land', name: 'Land', seed: 9, form: { ...defaults('landform').form, shape, width: 2.6, height: 2, depth: 2.2, bury: 0.3 }, weather: { ...defaults('landform').weather, ...weather } });
const same = (a: ArrayLike<number>, b: ArrayLike<number>) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };

describe('sea covers', () => {
  it('are fields of the surface, each from 0 to 1, with the tide a height', () => {
    expect(validate(stone({ tide: 1.2, splash: 0.5, barnacles: 0.6, mussels: 0.4, algae: 0.5, coralline: 0.3, silt: 0.2, crust: 0.1 }))).toEqual([]);
    expect(validate(stone({ barnacles: 1.5 }))[0]).toMatch(/surface.barnacles/);
    for (const k of ['tide', 'splash', 'barnacles', 'mussels', 'algae', 'coralline', 'silt', 'crust']) expect(COVERS, k).toContain(k);
  });
  it('colour the rock and leave its shape alone', () => {
    const bare = build(stone(), { quality: 'preview' }).pieces[0].levels[0];
    for (const cover of [{ tide: 0.6, barnacles: 0.9, splash: 0.8 }, { mussels: 1 }, { algae: 1 }, { coralline: 1 }, { silt: 1 }, { crust: 1 }] as Record<string, number>[]) {
      const got = build(stone(cover), { quality: 'preview' }).pieces[0].levels[0];
      expect(same(got.positions, bare.positions), JSON.stringify(cover)).toBe(true);
      expect(same(got.colours!, bare.colours!), JSON.stringify(cover)).toBe(false);
    }
  });
  it('stay with a shape when it is put in another rock', () => {
    const made = dress(stone({ tide: 1.1, barnacles: 0.7 }), { ...stone(), surface: { ...defaults('boulder').surface, colour: '#ffffff' } });
    expect(made.surface.tide).toBe(1.1); expect(made.surface.barnacles).toBe(0.7); expect(made.surface.colour).toBe('#ffffff');
  });
});

describe('water\'s weathering', () => {
  it('scallops cut the mesh; borings are left to the maps', () => {
    const plain = build(land('dome'), { quality: 'preview' }), cupped = build(land('dome', { scallops: 1 }), { quality: 'preview' }), bored = build(land('dome', { borings: 1 }), { quality: 'preview' });
    expect(fingerprint(cupped)).not.toBe(fingerprint(plain));
    expect(same(bored.pieces[0].levels[0].positions, plain.pieces[0].levels[0].positions)).toBe(true);
    expect(normalise(land('dome', { scallops: 1 })).weather.scallops).toBe(1);
  });
});

describe('sea-bed ground', () => {
  const pebbles: Recipe = { ...stone(), form: { ...defaults('boulder').form, width: 0.07, height: 0.05, depth: 0.06, bury: 0.005 } };
  it('takes the ripples of waves and of a current, which repeat along x by whole ripples', () => {
    const flat = buildGround(pebbles, { size: 128, span: 1, cover: 0.1 }), waves = buildGround(pebbles, { size: 128, span: 1, cover: 0.1, pattern: 'ripples', pitch: 0.1, relief: 0.03 }), run = buildGround(pebbles, { size: 128, span: 1, cover: 0.1, pattern: 'current', pitch: 0.2, relief: 0.03 });
    expect(flat.pitch).toBe(0); expect(waves.pitch).toBeCloseTo(0.1, 6); expect(run.pitch).toBeCloseTo(0.2, 6);
    expect(waves.heightRange).toBeGreaterThan(flat.heightRange); expect(same(waves.height, run.height)).toBe(false);
  });
  it('forks and bends its ripples only when asked: the plain pattern is as it was', () => {
    const plain = buildGround(pebbles, { size: 128, span: 1, cover: 0.1, pattern: 'ripples', pitch: 0.1, relief: 0.03 }), same1 = buildGround(pebbles, { size: 128, span: 1, cover: 0.1, pattern: 'ripples', pitch: 0.1, relief: 0.03, forks: 0 });
    const forked = buildGround(pebbles, { size: 128, span: 1, cover: 0.1, pattern: 'ripples', pitch: 0.1, relief: 0.03, forks: 0.8 }), bent = buildGround(pebbles, { size: 128, span: 1, cover: 0.1, pattern: 'ripples', pitch: 0.1, relief: 0.03, bend: 0.9 });
    expect(same(same1.height, plain.height)).toBe(true); expect(same(forked.height, plain.height)).toBe(false); expect(same(bent.height, plain.height)).toBe(false);
    expect(forked.pitch).toBeCloseTo(0.1, 6);
  });
  it('lays shells or branches in place of stones, and takes a colour for the fine stuff between', () => {
    const stones = buildGround(pebbles, { size: 128, span: 0.6 }), shells = buildGround(pebbles, { size: 128, span: 0.6, shapes: 'shells' }), branches = buildGround(pebbles, { size: 128, span: 0.6, shapes: 'branches' });
    expect(shells.stones).toBeGreaterThan(10); expect(branches.stones).toBeGreaterThan(10);
    expect(same(shells.height, stones.height)).toBe(false); expect(same(branches.height, shells.height)).toBe(false);
    const sandy = buildGround(pebbles, { size: 128, span: 1, cover: 0.1, floor: '#e0d0a0', fines: 0.9 }), gritty = buildGround(pebbles, { size: 128, span: 1, cover: 0.1 });
    expect(same(sandy.height, gritty.height)).toBe(true); expect(same(sandy.colour, gritty.colour)).toBe(false);
    // (and the same ground twice is the same bytes)
    expect(same(buildGround(pebbles, { size: 128, span: 0.6, shapes: 'shells' }).colour, shells.colour)).toBe(true);
  });
});
