#!/usr/bin/env node
// The crag command: builds a recipe and writes its GLB.
//   crag export <recipe.json> [-o out/] [--levels 0,1,2,3] [--png] [--separate] [--detail 0.5]
//   crag check <recipe.json>
// It runs the built packages (npm run build first). The CLI's shape follows Foliage's foliage.mjs (same author, MIT).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2), command = args.shift();
const flag = (name) => { const i = args.indexOf(name); if (i < 0) return undefined; const v = args[i + 1]; args.splice(i, 2); return v; };
const has = (name) => { const i = args.indexOf(name); if (i < 0) return false; args.splice(i, 1); return true; };
const usage = () => { console.log('Usage:\n  crag export <recipe.json> [-o out/] [--levels 0,1,2,3] [--png] [--separate] [--detail 0.5]\n  crag check <recipe.json>'); process.exit(command ? 1 : 0); };
if (command !== 'export' && command !== 'check') usage();

let core, exporter;
try { core = await import('@crag/core'); exporter = await import('@crag/export'); } catch { console.error('The packages are not built yet: run "npm run build" first.'); process.exit(1); }

const out = flag('-o') ?? 'out', levels = flag('--levels'), png = has('--png'), separate = has('--separate');
// (--detail: how much of each level's triangle budget to spend, 0.05 to 1; lighter rock for a game that needs it)
const detailText = flag('--detail'), detail = detailText === undefined ? 1 : Number(detailText);
if (!(detail >= 0.05 && detail <= 1)) { console.error('--detail takes a number from 0.05 to 1.'); process.exit(1); }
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
  const rock = core.build(recipe, { piece: part.name, detail }), piece = rock.pieces[0], name = piece.name;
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
  listed.push(exporter.kitEntry(part, rock));
  if (separate) for (const { level } of all.levels) {
    const one = await exporter.exportGLB(rock, input, { ...options, levels: [level] });
    writeFileSync(join(resolve(out), `${name}_LOD${level}.glb`), one.glb);
    console.log(`  wrote ${join(out, `${name}_LOD${level}.glb`)} (${kb(one.glb.length)})`);
  }
}
if (command === 'export' && kit.length > 1) {
  // kit.json: what each piece is and how the pieces stand together (docs/EXPORT.md, "A kit").
  const about = exporter.kitFile(recipe, listed);
  writeFileSync(join(resolve(out), 'kit.json'), JSON.stringify(about, null, 2));
  console.log(`  wrote ${join(out, 'kit.json')}`);
}
