import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildGround, type Recipe } from '@crag/core';

const read = (path: string): Recipe => JSON.parse(readFileSync(new URL(`../../../rocks/${path}/recipe.json`, import.meta.url).pathname.replace(/%20/g, ' '), 'utf8'));
const cobbles = read('boulder/river-cobbles'), scree = read('boulder/scree-stones');

describe('buildGround', () => {
  const g = buildGround(cobbles, { size: 256, least: 0.05, most: 0.3, span: 4.8 });
  it('bakes four whole maps of the size asked for, mostly under stones', () => {
    expect(g.size).toBe(256); expect(g.span).toBe(4.8);
    for (const m of [g.colour, g.normal, g.orm, g.height]) expect(m.length).toBe(256 * 256 * 4);
    expect(g.stones).toBeGreaterThan(300); expect(g.cover).toBeGreaterThan(0.7); expect(g.cover).toBeLessThanOrEqual(1);
    expect(g.heightRange).toBeGreaterThan(0.03); expect(g.heightRange).toBeLessThan(0.4);
    // (nothing left empty; normals of unit length, pointing up out of the ground)
    let worst = 0;
    for (let i = 0; i < g.normal.length; i += 4) { const x = g.normal[i] / 127.5 - 1, y = g.normal[i + 1] / 127.5 - 1, z = g.normal[i + 2] / 127.5 - 1; worst = Math.max(worst, Math.abs(Math.hypot(x, y, z) - 1)); expect(z).toBeGreaterThan(0); expect(g.colour[i + 3]).toBe(255); }
    expect(worst).toBeLessThan(0.03);
  });
  it('is the same bytes every time, and other bytes from another seed', () => {
    const again = buildGround(cobbles, { size: 256, least: 0.05, most: 0.3, span: 4.8 }), other = buildGround(cobbles, { size: 256, least: 0.05, most: 0.3, span: 4.8, seed: 9 });
    expect(Buffer.from(again.colour).equals(Buffer.from(g.colour))).toBe(true); expect(Buffer.from(again.height).equals(Buffer.from(g.height))).toBe(true);
    expect(Buffer.from(other.height).equals(Buffer.from(g.height))).toBe(false);
  });
  it('tiles without a seam: across each edge the height steps no more than it does inside the square', () => {
    const S = g.size, h = (row: number, col: number) => g.height[(row * S + col) * 4];
    let inside = 0, acrossX = 0, acrossZ = 0;
    for (let k = 0; k < S; k++) { inside += Math.abs(h(k, S / 2) - h(k, S / 2 - 1)); acrossX += Math.abs(h(k, 0) - h(k, S - 1)); acrossZ += Math.abs(h(0, k) - h(S - 1, k)); }
    expect(acrossX).toBeLessThan(1.6 * inside + 200); expect(acrossZ).toBeLessThan(1.6 * inside + 200);
    // (a stone cut by the edge comes back in at the other side: stones are found right at every edge)
    let edge = 0; for (let k = 0; k < S; k++) { edge += g.height[(k * S) * 4 + 1] ? 1 : 0; edge += g.height[k * 4 + 1] ? 1 : 0; }
    expect(edge).toBeGreaterThan(0.5 * 2 * S);
  });
  it('takes its stones from the recipe: larger ones and fewer for a larger stone, a pattern pressed in when asked', () => {
    const coarse = buildGround(scree, { size: 256, least: 0.1, most: 0.6, span: 4.8 });
    expect(coarse.stones).toBeLessThan(g.stones);
    const plain = buildGround(cobbles, { size: 256, least: 0.01, most: 0.03, span: 1.4 }), raked = buildGround(cobbles, { size: 256, least: 0.01, most: 0.03, span: 1.4, pattern: 'rake', relief: 0.03 }), tracked = buildGround(cobbles, { size: 256, least: 0.01, most: 0.03, span: 1.4, pattern: 'tracks', relief: 0.03 });
    expect(raked.heightRange).toBeGreaterThan(plain.heightRange + 0.02); expect(tracked.heightRange).toBeGreaterThan(plain.heightRange + 0.015);
    // (a rake's ridges run down the rows: the mean height of a column differs far more from column to column than a row's does from row to row)
    const S = 256, cols = new Float64Array(S), rows = new Float64Array(S);
    for (let row = 0; row < S; row++) for (let col = 0; col < S; col++) { const v = raked.height[(row * S + col) * 4] / S; cols[col] += v; rows[row] += v; }
    const spread = (a: Float64Array) => { const mean = a.reduce((x, y) => x + y, 0) / a.length; return a.reduce((x, y) => x + (y - mean) * (y - mean), 0) / a.length; };
    expect(spread(cols)).toBeGreaterThan(5 * spread(rows));
  });
});
