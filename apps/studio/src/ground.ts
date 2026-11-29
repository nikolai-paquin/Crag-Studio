// The studio's stone ground page: a large land covered in stone (a gravel lot, raked gravel, a dry riverbed, a
// shingle beach, a scree slope), drawn the way a game should draw it, with its cost printed.
//   the ground   one baked square of stones (core's buildGround()), laid over the whole land in patches that never repeat
//   the stones   real stones stood only round the eye (the adapter's createScatter()), a capped number of them
// Each ground is a file, grounds/<id>/ground.json: which recipe its stones are, which rock they are in, how the
// square is baked and drawn, which stones are stood on it and how, and the shape of the land it is shown on.
// This page builds what it shows when it opens (the ground's maps and a handful of stones); a game would bake and
// export them beforehand (`crag ground`, `crag export`).
//
// Address (ground.html): ?scene=<id> (default dry-riverbed), &walk=0 to stand still, &shot to hold still and set
// window.__ready. Keys: 1 to 5 the grounds, g the stones on and off, space to stop or start walking, b to measure
// again. Scripts drive it through window.cragGround.
import * as THREE from 'three';
import { build, buildGround, dress, kitOf, normalise, type GroundOptions, type Recipe, type Rock } from '@crag/core';
import { createGroundMaterial, createScatter, type GroundMaterial, type GroundMaterialOptions, type Scatter, type ScatterOptions } from '@crag/three';

const files = import.meta.glob('../../../rocks/**/recipe.json', { eager: true, import: 'default' }) as Record<string, Recipe>;
const recipe = (id: string) => { const r = Object.values(files).find((f) => f.id === id); if (!r) throw new Error(`No recipe called ${id}.`); return r; };
/** One recipe's stones in another's rock, keeping the stones' own sharpness (a broken stone stays broken in any rock). */
const inRock = (stones: string, rock?: string): Recipe => { const a = recipe(stones); if (!rock) return a; const made = dress(a, recipe(rock)); made.weather = { ...made.weather, round: normalise(a).weather.round }; return made; };
/** Every stone of a recipe (a set's pieces, or its one). */
const stonesOf = (r: Recipe): Rock[] => kitOf(normalise(r)).map((k) => build(r, { piece: k.name }));

/** A ground as its file gives it. */
interface GroundFile {
  id: string; name: string; stones: string; rock?: string; bake: GroundOptions; material?: GroundMaterialOptions;
  scatter: { stones: string; rock?: string; options: ScatterOptions; larger?: { by: number; base: number } }[];
  land: { shape: 'flat' | 'lot' | 'bars' | 'beach' | 'lobes'; slope?: number; roll?: number }; sky: string; water?: number;
}
const grounds = Object.values(import.meta.glob('../../../grounds/*/ground.json', { eager: true, import: 'default' }) as Record<string, GroundFile>);
const ORDER = ['gravel-lot', 'raked-gravel', 'dry-riverbed', 'shingle-beach', 'scree-slope'];
grounds.sort((a, b) => (ORDER.indexOf(a.id) + 99) % 99 - (ORDER.indexOf(b.id) + 99) % 99 || a.name.localeCompare(b.name));

interface Scene {
  name: string;
  ground: () => Recipe; bake: GroundOptions; material?: GroundMaterialOptions;
  scatter: { stones: () => Recipe; options: ScatterOptions }[];
  height: (x: number, z: number) => number;
  sky: string; water?: number; shape: string;
}
// The land's own relief, which stone ground never lacks. A beach is built by waves into ridges along the shore (a
// storm berm high up, lower ones below) with cusps scalloped along the water's edge; a riverbed into bars and
// channels; a gravel lot is dished and humped where wheels go; a scree lies in lobes down the slope.
const beachRelief = (x: number, z: number) => 0.55 * Math.exp(-((x - 16) * (x - 16)) / 30) + 0.3 * Math.exp(-((x - 7) * (x - 7)) / 9) + 0.16 * Math.sin(x / 1.7 + 0.6 * Math.sin(z / 6)) * Math.exp(-(x * x) / 300) + 0.22 * Math.max(0, 1 - Math.abs(x - 3) / 5) * Math.cos(z / 2.6) + 0.1 * Math.sin(z / 11 + x / 5);
const barRelief = (x: number, z: number) => 0.45 * Math.sin(x / 9 + 1.5 * Math.sin(z / 23)) * Math.cos(z / 31) + 0.2 * Math.sin((x + z) / 4.3) * Math.sin((x - z) / 6.1) + 0.12 * Math.sin(x / 1.9) * Math.cos(z / 2.7);
// (a lot is never level: broad humps and dishes where it was spread and where it has settled, shallow potholes a
// pace or two across where water stands, and low ridges of gravel pushed aside)
const lotRelief = (x: number, z: number) => {
  const broad = 0.16 * Math.sin(x / 6.3 + 0.8 * Math.sin(z / 9.1)) * Math.cos(z / 7.7) + 0.09 * Math.sin((x + z) / 3.4) * Math.sin((x - z) / 4.9);
  const hole = Math.sin(x / 2.9 + 1.3 * Math.sin(z / 5.3)) * Math.sin(z / 3.7 + 0.9 * Math.sin(x / 6.1)), pot = hole > 0.55 ? -0.13 * (hole - 0.55) / 0.45 : 0;
  return broad + pot + 0.05 * Math.sin(x / 1.3 + z / 2.1) * Math.sin(z / 1.7) + 0.025 * Math.sin(x / 0.6) * Math.cos(z / 0.75);
};
const lobeRelief = (x: number, z: number) => 0.6 * Math.sin(z / 7 + 0.5 * Math.sin(x / 9)) * Math.cos(x / 13) + 0.25 * Math.sin(z / 2.3 + x / 5) + 0.15 * Math.sin(x / 1.7) * Math.sin(z / 2.1);
const roll = (x: number, z: number) => 0.5 * Math.sin(x / 31) * Math.cos(z / 27) + 0.25 * Math.sin((x + z) / 13);
const RELIEF: Record<string, (x: number, z: number) => number> = { flat: () => 0, lot: lotRelief, bars: barRelief, beach: beachRelief, lobes: lobeRelief };
const SCENES: Record<string, Scene> = Object.fromEntries(grounds.map((g): [string, Scene] => [g.id, {
  name: g.name, ground: () => inRock(g.stones, g.rock), bake: g.bake, material: g.material, sky: g.sky, water: g.water, shape: g.land.shape,
  // (stones may be larger down a slope: `larger` gives how many metres down for each further multiple)
  scatter: g.scatter.map((s) => ({ stones: () => inRock(s.stones, s.rock), options: { ...s.options, ...(s.larger ? { size: (x: number) => s.larger!.base + Math.max(0, -x) / s.larger!.by } : {}) } })),
  height: (x, z) => (g.land.slope ?? 0) * x + (g.land.roll ?? 0) * roll(x, z) + RELIEF[g.land.shape](x, z),
}]));

const params = new URLSearchParams(location.search), shot = params.has('shot');
const note = document.getElementById('note')!, holder = document.getElementById('stage')!;

async function main() {
  const canvas = document.createElement('canvas');
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch { note.textContent = 'This browser cannot draw WebGL.'; return; }
  holder.append(canvas);
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1500);
  scene.add(new THREE.HemisphereLight('#dbe8f5', '#6b5d4c', 1.0));
  const sun = new THREE.DirectionalLight('#fff2dc', 3.0);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 300 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const firstId = SCENES['dry-riverbed'] ? 'dry-riverbed' : grounds[0].id;
  let land: THREE.Mesh | null = null, water: THREE.Mesh | null = null, material: GroundMaterial | null = null, scatters: Scatter[] = [], current = SCENES[firstId], stonesOn = true;
  let facts = { bakeMs: 0, buildMs: 0, stones: 0, span: 0, size: 0, kinds: 0 };
  const show = (name: string) => {
    if (!SCENES[name]) return;
    if (land) { scene.remove(land); land.geometry.dispose(); }
    if (water) { scene.remove(water); water.geometry.dispose(); (water.material as THREE.Material).dispose(); water = null; }
    material?.dispose(); for (const s of scatters) { scene.remove(s.group); s.dispose(); }
    scatters = []; current = SCENES[name];
    const t0 = performance.now(), ground = buildGround(current.ground(), { size: 1024, ...current.bake }), t1 = performance.now();
    material = createGroundMaterial(ground, current.material);
    // The land: 800 m a side, a vertex every 2 m (fine enough for a beach's ridges), its texture coordinates its place in metres over the ground's span.
    const N = 400, W = 800, pos = new Float32Array((N + 1) * (N + 1) * 3), uv = new Float32Array((N + 1) * (N + 1) * 2), index: number[] = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = (i / N - 0.5) * W, z = (j / N - 0.5) * W, k = j * (N + 1) + i; pos[k * 3] = x; pos[k * 3 + 1] = current.height(x, z); pos[k * 3 + 2] = z; uv[k * 2] = x / ground.span; uv[k * 2 + 1] = z / ground.span; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; index.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(index), 1)); g.computeVertexNormals();
    land = new THREE.Mesh(g, material.material); land.receiveShadow = true; scene.add(land);
    if (current.water !== undefined) { water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2f6f7a', roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.82 })); water.position.y = current.water; scene.add(water); }
    let kinds = 0;
    for (const s of current.scatter) { const rocks = stonesOf(s.stones()); kinds += rocks.length; const sc = createScatter(rocks, { ground: current.height, ...s.options, ...(current.water !== undefined ? { mask: (x: number, z: number) => (current.height(x, z) > current.water! + 0.05 ? 1 : 0) } : {}) }); scatters.push(sc); scene.add(sc.group); sc.group.visible = stonesOn; }
    facts = { bakeMs: t1 - t0, buildMs: performance.now() - t1, stones: ground.stones, span: ground.span, size: ground.size, kinds };
    scene.background = new THREE.Color(current.sky); scene.fog = new THREE.Fog(current.sky, 120, 700);
    along = 0;
  };

  let along = 0, walking = !shot && params.get('walk') !== '0' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The eye: at walking height, going along z, looking a little down at the ground ahead. On a beach or a scree it
  // walks across the slope; the scree is looked at from a little way out, up the slope.
  const place = () => {
    const beach = current.shape === 'beach', scree = current.shape === 'lobes', x = beach ? 9 : scree ? -6 : 3, z = along - 200;
    camera.position.set(x, current.height(x, z) + 1.7, z);
    camera.lookAt(x + (scree ? 14 : beach ? -3 : 0), current.height(x, z + 14) + (scree ? 6 : 0.4), z + 14);
    sun.target.position.set(x, 0, z + 10); sun.position.set(x - 40, 70, z + 40);
  };
  const resize = () => { const w = holder.clientWidth || 1, h = holder.clientHeight || 1; renderer.setSize(w, h, false); canvas.style.width = `${w}px`; canvas.style.height = `${h}px`; camera.aspect = w / h; camera.updateProjectionMatrix(); };
  const frame = () => { place(); if (stonesOn) for (const s of scatters) s.update(camera); renderer.render(scene, camera); };

  // What it costs: frames drawn back to back, the eye moving on each (so the stones are stood afresh as in play),
  // waiting for the graphics card each time, as the line bench does.
  const pixel = new Uint8Array(4), gl = renderer.getContext();
  const measure = (on: boolean, frames = 90) => {
    const keep = stonesOn, at = along; stonesOn = on; for (const s of scatters) s.group.visible = on;
    for (let i = 0; i < 10; i++) { along += 0.15; frame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); }
    const t = performance.now();
    for (let i = 0; i < frames; i++) { along += 0.15; frame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); }
    const out = { stones: on, ms: (performance.now() - t) / frames, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, stood: on ? scatters.reduce((n, s) => n + s.stones(), 0) : 0 };
    stonesOn = keep; along = at; for (const s of scatters) s.group.visible = keep;
    return out;
  };
  let results: ReturnType<typeof measure>[] = [];
  const report = () => {
    const row = (r: (typeof results)[number]) => `<tr><td>${r.stones ? 'Ground and stones' : 'Ground alone'}</td><td><b>${r.calls}</b></td><td>${r.triangles.toLocaleString()}</td><td>${r.stood.toLocaleString()}</td><td><b>${r.ms.toFixed(2)} ms</b></td></tr>`;
    note.innerHTML = `<b>${current.name}</b>, 800 m a side. The ground is one square of ${facts.size} px covering ${facts.span.toFixed(1)} m, ${facts.stones.toLocaleString()} stones baked into it in <b>${Math.round(facts.bakeMs)} ms</b>; ${facts.kinds} different stones built for standing in ${Math.round(facts.buildMs)} ms.`
      + `<table><tr><th>Drawn</th><th>Draw calls</th><th>Triangles</th><th>Stones stood</th><th>Frame</th></tr>${results.map(row).join('')}</table>`
      + `<kbd>1</kbd> to <kbd>${grounds.length}</kbd> the grounds; <kbd>g</kbd> stones ${stonesOn ? 'off' : 'on'}, <kbd>space</kbd> ${walking ? 'stop' : 'walk'}, <kbd>b</kbd> measure again. Draw calls and triangles count the shadow pass too.`;
  };
  const bench = () => { results = [measure(false), measure(true)]; frame(); report(); return results; };
  const pick = (name: string) => { if (!SCENES[name]) return; note.textContent = 'Baking the ground and building its stones…'; show(name); resize(); bench(); for (const [id, b] of buttons) b.setAttribute('aria-current', String(id === name)); if (!shot) history.replaceState(null, '', `?scene=${name}`); };
  // The list of grounds, at the side.
  const side = document.getElementById('side')!, buttons = new Map<string, HTMLButtonElement>();
  for (const g of grounds) { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: g.name }); b.addEventListener('click', () => pick(g.id)); buttons.set(g.id, b); side.append(b); }

  resize();
  addEventListener('resize', resize);
  pick(SCENES[params.get('scene') ?? ''] ? params.get('scene')! : firstId);
  addEventListener('keydown', (e) => {
    const n = Number(e.key) - 1;
    if (Number.isInteger(n) && n >= 0 && n < grounds.length) pick(grounds[n].id);
    else if (e.key === 'g') { stonesOn = !stonesOn; for (const s of scatters) s.group.visible = stonesOn; report(); }
    else if (e.key === ' ') { walking = !walking; report(); e.preventDefault(); } else if (e.key === 'b') bench();
  });
  let last = performance.now();
  const tick = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (walking) { along += 1.6 * dt; if (along > 380) along = 0; }
    if (!document.hidden) frame();
    requestAnimationFrame(tick);
  };
  frame();
  (window as unknown as Record<string, unknown>).cragGround = { bench, results: () => results, scene: (name: string) => pick(name), grounds: () => grounds.map((g) => ({ id: g.id, name: g.name })), stones: (on: boolean) => { stonesOn = on; for (const s of scatters) s.group.visible = on; frame(); }, at: (z: number) => { along = z; frame(); }, screenshot: () => { frame(); return canvas.toDataURL('image/png'); }, facts: () => facts };
  (window as unknown as { __ready: boolean }).__ready = true;
  if (!shot) requestAnimationFrame(tick);
}
main().catch((e) => { note.textContent = String(e); (window as unknown as { __failed: string }).__failed = String(e); });
