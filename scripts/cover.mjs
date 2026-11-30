#!/usr/bin/env node
// How much bare ground shows through a kit stood on the test slope: a number, where the slope pictures are only
// for looking. For each kit it builds the pieces (quick preview builds), stands them with stand() on the same
// made-up land as the studio's slope page (apps/studio/src/slope.ts: keep the two the same), and from points all
// over the cliff part of the slope looks toward a viewer in front. A point whose line of sight meets no piece
// shows as ground.
//   node scripts/cover.mjs [id,id,...] [--most <percent>] [--map] [--round <degrees>] [--up <degrees>]
// With no ids, every cliff recipe that is a kit. It prints, for each, the share of the whole face that shows as
// ground and the share above the foot (more than 4 m up: the lowest row's ragged meeting with the ground is
// counted apart). With --most, it ends with an error if any kit shows more than that share above the foot; without
// it, it only reports. --map prints where the ground shows. --round and --up turn the viewer (default straight in
// front, 3 degrees above level). Needs `npm run build` first: it reads the built core.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), flag = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
const named = args.filter((a, i) => !a.startsWith('--') && !['--most', '--round', '--up'].includes(args[i - 1]));
const most = flag('--most') === undefined ? undefined : Number(flag('--most')), map = args.includes('--map');
const round = (Number(flag('--round') ?? 0) * Math.PI) / 180, up = (Number(flag('--up') ?? 3) * Math.PI) / 180;
const core = await import('@crag/core');

// The land, as in apps/studio/src/slope.ts: 160 m a side at a metre a sample, a face 14 m high at 58 degrees whose
// top edge wanders east and west along its length, flat above and below.
const size = 161, extent = 160, half = extent / 2, tall = 14, run = tall / Math.tan((58 * Math.PI) / 180);
const edgeAt = (z) => 11 * Math.sin(z / 21) + 5 * Math.sin(z / 9 + 1);
const land = { size, extent, height: new Float32Array(size * size), cliff: new Uint8Array(size * size), rocks: new Float32Array(0) };
for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
  const x = i - half, z = j - half, t = (x - edgeAt(z)) / run;
  land.height[j * size + i] = t <= 0 ? tall : t >= 1 ? 0 : tall * (1 - t);
  if (t > 0.08 && t < 0.92 && Math.abs(z) < half - 12) land.cliff[j * size + i] = 255;
}

const folder = join(root, 'rocks/cliff');
const kits = readdirSync(folder).filter((id) => existsSync(join(folder, id, 'recipe.json'))).map((id) => JSON.parse(readFileSync(join(folder, id, 'recipe.json'), 'utf8')))
  .filter((input) => (named.length ? named.join(',').split(',').includes(input.id) : core.kitOf(core.normalise(input)).length > 1));
if (!kits.length) { console.log('No such kit. node scripts/cover.mjs [id,id,...] [--most <percent>] [--map]'); process.exit(1); }

// (the viewer's direction: straight in front is down the slope, +x)
const D = [Math.cos(up) * Math.cos(round), Math.sin(up), Math.cos(up) * Math.sin(round)];
const STEPS = 28, FOOT = 20; // (steps up the face; the lowest eight are the foot, below about 4 m)
let worst = 0;
for (const input of kits) {
  const recipe = core.normalise(input), form = recipe.form, levels = new Map();
  const pieces = core.kitOf(recipe).map((part) => {
    const built = core.build(input, { quality: 'preview', piece: part.name }).pieces[0];
    levels.set(part.name, built.levels[0]);
    return { id: part.name, kind: 'cliff', width: form.width, height: form.height, depth: form.depth, bury: form.bury, role: part.role, front: built.bounds.max[2], tier: part.tier, up: part.up, back: part.back };
  });
  const stood = core.stand(land, pieces, { vary: 1 }).filter((s) => s.kind === 'cliff');
  // Every stood piece's triangles in the land's space (turned, scaled and placed as the adapter does), with a box round them.
  const meshes = stood.map((s) => {
    const level = levels.get(s.piece), P = level.positions, c = Math.cos(s.turn), sn = Math.sin(s.turn), W = new Float64Array(P.length), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < P.length; i += 3) {
      const lx = P[i] * s.scale[0], lz = P[i + 2] * s.scale[2];
      W[i] = s.x + lx * c + lz * sn; W[i + 1] = s.y + P[i + 1] * s.scale[1]; W[i + 2] = s.z - lx * sn + lz * c;
      for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], W[i + a]); hi[a] = Math.max(hi[a], W[i + a]); }
    }
    return { W, I: level.indices, lo, hi };
  });
  const hidden = (o) => {
    for (const m of meshes) {
      // (the line of sight runs toward +x, rising: a piece wholly behind or below the point cannot be met, nor one
      // the line passes to one side of)
      if (o[0] > m.hi[0] || o[1] > m.hi[1] || (D[2] >= 0 ? o[2] > m.hi[2] : o[2] < m.lo[2])) continue;
      const near = Math.max(0, (m.lo[0] - o[0]) / D[0]), far = (m.hi[0] - o[0]) / D[0], z0 = o[2] + D[2] * near, z1 = o[2] + D[2] * far;
      if (Math.max(z0, z1) < m.lo[2] || Math.min(z0, z1) > m.hi[2]) continue;
      const { W, I } = m;
      for (let t = 0; t < I.length; t += 3) {
        // A ray against a triangle: T. Möller and B. Trumbore, "Fast, minimum storage ray-triangle intersection",
        // Journal of Graphics Tools, 1997.
        const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
        const e1x = W[b] - W[a], e1y = W[b + 1] - W[a + 1], e1z = W[b + 2] - W[a + 2], e2x = W[c] - W[a], e2y = W[c + 1] - W[a + 1], e2z = W[c + 2] - W[a + 2];
        const px = D[1] * e2z - D[2] * e2y, py = D[2] * e2x - D[0] * e2z, pz = D[0] * e2y - D[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (det > -1e-12 && det < 1e-12) continue;
        const tx = o[0] - W[a], ty = o[1] - W[a + 1], tz = o[2] - W[a + 2], u = (tx * px + ty * py + tz * pz) / det;
        if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (D[0] * qx + D[1] * qy + D[2] * qz) / det;
        if (v < 0 || u + v > 1) continue;
        if ((e2x * qx + e2y * qy + e2z * qz) / det > 0.02) return true;
      }
    }
    return false;
  };
  // Points every half metre along the face and at 28 steps up it. (A point inside a piece counts as hidden: its
  // line of sight leaves through the piece's own surface.)
  const along = []; for (let z = -62; z <= 62; z += 0.5) along.push(z);
  const bare = along.map((z) => { const column = new Uint8Array(STEPS); for (let k = 0; k < STEPS; k++) { const t = 0.1 + (0.8 * (k + 0.5)) / STEPS; column[k] = hidden([edgeAt(z) + t * run, tall * (1 - t) + 0.02, z]) ? 0 : 1; } return column; });
  const share = (from, to) => (100 * bare.reduce((sum, column) => sum + column.slice(from, to).reduce((a, b) => a + b, 0), 0)) / (along.length * (to - from));
  const above = share(0, FOOT);
  worst = Math.max(worst, above);
  console.log(`${recipe.id}: ${stood.length} pieces in ${new Set(stood.map((s) => s.row)).size} rows; ground shows over ${share(0, STEPS).toFixed(1)}% of the face, ${above.toFixed(1)}% above the foot`);
  if (map) {
    // (each column 2.5 m along the face, each line a step up it; a digit is how many tenths of that cell show as ground)
    for (let k = 0; k < STEPS; k++) {
      let line = '';
      for (let i = 0; i + 5 <= along.length; i += 5) { let n = 0; for (let q = 0; q < 5; q++) n += bare[i + q][k]; line += n === 0 ? '.' : String(Math.min(9, n * 2)); }
      console.log(`  ${(tall * (1 - (0.1 + (0.8 * (k + 0.5)) / STEPS))).toFixed(1).padStart(4)} m  ${line}`);
    }
  }
}
if (most !== undefined && worst > most) { console.log(`COVER FAILED: ${worst.toFixed(1)}% of a face shows as ground above the foot, at most ${most}%`); process.exit(1); }
if (most !== undefined) console.log(`COVER PASSED (at most ${most}% above the foot)`);
