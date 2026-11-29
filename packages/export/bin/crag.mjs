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
const recipe = core.normalise(input), kit = core.kitOf(recipe);
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
if (command === 'export') mkdirSync(resolve(out), { recursive: true });
const listed = [];
// (a recipe that gives a kit is written piece by piece, each its own GLB, with kit.json saying how they stand together)
for (const part of kit) {
  const rock = core.build(recipe, { piece: part.name }), piece = rock.pieces[0], name = piece.name;
  console.log(`${recipe.name}${kit.length > 1 ? `, ${part.name}` : ''} (${rock.size}): ${rock.facts.blocks} blocks, built in ${Math.round(rock.facts.ms)} ms, fingerprint ${core.fingerprint(rock)}`);
  piece.levels.forEach((l, i) => {
    const c = core.closed(l);
    console.log(`  ${name} level ${i}: ${l.triangles} triangles, ${l.charts} charts, map ${l.maps.size}, ${c.ok ? 'closed' : 'NOT CLOSED'}, outline ${core.silhouette(piece.levels[0], l).toFixed(3)}`);
  });
  if (command !== 'export') continue;
  const options = { pictures: png ? 'png' : 'jpeg', ...(levels ? { levels: levels.split(',').map(Number) } : {}) };
  const all = await exporter.exportGLB(rock, input, options);
  writeFileSync(join(resolve(out), `${name}.glb`), all.glb);
  console.log(`  wrote ${join(out, `${name}.glb`)} (${kb(all.glb.length)})`);
  listed.push({ name: part.name, file: `${name}.glb`, role: part.role, at: part.at, min: piece.bounds.min.map((v) => +v.toFixed(3)), max: piece.bounds.max.map((v) => +v.toFixed(3)), ...(piece.ports ? { ports: piece.ports.map((q) => ({ x: +q.x.toFixed(3), y: +q.y.toFixed(3), z: +q.z.toFixed(3), out: q.out })) } : {}) });
  if (separate) for (const { level } of all.levels) {
    const one = await exporter.exportGLB(rock, input, { ...options, levels: [level] });
    writeFileSync(join(resolve(out), `${name}_LOD${level}.glb`), one.glb);
    console.log(`  wrote ${join(out, `${name}_LOD${level}.glb`)} (${kb(one.glb.length)})`);
  }
}
if (command === 'export' && kit.length > 1) {
  // kit.json: what each piece is and how the pieces stand together (docs/EXPORT.md, "A kit").
  const about = { generator: 'crag', id: recipe.id, width: recipe.form.width, height: recipe.form.height, depth: recipe.form.depth, bury: recipe.form.bury,
    joins: 'Walls stand in a row along x, each a width from the last, faces along +z. In the order listed they are cut side by side from one rock and join exactly; in any other order two walls meet at a joint and want about a tenth of a width of overlap. A cap is a wall for the rim of a face: stand it lower, its brow just above the ground behind, and its top goes under that ground at its back. A nose ends a row or stands by itself. A corner, a half-round buttress, stands where a face bends outward. Stand every piece of a row at the same height and the beds run through.',
    pieces: listed };
  writeFileSync(join(resolve(out), 'kit.json'), JSON.stringify(about, null, 2));
  console.log(`  wrote ${join(out, 'kit.json')}`);
}
