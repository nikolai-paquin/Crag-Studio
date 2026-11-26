#!/usr/bin/env node
// The crag command: builds a recipe and writes its GLB.
//   crag export <recipe.json> [-o out/] [--levels 0,1,2,3] [--png] [--separate]
//   crag check <recipe.json>
// It runs the built packages (npm run build first). The CLI's shape follows Foliage's foliage.mjs (same author, MIT).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2), command = args.shift();
const flag = (name) => { const i = args.indexOf(name); if (i < 0) return undefined; const v = args[i + 1]; args.splice(i, 2); return v; };
const has = (name) => { const i = args.indexOf(name); if (i < 0) return false; args.splice(i, 1); return true; };
const usage = () => { console.log('Usage:\n  crag export <recipe.json> [-o out/] [--levels 0,1,2,3] [--png] [--separate]\n  crag check <recipe.json>'); process.exit(command ? 1 : 0); };
if (command !== 'export' && command !== 'check') usage();

let core, exporter;
try { core = await import('@crag/core'); exporter = await import('@crag/export'); } catch { console.error('The packages are not built yet: run "npm run build" first.'); process.exit(1); }

const out = flag('-o') ?? 'out', levels = flag('--levels'), png = has('--png'), separate = has('--separate');
const file = args[0];
if (!file) usage();
const input = JSON.parse(readFileSync(resolve(file), 'utf8'));
const problems = core.validate(input);
if (problems.length) { console.error(`Not a valid recipe:\n- ${problems.join('\n- ')}`); process.exit(1); }
const recipe = core.normalise(input), rock = core.build(recipe);
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
console.log(`${recipe.name} (${rock.size}): ${rock.facts.blocks} blocks, built in ${Math.round(rock.facts.ms)} ms, fingerprint ${core.fingerprint(rock)}`);
for (const piece of rock.pieces) piece.levels.forEach((l, i) => {
  const c = core.closed(l);
  console.log(`  ${piece.name} level ${i}: ${l.triangles} triangles, ${l.charts} charts, map ${l.maps.size}, ${c.ok ? 'closed' : 'NOT CLOSED'}, outline ${core.silhouette(piece.levels[0], l).toFixed(3)}`);
});
if (command === 'export') {
  mkdirSync(resolve(out), { recursive: true });
  const options = { pictures: png ? 'png' : 'jpeg', ...(levels ? { levels: levels.split(',').map(Number) } : {}) };
  const all = await exporter.exportGLB(rock, input, options);
  writeFileSync(join(resolve(out), `${recipe.id}.glb`), all.glb);
  console.log(`  wrote ${join(out, `${recipe.id}.glb`)} (${kb(all.glb.length)})`);
  if (separate) for (const { level } of all.levels) {
    const one = await exporter.exportGLB(rock, input, { ...options, levels: [level] });
    writeFileSync(join(resolve(out), `${recipe.id}_LOD${level}.glb`), one.glb);
    console.log(`  wrote ${join(out, `${recipe.id}_LOD${level}.glb`)} (${kb(one.glb.length)})`);
  }
}
