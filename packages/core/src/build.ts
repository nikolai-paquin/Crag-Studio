// From a recipe to a rock: the mass, its surface as a closed mesh, four levels of detail, and each level's maps.
//
//   recipe -> mass (blocks kept and lost) -> field -> contour (dense closed mesh)
//          -> simplify to each level's triangle budget -> unwrap -> bake that level's maps
//
// Each level has maps of its own, half the side of the level above (so all four cost a third more than level 0's
// alone): a level of 80 triangles could not keep its outline if it had to keep level 0's chart seams.
// A preview skips the levels and the maps: one mesh, coloured at its vertices, quick enough to follow a slider.
import { bake, type Maps } from './bake';
import { contour, type Solid } from './contour';
import { closed } from './check';
import { createField, createGrain, createMass, maxRound, reachOf } from './mass';
import { createRandom } from './random';
import { BUDGET, normalise, sizeClass, type Recipe, type SizeClass } from './recipe';
import { simplify } from './simplify';
import { createShade, toSrgb8 } from './surface';
import { unwrap, type Unwrapped } from './unwrap';

export interface Level extends Unwrapped {
  triangles: number;
  /** The level's baked maps (a full build), or a colour for each vertex, three sRGB bytes (a preview). */
  maps?: Maps;
  colours?: Uint8Array;
}

export interface Piece {
  name: string;
  levels: Level[];
  bounds: { min: [number, number, number]; max: [number, number, number] };
}

export interface Rock {
  id: string;
  kind: string;
  size: SizeClass;
  pieces: Piece[];
  /** What was built: blocks of rock in the mass, the unit directions of its three plane families, and milliseconds spent. */
  facts: { blocks: number; planes: number[][]; dense: number; ms: number };
}

export interface BuildOptions {
  /** 'preview': one mesh with vertex colours. 'full' (the default): four levels with maps. */
  quality?: 'preview' | 'full';
}

const GRID: Record<SizeClass, number> = { stone: 72, boulder: 96, block: 120 };
const now = () => (typeof performance !== 'undefined' ? performance.now() : 0);

/** Builds a recipe's rock. The same recipe always gives the same bytes. */
export function build(input: Recipe, options: BuildOptions = {}): Rock {
  const started = now();
  const r = normalise(input), full = (options.quality ?? 'full') === 'full';
  const rng = createRandom(r.seed).fork(r.kind);
  const mass = createMass(r, rng.fork('fabric').next());
  const size = sizeClass(r), { min, max } = mass.bounds;
  const span = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  const h = span / (full ? GRID[size] : 40);
  const round = r.weather.round * maxRound(mass), gap = r.weather.open * 0.06 * mass.thin, rough = r.break.rough * 0.03 * mass.thin;
  // The mesh is cut from a field that keeps only what the grid can hold: rounding finer than a cube, and the joints'
  // opening, are left to the maps.
  const coarse = createField(mass, { round: round >= 0.75 * h ? round : 0, gap: 0, rough });
  const fine = createField(mass, { round, gap, rough }), grain = createGrain(mass, r.break.rough * 0.0012);
  const pad = 2 * h + rough;
  // (where two sheets of surface pass through one pair of cubes the mesh can come out pinched along an edge; the
  // grid is then moved by part of a cube and the surface cut again: at most a few times, and always the same few)
  let dense: Solid | null = null;
  for (let attempt = 0; attempt < 5 && !dense; attempt++) {
    const shift = attempt * 0.23 * h;
    const tried = contour(coarse, [min[0] - pad - shift, min[1] - pad - shift * 0.7, min[2] - pad - shift * 0.4], [max[0] + pad, max[1] + pad, max[2] + pad], h);
    if (closed({ positions: tried.positions, indices: tried.indices, weld: Uint32Array.from({ length: tried.positions.length / 3 }, (_, i) => i) }).ok) dense = tried;
  }
  if (!dense) throw new Error('The surface pinches at this setting: change the seed or a spacing a little.');
  const shade = createShade(r, mass);
  const levels: Level[] = [];
  const whole = dense, bounds = (s: Solid): Piece['bounds'] => {
    const lo: [number, number, number] = [Infinity, Infinity, Infinity], hi: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < s.positions.length; i++) { lo[i % 3] = Math.min(lo[i % 3], s.positions[i]); hi[i % 3] = Math.max(hi[i % 3], s.positions[i]); }
    return { min: lo, max: hi };
  };
  if (!full) {
    const u = unwrap(whole, 2048, 1), colours = new Uint8Array(u.positions.length), rgb = new Float64Array(4);
    for (let v = 0; v < colours.length; v += 3) {
      shade(u.positions[v] - u.normals[v] * 0.002, u.positions[v + 1] - u.normals[v + 1] * 0.002, u.positions[v + 2] - u.normals[v + 2] * 0.002, rgb);
      colours[v] = toSrgb8(rgb[0]); colours[v + 1] = toSrgb8(rgb[1]); colours[v + 2] = toSrgb8(rgb[2]);
    }
    levels.push({ ...u, triangles: u.indices.length / 3, colours });
  } else {
    const budget = BUDGET[size];
    let mesh = whole;
    for (let l = 0; l < 4; l++) {
      mesh = simplify(mesh, Math.floor(budget.triangles[l] * 0.95));
      const mapSize = budget.map >> l, gutter = mapSize >= 512 ? 2 : 1;
      const u = unwrap(mesh, mapSize, gutter);
      const maps = bake(u, { size: mapSize, gutter, fine, grain, shade, search: span * [0.04, 0.07, 0.12, 0.22][l], reach: reachOf(mass) * 0.9, foot: Math.min(0.5, Math.max(0.05, 0.12 * r.form.height)) });
      levels.push({ ...u, triangles: u.indices.length / 3, maps });
    }
  }
  return {
    id: r.id, kind: r.kind, size,
    pieces: [{ name: r.id, levels, bounds: bounds(whole) }],
    facts: { blocks: mass.kept, planes: mass.fam.map((f) => [...f.n]), dense: whole.indices.length / 3, ms: now() - started },
  };
}

/** A short fingerprint of everything a rock holds (FNV-1a over its arrays, two 32-bit halves): equal for equal bytes. */
export function fingerprint(rock: Rock): string {
  let a = 0x811c9dc5, b = 0x9747b28c;
  const eat = (bytes: Uint8Array) => { for (let i = 0; i < bytes.length; i++) { a = Math.imul(a ^ bytes[i], 0x01000193); b = Math.imul(b ^ bytes[i], 0x5bd1e995) ^ (b >>> 15); } };
  const of = (arr: { buffer: ArrayBufferLike; byteOffset: number; byteLength: number }) => eat(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength));
  for (const p of rock.pieces) for (const l of p.levels) {
    of(l.positions); of(l.normals); of(l.tangents); of(l.uvs); of(l.indices); of(l.weld);
    if (l.colours) of(l.colours);
    if (l.maps) { of(l.maps.colour); of(l.maps.normal); of(l.maps.orm); of(l.maps.height); }
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}
