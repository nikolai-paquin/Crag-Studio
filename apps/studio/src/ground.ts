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
import { enumRow, sliderRow } from './inspector';
import { createCaustics, createGroundMaterial, createScatter, type GroundMaterial, type GroundMaterialOptions, type Scatter, type ScatterOptions } from '@crag/three';

const files = import.meta.glob('../../../rocks/**/recipe.json', { eager: true, import: 'default' }) as Record<string, Recipe>;
const recipe = (id: string) => { const r = Object.values(files).find((f) => f.id === id); if (!r) throw new Error(`No recipe called ${id}.`); return r; };
/** One recipe's stones in another's rock, keeping the stones' own sharpness (a broken stone stays broken in any rock). */
const inRock = (stones: string, rock?: string): Recipe => { const a = recipe(stones); if (!rock) return a; const made = dress(a, recipe(rock)); made.weather = { ...made.weather, round: normalise(a).weather.round }; return made; };
/** Every stone of a recipe (a set's pieces, or its one). */
// (a stone put in another rock now and then fails to close at its seed; the next seed or two is tried before giving up)
const stonesOf = (r: Recipe): Rock[] => kitOf(normalise(r)).map((k) => {
  for (let step = 0; ; step++) { try { return build({ ...r, seed: r.seed + step }, { piece: k.name }); } catch (e) { if (step >= 4) throw e; } }
});

/** A ground as its file gives it. */
interface GroundFile {
  id: string; name: string; stones: string; rock?: string; bake: GroundOptions; material?: GroundMaterialOptions;
  scatter: { stones: string; rock?: string; options: ScatterOptions; larger?: { by: number; base: number } }[];
  land: { shape: 'flat' | 'lot' | 'bars' | 'beach' | 'lobes' | 'seabed'; slope?: number; roll?: number }; sky: string; water?: number;
  /** A ground on the sea floor: how many metres of water lie over it. The page is then shown as under water: the
   * water's haze (its colour is `sky`), blue-green light, and the caustics' moving net. */
  deep?: number;
}
const grounds = Object.values(import.meta.glob('../../../grounds/*/ground.json', { eager: true, import: 'default' }) as Record<string, GroundFile>);
const ORDER = ['gravel-lot', 'raked-gravel', 'dry-riverbed', 'shingle-beach', 'scree-slope'];
grounds.sort((a, b) => (ORDER.indexOf(a.id) + 99) % 99 - (ORDER.indexOf(b.id) + 99) % 99 || a.name.localeCompare(b.name));

interface Scene {
  name: string;
  ground: () => Recipe; bake: GroundOptions; material?: GroundMaterialOptions;
  scatter: { stones: () => Recipe; options: ScatterOptions }[];
  height: (x: number, z: number) => number;
  sky: string; water?: number; shape: string; deep?: number;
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
// (a sea floor: long low swells of sand a few paces apart, crossed by broader ones)
const seabedRelief = (x: number, z: number) => 0.35 * Math.sin(x / 11 + 0.9 * Math.sin(z / 17)) + 0.18 * Math.sin(z / 6.3 + 0.7 * Math.sin(x / 8.1)) + 0.07 * Math.sin((x + z) / 2.2) * Math.sin((x - z) / 3.1);
const RELIEF: Record<string, (x: number, z: number) => number> = { flat: () => 0, lot: lotRelief, bars: barRelief, beach: beachRelief, lobes: lobeRelief, seabed: seabedRelief };
const sceneOf = (g: GroundFile): Scene => ({
  name: g.name, ground: () => inRock(g.stones, g.rock), bake: g.bake, material: g.material, sky: g.sky, water: g.water, shape: g.land.shape, deep: g.deep,
  // (stones may be larger down a slope: `larger` gives how many metres down for each further multiple)
  scatter: g.scatter.map((s) => ({ stones: () => inRock(s.stones, s.rock), options: { ...s.options, ...(s.larger ? { size: (x: number) => s.larger!.base + Math.max(0, -x) / s.larger!.by } : {}) } })),
  height: (x, z) => (g.land.slope ?? 0) * x + (g.land.roll ?? 0) * roll(x, z) + RELIEF[g.land.shape](x, z),
});
const SCENES = new Map(grounds.map((g) => [g.id, g]));
// (stones are built once for each recipe and kept: a slider that only moves them about should not build them again)
const builtStones = new Map<string, Rock[]>();
const stonesFor = (r: Recipe) => { const key = JSON.stringify(r); let got = builtStones.get(key); if (!got) { got = stonesOf(r); builtStones.set(key, got); } return got; };
// The kinds of rock a ground's stones can be put in: every boulder that is one stone of one kind of rock.
const ROCKS = Object.values(files).filter((r) => r.kind === 'boulder' && !(r.form?.variants && r.form.variants > 1)).map((r) => ({ id: r.id, name: r.name.replace(/ (boulder|block|slab|piece)$/i, '') })).sort((a, b) => a.name.localeCompare(b.name));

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
  const hemi = new THREE.HemisphereLight('#dbe8f5', '#6b5d4c', 1.0);
  scene.add(hemi);
  // (under water: the caustics' light, which is moved with the eye; added only for a ground that is `deep`)
  const caustics = createCaustics({ size: 512, across: 70, wave: 1.5, strength: 2.6 });
  scene.add(caustics.light, caustics.light.target); caustics.light.visible = false;
  const sun = new THREE.DirectionalLight('#fff2dc', 3.0);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 300 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const firstId = SCENES.has('dry-riverbed') ? 'dry-riverbed' : grounds[0].id;
  // (the ground on show, as edited on this page: a copy of its file)
  let edited: GroundFile = structuredClone(SCENES.get(firstId)!), baked: { key: string; ground: ReturnType<typeof buildGround>; ms: number } | null = null;
  let land: THREE.Mesh | null = null, water: THREE.Mesh | null = null, material: GroundMaterial | null = null, scatters: Scatter[] = [], current = sceneOf(edited), stonesOn = true;
  let facts = { bakeMs: 0, buildMs: 0, stones: 0, span: 0, size: 0, kinds: 0 };
  const show = (keepPlace = false) => {
    if (land) { scene.remove(land); land.geometry.dispose(); }
    if (water) { scene.remove(water); water.geometry.dispose(); (water.material as THREE.Material).dispose(); water = null; }
    material?.dispose(); for (const s of scatters) { scene.remove(s.group); s.dispose(); }
    scatters = []; current = sceneOf(edited);
    // (the ground is baked afresh only when its stones or its bake have changed)
    const t0 = performance.now(), from = current.ground(), key = JSON.stringify([from, current.bake]);
    if (!baked || baked.key !== key) { const g0 = buildGround(from, { size: 1024, ...current.bake }); baked = { key, ground: g0, ms: performance.now() - t0 }; }
    const ground = baked.ground, t1 = performance.now();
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
    for (const s of current.scatter) { const rocks = stonesFor(s.stones()); kinds += rocks.length; const sc = createScatter(rocks, { ground: current.height, ...s.options, ...(current.water !== undefined ? { mask: (x: number, z: number) => (current.height(x, z) > current.water! + 0.05 ? 1 : 0) } : {}) }); scatters.push(sc); scene.add(sc.group); sc.group.visible = stonesOn; }
    facts = { bakeMs: baked.ms, buildMs: performance.now() - t1, stones: ground.stones, span: ground.span, size: ground.size, kinds };
    // (under water nothing is seen far off: the haze is the water's colour and closes in within a few tens of metres,
    // sooner the deeper it is; the light is blue-green and comes mostly from the caustics)
    const sea = current.deep !== undefined, deep = current.deep ?? 0;
    scene.background = new THREE.Color(current.sky); scene.fog = sea ? new THREE.FogExp2(current.sky, 0.022 + 0.0012 * deep) : new THREE.Fog(current.sky, 120, 700);
    hemi.color.set(sea ? '#74c6d2' : '#dbe8f5'); hemi.groundColor.set(sea ? '#1d4650' : '#6b5d4c'); hemi.intensity = sea ? 0.8 * Math.exp(-deep / 60) + 0.55 : 1;
    sun.intensity = sea ? 0.5 * Math.exp(-deep / 40) + 0.35 : 3; sun.color.set(sea ? '#c8f2ea' : '#fff2dc'); sun.castShadow = !sea;
    caustics.light.visible = sea; caustics.light.intensity = 2.6 * Math.exp(-deep / 30) + 0.3;
    if (!keepPlace) along = 0;
  };

  let water1 = 0;
  let along = 0, walking = !shot && params.get('walk') !== '0' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The eye: at walking height, going along z, looking a little down at the ground ahead. On a beach or a scree it
  // walks across the slope; the scree is looked at from a little way out, up the slope.
  const place = () => {
    const beach = current.shape === 'beach', scree = current.shape === 'lobes', x = beach ? 9 : scree ? -6 : 3, z = along - 200;
    camera.position.set(x, current.height(x, z) + 1.7, z);
    camera.lookAt(x + (scree ? 14 : beach ? -3 : 0), current.height(x, z + 14) + (scree ? 6 : 0.4), z + 14);
    sun.target.position.set(x, 0, z + 10); sun.position.set(x - 40, 70, z + 40);
    if (caustics.light.visible) caustics.update(shot ? 0 : water1, x, current.height(x, z + 12), z + 12);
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
    if (!results.length) { note.innerHTML = `<b>${current.name}</b>, as edited: ${facts.stones.toLocaleString()} stones baked into ${facts.span.toFixed(1)} m at ${facts.size} px in <b>${Math.round(facts.bakeMs)} ms</b>. <kbd>b</kbd> measures what it costs to draw; <kbd>g</kbd> stones ${stonesOn ? 'off' : 'on'}, <kbd>space</kbd> ${walking ? 'stop' : 'walk'}.`; return; }
    const row = (r: (typeof results)[number]) => `<tr><td>${r.stones ? 'Ground and stones' : 'Ground alone'}</td><td><b>${r.calls}</b></td><td>${r.triangles.toLocaleString()}</td><td>${r.stood.toLocaleString()}</td><td><b>${r.ms.toFixed(2)} ms</b></td></tr>`;
    note.innerHTML = `<b>${current.name}</b>, 800 m a side. The ground is one square of ${facts.size} px covering ${facts.span.toFixed(1)} m, ${facts.stones.toLocaleString()} stones baked into it in <b>${Math.round(facts.bakeMs)} ms</b>; ${facts.kinds} different stones built for standing in ${Math.round(facts.buildMs)} ms.`
      + `<table><tr><th>Drawn</th><th>Draw calls</th><th>Triangles</th><th>Stones stood</th><th>Frame</th></tr>${results.map(row).join('')}</table>`
      + `<kbd>1</kbd> to <kbd>${grounds.length}</kbd> the grounds; <kbd>g</kbd> stones ${stonesOn ? 'off' : 'on'}, <kbd>space</kbd> ${walking ? 'stop' : 'walk'}, <kbd>b</kbd> measure again. Draw calls and triangles count the shadow pass too.`;
  };
  const bench = () => { results = [measure(false), measure(true)]; frame(); report(); return results; };
  const pick = (name: string) => { if (!SCENES.has(name)) return; edited = structuredClone(SCENES.get(name)!); note.textContent = 'Baking the ground and building its stones…'; show(); resize(); bench(); panel(); for (const [id, b] of buttons) b.setAttribute('aria-current', String(id === name)); if (!shot) history.replaceState(null, '', `?scene=${name}`); };
  // The list of grounds, at the side.
  const side = document.getElementById('list')!, buttons = new Map<string, HTMLButtonElement>();
  for (const g of grounds) { const b = Object.assign(document.createElement('button'), { type: 'button', className: 'item', textContent: g.name }); b.addEventListener('click', () => pick(g.id)); buttons.set(g.id, b); side.append(b); }

  resize();
  addEventListener('resize', resize);
  // The panel: the studio's own sliders and menus, for the ground on show. A change is applied a moment after the
  // slider stops, keeping the eye where it is; only what changed is made again (the bake, the material or the
  // stones' places). A control that differs from the ground's file carries the studio's faint dot, and its label,
  // double-clicked, puts the file's number back.
  const host = document.getElementById('panel')!;
  let pending = 0;
  const apply = () => { clearTimeout(pending); pending = window.setTimeout(() => { show(true); results = []; frame(); report(); dirty(); }, 220); };
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string)[]) => { const n = document.createElement(tag); Object.assign(n, props); n.append(...kids); return n; };
  const toast = (text: string) => { let t = document.querySelector<HTMLElement>('.toast'); if (!t) { t = el('p', { className: 'toast', role: 'status' }); document.body.append(t); } t.textContent = text; t.classList.add('on'); clearTimeout(Number(t.dataset.timer)); t.dataset.timer = String(window.setTimeout(() => t!.classList.remove('on'), 2400)); };
  const open = new Map<string, boolean>();
  const group = (title: string, ...kids: HTMLElement[]) => { const d = el('details', { className: 'group', open: open.get(title) ?? true }, el('summary', {}, title), ...kids); d.addEventListener('toggle', () => open.set(title, d.open)); return d; };
  const slider = (label: string, help: string, min: number, max: number, step: number, unit: string, was: number, get: () => number, set: (v: number) => void) => {
    const b = sliderRow({ key: label, label, type: 'number', min, max, step, unit, help, default: was }, (v) => { set(v); apply(); });
    b.set(get());
    return b.row;
  };
  const choice = (label: string, help: string, options: readonly string[], names: Record<string, string>, was: string, get: () => string, set: (v: string) => void) => {
    const b = enumRow({ key: label, label, type: 'enum', options, names, help, default: was }, (v) => { set(v); apply(); });
    b.set(get());
    return b.row;
  };
  let saveButton: HTMLButtonElement | null = null;
  const same = () => JSON.stringify(edited) === JSON.stringify(SCENES.get(edited.id));
  const dirty = () => { if (saveButton) saveButton.disabled = same(); };
  // Saving writes the ground's own file, grounds/<id>/ground.json, through the studio's dev server (which is the
  // only thing here that can write a file); a built copy of the studio has no such server, and says so.
  const save = async () => {
    const text = `${JSON.stringify({ version: 1, ...edited }, null, 2)}\n`;
    try {
      const reply = await fetch('/__crag/ground', { method: 'POST', headers: { 'content-type': 'application/json' }, body: text });
      if (reply.status === 404) { toast('Saving needs the studio run with npm run dev'); return; }
      const told = await reply.json().catch(() => ({})) as { saved?: string; error?: string };
      if (!reply.ok || !told.saved) { toast(told.error ?? 'Could not save'); return; }
      SCENES.set(edited.id, structuredClone(edited));
      panel(); toast(`Saved to ${told.saved}`);
    } catch { toast('Could not save'); }
  };
  const copyOut = async () => { try { await navigator.clipboard.writeText(`${JSON.stringify({ version: 1, ...edited }, null, 2)}\n`); toast('Ground copied'); } catch { toast('Could not copy'); } };
  const panel = () => {
    const g = edited, b = g.bake, m = (g.material ??= {}), file = SCENES.get(g.id)!, fb = file.bake, fm = file.material ?? {};
    const most = () => b.most ?? 0.1, fileMost = fb.most ?? 0.1;
    const rockNames: Record<string, string> = { '': 'Its own', ...Object.fromEntries(ROCKS.map((r) => [r.id, r.name])) };
    saveButton = el('button', { type: 'button', className: 'button primary', title: `Write these settings to grounds/${g.id}/ground.json`, onclick: save }, 'Save');
    host.replaceChildren(
      group('Ground',
        el('div', { className: 'row' }, el('label', {}, 'Name'), el('div', {}, g.name)),
        el('div', { className: 'actions three' }, saveButton,
          el('button', { type: 'button', className: 'button quiet', title: "Put the ground back as its file has it", onclick: () => pick(g.id) }, 'Reset'),
          el('button', { type: 'button', className: 'button quiet', title: 'Copy this ground as JSON', onclick: copyOut }, 'Copy'))),
      group('Stones in the ground',
        choice('Rock', "The kind of rock the ground's stones are: their colours and surface. Their shape stays the recipe's own.", ['', ...ROCKS.map((r) => r.id)], rockNames, file.rock ?? '', () => g.rock ?? '', (v) => { if (v) g.rock = v; else delete g.rock; }),
        slider('Largest stone', 'The width of the largest stones baked into the ground.', 0.004, 0.8, 0.002, 'm', fileMost, most, (v) => { b.most = v; if ((b.least ?? 0) > v) b.least = v; }),
        slider('Smallest stone', 'The width of the smallest stones. There are far more small stones than large.', 0.002, 0.4, 0.001, 'm', fb.least ?? 0.25 * fileMost, () => b.least ?? 0.25 * most(), (v) => { b.least = Math.min(v, most()); }),
        slider('Cover', 'How much of the ground lies under stones; the rest is fine grit between them.', 0.3, 0.98, 0.01, '', fb.cover ?? 0.92, () => b.cover ?? 0.92, (v) => { b.cover = v; }),
        choice('Lying on it', 'What lies on the ground: stones, shells (ribbed fans, some cup upward) or the broken branches of coral.', ['stones', 'shells', 'branches'], { stones: 'Stones', shells: 'Shells', branches: 'Branches' }, fb.shapes ?? 'stones', () => b.shapes ?? 'stones', (v) => { b.shapes = v as GroundOptions['shapes']; }),
        slider('Fine stuff', 'How light the fine stuff between the stones is: dark grit for gravel, pale for sand.', 0.2, 1.1, 0.05, '', fb.fines ?? 0.45, () => b.fines ?? 0.45, (v) => { b.fines = v; }),
        slider('Heaps and hollows', 'How far the ground swells up and down within a few stones, so stones lie at different levels.', 0, 0.4, 0.005, 'm', fb.swell ?? 0.5 * fileMost, () => b.swell ?? 0.5 * most(), (v) => { b.swell = v; }),
        slider('Square covers', 'The side of the square of ground that is baked. Larger shows more different stones; smaller is sharper up close.', 0.5, 12, 0.1, 'm', fb.span ?? Math.max(1, 16 * fileMost), () => b.span ?? Math.max(1, 16 * most()), (v) => { b.span = v; }),
        choice('Sharpness', 'The side of the baked maps in pixels. 2048 is sharper and takes about four times as long to bake.', ['1024', '2048'], { 1024: '1024 px', 2048: '2048 px' }, String(fb.size ?? 1024), () => String(b.size ?? 1024), (v) => { b.size = Number(v); })),
      group('Pattern',
        choice('Pressed in', 'A pattern pressed into the ground: the ridges a rake leaves, the ruts of wheels, or the ripples waves or a current leave in sand.', ['none', 'rake', 'tracks', 'ripples', 'current'], { none: 'None', rake: 'Rake', tracks: 'Ruts', ripples: 'Wave ripples', current: 'Current ripples' }, fb.pattern ?? 'none', () => b.pattern ?? 'none', (v) => { b.pattern = v as GroundOptions['pattern']; }),
        slider('Depth', 'How deep the pattern is.', 0, 0.12, 0.005, 'm', fb.relief ?? 0.03, () => b.relief ?? 0.03, (v) => { b.relief = v; }),
        slider('Ridge spacing', "How far apart a rake's ridges are.", 0.04, 0.4, 0.01, 'm', fb.pitch ?? 0.14, () => b.pitch ?? 0.14, (v) => { b.pitch = v; })),
      group('How it is drawn',
        slider('Depth', 'How deep the stones stand as the eye moves over them, as a multiple of their true height. Too much stretches the sides of tall stones.', 0, 2, 0.05, '', fm.depth ?? 0.7, () => m.depth ?? 0.7, (v) => { m.depth = v; }),
        slider('Shading', "How strong the stones' shading is.", 0.3, 2.5, 0.05, '', fm.relief ?? 1.3, () => m.relief ?? 1.3, (v) => { m.relief = v; }),
        slider('Tone variation', "How much the ground's tone varies over tens of metres.", 0, 1, 0.05, '', fm.vary ?? 0.5, () => m.vary ?? 0.5, (v) => { m.vary = v; }),
        slider('Patch size', 'The ground is laid in patches, each showing other stones, so it never repeats. This is how large they are, in squares.', 0.5, 3, 0.1, '', fm.patches ?? 1.3, () => m.patches ?? 1.3, (v) => { m.patches = v; })),
      ...g.scatter.map((sc, i) => { const fo = file.scatter[i]?.options ?? {}, many = (fo.density ?? 1.5) >= 0.5; return group(`Stones stood: ${recipe(sc.stones).name}`,
        slider('To a square metre', 'How many of these stones are stood on a square metre of ground.', 0, many ? 8 : 0.4, many ? 0.1 : 0.002, '', fo.density ?? 1.5, () => sc.options.density ?? 1.5, (v) => { sc.options.density = v; }),
        slider('Smallest', 'The smallest these stones are stood, as a multiple of their built size.', 0.05, 3, 0.05, '×', fo.least ?? 0.6, () => sc.options.least ?? 0.6, (v) => { sc.options.least = Math.min(v, sc.options.largest ?? 1.4); }),
        slider('Largest', 'The largest these stones are stood, as a multiple of their built size.', 0.1, 5, 0.05, '×', fo.largest ?? 1.4, () => sc.options.largest ?? 1.4, (v) => { sc.options.largest = Math.max(v, sc.options.least ?? 0.6); }),
        slider('Seen from', 'How far off a stone is still drawn, in metres for each metre of its width. Higher keeps stones longer, at more cost.', 40, 400, 10, '', fo.reach ?? 130, () => sc.options.reach ?? 130, (v) => { sc.options.reach = v; }),
        slider('Most at once', 'The most of these stones stood at once. The cost is this, whatever the area.', 500, 16000, 500, '', fo.most ?? 8000, () => sc.options.most ?? 8000, (v) => { sc.options.most = v; }),
        slider('Sunk', 'How far each stone is sunk in the ground, as a share of its height.', 0, 0.7, 0.05, '', fo.sink ?? 0.25, () => sc.options.sink ?? 0.25, (v) => { sc.options.sink = v; })); }),
    );
    dirty();
  };
  pick(SCENES.has(params.get('scene') ?? '') ? params.get('scene')! : firstId);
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
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) water1 += dt;
    if (!document.hidden) frame();
    requestAnimationFrame(tick);
  };
  frame();
  (window as unknown as Record<string, unknown>).cragGround = { bench, results: () => results, scene: (name: string) => pick(name), grounds: () => grounds.map((g) => ({ id: g.id, name: g.name })),
    /** The ground on show as edited, and changing one of its numbers by its place in the file ('bake.most', 'material.depth', 'scatter.0.options.density'). */
    ground: () => structuredClone(edited), set: (path: string, value: number | string) => { const keys = path.split('.'); let at = edited as unknown as Record<string, unknown>; for (const k of keys.slice(0, -1)) at = (at[k] ??= {}) as Record<string, unknown>; at[keys[keys.length - 1]] = value; clearTimeout(pending); show(true); results = []; frame(); report(); panel(); }, save, stones: (on: boolean) => { stonesOn = on; for (const s of scatters) s.group.visible = on; frame(); }, at: (z: number) => { along = z; frame(); }, screenshot: () => { frame(); return canvas.toDataURL('image/png'); }, facts: () => facts };
  (window as unknown as { __ready: boolean }).__ready = true;
  if (!shot) requestAnimationFrame(tick);
}
main().catch((e) => { note.textContent = String(e); (window as unknown as { __failed: string }).__failed = String(e); });
