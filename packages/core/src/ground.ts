// Stone ground: gravel, shingle, cobbles, scree, as a square of baked maps that tiles without a seam.
//
// A gravel lot or a shingle beach is millions of stones. None of them can be a mesh; nearly all of them never need
// to be, because from a few paces off a stone a hand across is a few pixels. So the mass of stones is drawn as
// ground: a colour, a normal, a roughness with occlusion, and a height, baked once from a recipe's own stones, and
// laid over any area by repeating. Only the few stones near the eye are meshes, stood on top of it (the adapter's
// createScatter()); both come from one recipe, so they match.
//
// The square is made by laying stones on it one at a time, the largest first, each where it does not sit too far
// into one already laid (the "dart throwing" of R. L. Cook, "Stochastic sampling in computer graphics", ACM
// Transactions on Graphics, 1986, with the square wrapped so that a stone over one edge comes back in at the other).
// Sizes run from the smallest asked for to the largest with many more small than large, as broken and river-worn
// stone does (D. L. Turcotte, "Fractals and fragmentation", Journal of Geophysical Research, 1986). Each stone is a
// low dome, rounder or flatter-topped by the recipe's rounding, turned its own way and tilted a little; the ground's
// height at a place is the highest stone over it, or the fine stuff between stones where there is none. Colour comes
// from the same surface code as every other rock, each stone reading its own part of the rock so no two are alike.
//
// A pattern may be pressed into it: the ridges a rake leaves in a gravel garden, the ruts of wheels, or the ripples
// water leaves in sand. Waves, which wash to and fro, leave even ripples with sharp straight crests; a current, which
// runs one way, leaves ripples with a long gentle back and a short steep front, their crests bent (J. R. L. Allen,
// "Current Ripples: Their Relation to Patterns of Water and Sediment Motion", 1968).
//
// What lies on the ground need not be stones. With `shapes` it is shells (shallow ribbed fans, some lying cup
// upward) or branches (the broken fingers of coral: short knobbed rods). And `fines` is how light the fine stuff
// between is: dark grit for a gravel lot, pale for sand, where the sand is most of what shows.
import { cos, sin } from './kit';
import { unit1, unit3, vnoise } from './noise';
import { normalise, type Recipe } from './recipe';
import { createShade, hex, toSrgb8 } from './surface';

export interface GroundOptions {
  /** The side of the maps, pixels (default 1024). */
  size?: number;
  /** The side of the square of ground they cover, metres (default: sixteen of the largest stones, at least 1 m). */
  span?: number;
  /** The smallest and largest stone's width, metres (default: a quarter of the recipe's width, and its width). */
  least?: number; most?: number;
  /** How much of the ground lies under stones, 0 to 1 (default 0.92: stones touching, a little fine stuff between). */
  cover?: number;
  /** A pattern pressed into the ground: 'rake' (parallel ridges a hand apart), 'tracks' (two wheel ruts), 'ripples'
   * (the even ripples waves leave in sand) or 'current' (the lopsided, bent ripples of a current). */
  pattern?: 'none' | 'rake' | 'tracks' | 'ripples' | 'current';
  /** What lies on the ground: 'stones' (the default), 'shells' or 'branches'. */
  shapes?: 'stones' | 'shells' | 'branches';
  /** How light the fine stuff between the stones is, as a share of the rock's own colour (default 0.45). */
  fines?: number;
  /** Ripples only. `bend`: how far they bend as they run, 0 to 1 (default 0.3). `forks`: how often a crest splits
   * in two or ends, 0 (never, the default) to 1: two sets of ripples, one with a ripple more across the square than
   * the other, each showing in patches, so that where one gives way to the other the crests fork. */
  bend?: number; forks?: number;
  /** The colour of the fine stuff, '#rrggbb', where it is not the stones' own rock ground small: pale mud under
   * black nodules, sand under shells. `fines` still lightens or darkens it. */
  floor?: string;
  /** How deep the pattern is, metres (default 0.03), and for a rake how far apart its ridges are, metres (default 0.14). */
  relief?: number; pitch?: number;
  /** How far the ground swells up and down within the square, metres (default half the largest stone's width):
   * stones lie in heaps and hollows a few stones across, not on a plane. */
  swell?: number;
  seed?: number;
}

export interface Ground {
  /** The side of each map in pixels, and of the square of ground it covers in metres. */
  size: number; span: number;
  /** Four maps, RGBA bytes, row by row, the first row at z = 0: colour (sRGB); normal (x to the right, y down the
   * rows, z up out of the ground, each as 127.5 + 127.5 times the part); occlusion in red and roughness in green;
   * height in red, from 0 (the lowest place) to 255 (`heightRange` metres above it). */
  colour: Uint8Array; normal: Uint8Array; orm: Uint8Array; height: Uint8Array;
  heightRange: number;
  /** How far along x a pattern pressed into the ground repeats, as a share of the square (a rake's ridge to the
   * next; 1 for wheel ruts, which do not repeat within it; 0 where there is no pattern). Whatever lays the square
   * with a throw (the adapter's material does, so the ground never repeats) must throw it along x by whole numbers
   * of this, or the pattern's lines would break. */
  pitch: number;
  /** How many stones were laid, and the share of the ground under them. */
  stones: number; cover: number;
}

/** Bakes a tiling square of stone ground from a recipe (a boulder's, most usefully a set of small stones). */
export function buildGround(input: Recipe, options: GroundOptions = {}): Ground {
  const r = normalise(input), f = r.form, S = Math.max(64, Math.round(options.size ?? 1024));
  const most = options.most ?? f.width, least = Math.min(most, options.least ?? 0.25 * most), span = options.span ?? Math.max(1, 16 * most);
  const want = Math.min(0.98, Math.max(0.05, options.cover ?? 0.92)), pattern = options.pattern ?? 'none', relief = options.relief ?? 0.03, seed = (options.seed ?? r.seed) | 0;
  const bendBy = options.bend === undefined ? 1 : Math.min(1, Math.max(0, options.bend)) / 0.3, forks = Math.min(1, Math.max(0, options.forks ?? 0));
  const kind = options.shapes ?? 'stones', fines = options.fines ?? 0.45, round = kind === 'stones' ? r.weather.round ?? 0.5 : 1, flat = Math.min(1.2, Math.max(0.15, f.height / f.width)), long = Math.min(1.5, Math.max(0.5, f.depth / f.width));
  const s1 = (seed ^ 0x1b873593) | 0, s2 = (seed ^ 0x7ed55d16) | 0, s3 = (seed ^ 0x45d9f3b3) | 0;
  // The pattern: a height added to the ground everywhere, which the stones ride on. It repeats with the square.
  const lines = Math.max(1, Math.round(span / (options.pitch ?? 0.14)));
  // The swell: broad humps and hollows that repeat with the square (whole numbers of waves each way), on which the
  // pattern and the stones lie.
  const swell = options.swell ?? 0.5 * most, TWO_PI = 6.283185307179586, p1 = 6.2832 * unit1(11, s3), p2 = 6.2832 * unit1(12, s3), p3 = 6.2832 * unit1(13, s3), p4 = 6.2832 * unit1(14, s3);
  const swelled = (x: number, z: number) => { const u = (x / span) * TWO_PI, v = (z / span) * TWO_PI; return swell * (0.3 * sin(2 * u + p1) * sin(v + p2) + 0.25 * sin(3 * v + u + p3) + 0.2 * sin(3 * u - 2 * v + p4) + 0.12 * sin(5 * u + 4 * v + p1 + p3)); };
  // (ripples bend as they run: by whole numbers of waves along z, so the square still tiles)
  const bend = (z: number) => { const v = (z / span) * TWO_PI; return 0.5 * sin(2 * v + p2) + 0.3 * sin(5 * v + p4) + 0.2 * sin(9 * v + p1); };
  const pattern1 = (x: number, _z: number): number => {
    if (pattern === 'ripples' || pattern === 'current') {
      const lop = pattern === 'current', wander = (lop ? 0.45 : 0.16) * bendBy * bend(_z);
      // (a wave ripple: a rounded trough and a sharp crest, the same both ways. A current's: a long back, a short front)
      const one = (count: number) => {
        const t = (x / span) * count + wander, g = t - Math.floor(t);
        if (!lop) { const a = 2 * g - 1, b = a < 0 ? -a : a; return relief * (1 - b) * (1 - b); }
        return relief * (g < 0.72 ? g / 0.72 : (1 - g) / 0.28) * (0.75 + 0.25 * sin((_z / span) * TWO_PI * 3 + p3 + 6.2832 * unit1(Math.floor(t), s3)));
      };
      if (forks <= 0) return one(lines);
      // (the second set, a ripple more across the square, shows in patches: at a patch's edge the crests of the
      // two sets meet out of step, and there one forks or ends)
      const u = (x / span) * TWO_PI, v = (_z / span) * TWO_PI, patch = 0.5 + 0.3 * sin(u + 2 * v + p1) + 0.2 * sin(3 * v - 2 * u + p4), w = (patch - (0.95 - 0.7 * forks)) / 0.12, share = w <= 0 ? 0 : w >= 1 ? 1 : w * w * (3 - 2 * w);
      return share <= 0 ? one(lines) : share >= 1 ? one(lines + 1) : (1 - share) * one(lines) + share * one(lines + 1);
    }
    if (pattern === 'rake') { const t = (x / span) * lines, g = 2 * (t - Math.floor(t)) - 1, a = g < 0 ? -g : g; return relief * (1 - a * a * a); }
    if (pattern === 'tracks') { let d = 0; for (const at of [0.32, 0.68]) { const off = Math.abs(x / span - at) * span, w = 0.16; if (off < w) d -= relief * (1 - (off / w) * (off / w)); } return d + relief; }
    return 0;
  };
  const pressed = (x: number, z: number) => pattern1(x, z) + (swell ? swelled(x, z) : 0);
  // Lay the stones: sizes first (far more small than large), then each, largest first, at the first of a few
  // places tried where it is not too far into a stone already there.
  const sizes: number[] = [];
  for (let area = 0, i = 0; area < 3 * want * span * span && i < 400000; i++) { const u = unit1(i, s1), w = least + (most - least) * u * u * u; sizes.push(w); area += 0.785 * w * w * long; }
  sizes.sort((a, b) => b - a);
  const cell = Math.max(most, span / 256), bins = Math.max(1, Math.floor(span / cell)), binOf = (v: number) => ((Math.floor((v / span) * bins) % bins) + bins) % bins;
  const grid: number[][] = Array.from({ length: bins * bins }, () => []);
  // (each stone: x, z, half-width, half-length, height, the cosine and sine of its turn, its tilt each way, the ground's height under it)
  const P: number[] = [];
  const wrap = (d: number) => (d > span / 2 ? d - span : d < -span / 2 ? d + span : d);
  let covered = 0;
  for (let i = 0; i < sizes.length && covered < want * span * span; i++) {
    const a = sizes[i] / 2, b = a * (kind === 'branches' ? 0.2 + 0.12 * unit3(i, 1, 0, s2) : long * (0.8 + 0.4 * unit3(i, 1, 0, s2)));
    for (let attempt = 0; attempt < 24; attempt++) {
      const x = unit3(i, attempt, 1, s1) * span, z = unit3(i, attempt, 2, s1) * span, bx = binOf(x), bz = binOf(z);
      let free = true;
      for (let dz = -1; dz <= 1 && free; dz++) for (let dx = -1; dx <= 1 && free; dx++) for (const j of grid[((bz + dz + bins) % bins) * bins + ((bx + dx + bins) % bins)]) {
        const ox = wrap(x - P[j * 10]), oz = wrap(z - P[j * 10 + 1]), reach = kind === 'branches' ? 0.35 * (a + P[j * 10 + 2]) : 0.82 * (a + P[j * 10 + 2]);
        if (ox * ox + oz * oz < reach * reach) { free = false; break; }
      }
      if (!free) continue;
      const turn = 6.2832 * unit3(i, 3, 0, s2), k = P.length / 10;
      P.push(x, z, a, b, 2 * a * flat * (0.75 + 0.5 * unit3(i, 4, 0, s2)), cos(turn), sin(turn), (unit3(i, 5, 0, s2) - 0.5) * (1 - round), (unit3(i, 6, 0, s2) - 0.5) * (1 - round), pressed(x, z));
      grid[bz * bins + bx].push(k);
      covered += (kind === 'branches' ? 0.6 : 1) * 3.1416 * a * b;
      break;
    }
  }
  // A broken stone's outline is not an oval but a figure of five to seven sides: the directions its sides face, for
  // each count, and how far out a side lies beside the corner (so the figure fits inside the oval it replaces).
  const SIDES = [5, 6, 7].map((k) => ({ dirs: Array.from({ length: k }, (_, i) => [cos((i * 6.283185307179586) / k), sin((i * 6.283185307179586) / k)]), inner: cos(3.141592653589793 / k) }));
  const count = P.length / 10, n = S * S, tall = new Float32Array(n), owner = new Int32Array(n).fill(-1), localU = new Float32Array(n), localV = new Float32Array(n);
  let under = 0;
  for (let row = 0; row < S; row++) for (let col = 0; col < S; col++) {
    const x = ((col + 0.5) / S) * span, z = ((row + 0.5) / S) * span, bx = binOf(x), bz = binOf(z), i = row * S + col;
    // (between stones: fine stuff, a little uneven)
    let best = pressed(x, z) + 0.004 * vnoise(x * 40, 0.3, z * 40, s3), who = -1, bu = 0, bv = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const j of grid[((bz + dz + bins) % bins) * bins + ((bx + dx + bins) % bins)]) {
      const o = j * 10, ox = wrap(x - P[o]), oz = wrap(z - P[o + 1]), u = (ox * P[o + 5] + oz * P[o + 6]) / P[o + 2], v = (oz * P[o + 5] - ox * P[o + 6]) / P[o + 3];
      let q = u * u + v * v;
      if (q >= 1) continue;
      if (kind !== 'stones') {
        let h: number;
        if (kind === 'shells') {
          // (a shell: a fan from a hinge at one end, ribbed from the hinge outward, a low dome; one in three lies
          // cup upward, its rim the highest of it)
          const fan = u / (v + 1.35), ribs = 0.5 + 0.5 * sin(26 * fan + j), edge = 1 - q, dome = Math.sqrt(edge), cupped = j % 3 === 0;
          h = P[o + 9] + P[o + 4] * 0.5 * ((cupped ? 0.75 * (edge < 0.3 ? edge / 0.3 : 1) * (0.35 + 0.65 * q) : dome) * (0.86 + 0.14 * ribs) - 0.12);
        } else {
          // (a branch: a rod with rounded ends, knobbed along its length, one in three forked at one end)
          const w = j % 3 === 0 && u > 0.2 ? (v < 0 ? -v : v) * 2 - 0.9 * (u - 0.2) : v, across = w * w, knob = 1 + 0.22 * sin(u * 11 + j * 1.3);
          if (across * knob >= 1 - u * u * u * u) continue;
          h = P[o + 9] + 2 * P[o + 3] * (Math.sqrt(1 - (across * knob) / (1 - u * u * u * u)) * (0.8 + 0.2 * knob) - 0.15 + 0.3 * P[o + 7] * u);
        }
        if (h > best) { best = h; who = j; bu = u * P[o + 2]; bv = v * P[o + 3]; }
        continue;
      }
      if (round < 0.95) {
        // (how far out toward its nearest side the place is, squared, in place of how far out from its middle)
        const shape = SIDES[j % 3]; let m = 0;
        // (each side at its own distance, so no two stones are the same figure and none is a regular one)
        for (let k = 0; k < shape.dirs.length; k++) { const d = shape.dirs[k], t = (d[0] * u + d[1] * v) / (0.72 + 0.07 * ((j * 7 + k * 13) % 5)); if (t > m) m = t; }
        const sided = m * m;
        if (sided >= 1 && round < 0.5) continue;
        q += (sided - q) * (1 - round);
        if (q >= 1) continue;
      }
      // (a dome: a rounded stone's is half an egg; a broken one's has a flatter top and steeper sides, and leans)
      // (the broken one: a flat top with a chamfer round it, half the way in: no side is a wall, which would show as a
      // smear when the ground is drawn with depth)
      const egg = Math.sqrt(1 - q), edge = (1 - q) / 0.5, flatTop = edge >= 1 ? 1 : edge * (2 - edge), slab = 0.55 * flatTop + 0.45 * egg, skin = 0.07 * vnoise(u * 3.1 + j * 1.7, v * 3.1 - j * 0.9, j * 0.37, s3) + 0.035 * vnoise(u * 9.3 + j, v * 9.3, j * 0.61, s3);
      // (a stone's skin is lumpy, and a broken stone has a crease across it where two of its faces meet)
      const across = P[o + 7] * u - P[o + 8] * v, crease = round < 0.6 ? 0.18 * (1 - round) * (across < 0 ? -across : across) : 0;
      const h = P[o + 9] + P[o + 4] * ((slab + (egg - slab) * round) * (1 + 0.6 * (P[o + 7] * u + P[o + 8] * v)) - crease + skin * (0.4 + 0.6 * (1 - round)) - 0.22);
      if (h > best) { best = h; who = j; bu = u * P[o + 2]; bv = v * P[o + 3]; }
    }
    tall[i] = best; owner[i] = who; localU[i] = bu; localV[i] = bv;
    if (who >= 0) under++;
  }
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < n; i++) { if (tall[i] < low) low = tall[i]; if (tall[i] > high) high = tall[i]; }
  const range = Math.max(1e-4, high - low), texel = span / S;
  // Occlusion: a place lower than the ground round it is in a hollow between stones, and darker. The ground round
  // it is the mean height over a square about a small stone across, found by two passes of a running sum.
  const reachPx = Math.max(1, Math.round((0.5 * least + 0.15 * most) / texel)), mean = new Float32Array(n), pass = new Float32Array(n);
  for (let row = 0; row < S; row++) { let sum = 0; for (let k = -reachPx; k <= reachPx; k++) sum += tall[row * S + ((k + S * 8) % S)]; for (let col = 0; col < S; col++) { pass[row * S + col] = sum / (2 * reachPx + 1); sum += tall[row * S + ((col + reachPx + 1) % S)] - tall[row * S + ((col - reachPx + S * 8) % S)]; } }
  for (let col = 0; col < S; col++) { let sum = 0; for (let k = -reachPx; k <= reachPx; k++) sum += pass[((k + S * 8) % S) * S + col]; for (let row = 0; row < S; row++) { mean[row * S + col] = sum / (2 * reachPx + 1); sum += pass[((row + reachPx + 1) % S) * S + col] - pass[((row - reachPx + S * 8) % S) * S + col]; } }
  // Colour: the recipe's own surface, each stone read at a place of its own in the rock, in its own frame.
  let current = 0;
  const shade = createShade(r, { seed: r.seed, bedN: [0, 1, 0], along: [1, 0, 0], block: (_x, _y, _z, out) => { out[0] = current; out[1] = current * 31; out[2] = current * 17; } }, 2.5 * texel);
  const floor = options.floor && /^#[0-9a-fA-F]{6}$/.test(options.floor) ? hex(options.floor) : null;
  const vary = r.surface.tintVary ?? 0.3, colour = new Uint8Array(n * 4), normal = new Uint8Array(n * 4), orm = new Uint8Array(n * 4), height = new Uint8Array(n * 4), rgb = new Float64Array(4), depth = 0.5 * least * flat + 0.01;
  for (let row = 0; row < S; row++) for (let col = 0; col < S; col++) {
    const i = row * S + col, east = tall[row * S + ((col + 1) % S)], west = tall[row * S + ((col + S - 1) % S)], south = tall[((row + 1) % S) * S + col], north = tall[((row + S - 1) % S) * S + col];
    let nx = -(east - west) / (2 * texel), nz = -(south - north) / (2 * texel), ny = 1;
    const len = Math.sqrt(nx * nx + nz * nz + 1); nx /= len; nz /= len; ny /= len;
    const who = owner[i], hollow = (mean[i] - tall[i]) / depth, ao = 1 - 0.75 * (hollow <= 0 ? 0 : hollow >= 1 ? 1 : hollow);
    if (who >= 0) {
      current = who + 1; shade(localU[i] + who * 3.7, tall[i] - P[who * 10 + 9] + who * 1.3, localV[i] - who * 2.9, nx, ny, nz, rgb);
      // (no two stones of a beach are one colour: each is lighter or darker, and warmer or cooler, by the recipe's own variation)
      const gain = 1 + 0.9 * vary * (unit1(who, s3) - 0.5), warm = 0.3 * vary * (unit1(who + 9001, s3) - 0.5);
      rgb[0] *= gain * (1 + warm); rgb[1] *= gain; rgb[2] *= gain * (1 - warm);
    }
    else {
      // (the fine stuff: the rock's own colour, darker and duller, as grit and dirt between stones are)
      current = 0; shade(col * texel, 0, row * texel, 0, 1, 0, rgb);
      if (floor) { const m = 0.9 + 0.2 * vnoise(col * texel * 7, 1.9, row * texel * 7, s2); rgb[0] = floor[0] * m; rgb[1] = floor[1] * m; rgb[2] = floor[2] * m; }
      const grit = fines + 0.2 * vnoise(col * texel * 60, 0.7, row * texel * 60, s3);
      rgb[0] *= grit; rgb[1] *= grit; rgb[2] *= grit; rgb[3] = 0.95;
    }
    colour[i * 4] = toSrgb8(rgb[0]); colour[i * 4 + 1] = toSrgb8(rgb[1]); colour[i * 4 + 2] = toSrgb8(rgb[2]); colour[i * 4 + 3] = 255;
    normal[i * 4] = Math.round(127.5 + 127.5 * nx); normal[i * 4 + 1] = Math.round(127.5 + 127.5 * nz); normal[i * 4 + 2] = Math.round(127.5 + 127.5 * ny); normal[i * 4 + 3] = 255;
    orm[i * 4] = Math.round(255 * ao); orm[i * 4 + 1] = Math.round(255 * rgb[3]); orm[i * 4 + 2] = 0; orm[i * 4 + 3] = 255;
    height[i * 4] = Math.round((255 * (tall[i] - low)) / range); height[i * 4 + 1] = who >= 0 ? 255 : 0; height[i * 4 + 2] = 0; height[i * 4 + 3] = 255;
  }
  return { size: S, span, colour, normal, orm, height, heightRange: range, pitch: pattern === 'rake' || pattern === 'ripples' || pattern === 'current' ? 1 / lines : pattern === 'tracks' ? 1 : 0, stones: count, cover: under / n };
}
