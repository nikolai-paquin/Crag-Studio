// Stone-covered ground for a game: a gravel lot, a shingle beach, a dry riverbed, a scree slope.
//
// Two things, made to be used together, both from one recipe's stones so they match:
//   createGroundMaterial()  a lit material from core's baked ground (buildGround()): it repeats over any area and
//                           carries every stone too small or too far to be worth a mesh, which is nearly all of them
//   createScatter()         real stones stood on that ground, but only round the eye: where each stands comes from
//                           a rule over a grid of cells, never a stored list, so the ground may be any size, and the
//                           number drawn has a cap, so a patch ten metres across and a beach two kilometres long
//                           cost the same
// A stone is drawn at a coarse level of detail (its third near the eye, its lowest beyond: a hundred triangles and
// then forty), every stone of one kind and level in one draw call. How far off a stone is drawn goes by its size:
// each is let go when it is a few pixels across, so pebbles go a few paces off and boulders a hundred metres off,
// and over the last third of its distance a stone thins away pixel by pixel where it stands (the dithered fade
// standMany() uses), so nothing is large when it goes and nothing moves as it goes.
import * as THREE from 'three';
import type { Ground, Rock } from '@crag/core';
import type { LoadedRock } from './load';
import { fading } from './many';
import { levelsOf } from './rock';

export interface GroundMaterialOptions {
  /** How much the ground's tone varies over tens of metres, 0 to 1 (default 0.5): it keeps a repeated square from
   * reading as a pattern from far off. */
  vary?: number;
  /** Texture sharpness at a slant (default 8). */
  anisotropy?: number;
}

export interface GroundMaterial {
  material: THREE.MeshStandardMaterial;
  /** The side of the square the maps cover, metres: a mesh's texture coordinates are its place in metres over this. */
  span: number;
  dispose(): void;
}

/** A material from a baked stone ground. Give the mesh texture coordinates of (x / span, z / span). */
export function createGroundMaterial(ground: Ground, options: GroundMaterialOptions = {}): GroundMaterial {
  const tex = (data: Uint8Array, srgb: boolean) => {
    const t = new THREE.DataTexture(data, ground.size, ground.size, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.anisotropy = options.anisotropy ?? 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true;
    return t;
  };
  const map = tex(ground.colour, true), normalMap = tex(ground.normal, false), orm = tex(ground.orm, false);
  const material = new THREE.MeshStandardMaterial({ map, normalMap, aoMap: orm, roughnessMap: orm, roughness: 1, metalness: 0 });
  const vary = options.vary ?? 0.5;
  if (vary > 0) {
    // (a slow change of tone over the land, from two sizes of smooth noise read at the place in the world)
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCragGround;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vCragGround = (modelMatrix * vec4(position, 1.0)).xz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vCragGround;
float cragHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cragNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(cragHash(i), cragHash(i + vec2(1.0, 0.0)), f.x), mix(cragHash(i + vec2(0.0, 1.0)), cragHash(i + vec2(1.0, 1.0)), f.x), f.y); }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb *= 1.0 + ${vary.toFixed(3)} * 0.35 * (cragNoise(vCragGround / 23.0) + 0.5 * cragNoise(vCragGround / 5.3) - 0.75);`);
    };
    material.customProgramCacheKey = () => `crag-ground-${vary.toFixed(3)}`;
  }
  return { material, span: ground.span, dispose() { map.dispose(); normalMap.dispose(); orm.dispose(); material.dispose(); } };
}

export interface ScatterOptions {
  /** The furthest any stone is stood from the eye, metres (default 160). */
  radius?: number;
  /** How far off a stone is still drawn, in metres for each metre of its width (default 130): a stone is let go
   * when it is a few pixels across, whatever its size, so small stones go near the eye and boulders far from it,
   * and none is large on the screen when it goes. */
  reach?: number;
  /** Stones to a square metre, before `mask` (default 1.5). */
  density?: number;
  /** The most stones stood at once (default 8000): the cost is this, whatever the area. */
  most?: number;
  /** The ground's height at a place, metres (level ground at 0 if not given). */
  ground?: (x: number, z: number) => number;
  /** Where stones lie: the share of them kept at a place, 0 to 1 (everywhere, if not given). */
  mask?: (x: number, z: number) => number;
  /** How large stones are at a place, as a multiple of their built size (1 if not given): larger at the foot of a
   * scree, smaller up a beach. */
  size?: (x: number, z: number) => number;
  /** The least and most a stone's own size varies by lot, as multiples (default 0.6 and 1.4; more small than large). */
  least?: number; largest?: number;
  /** How far a stone is sunk in the ground, as a share of its height (default 0.25). */
  sink?: number;
  /** Which levels of detail to draw near and far (default 2 and 3), and how near a stone a metre wide must be to be
   * drawn at the nearer one, metres (default 30: so a stone 0.3 m wide changes at 9 m). */
  levels?: readonly [number, number]; near?: number;
  /** Whether the stones cast shadows (default false: at this size the baked ground's own shading does the work). */
  shadows?: boolean;
  seed?: number;
}

export interface Scatter {
  /** Add this to the scene. Stones are placed in its space. */
  readonly group: THREE.Group;
  /** Stands the stones round a camera. Call once a frame before drawing; it does its work only when the eye has moved. */
  update(camera: THREE.Camera): void;
  /** How many stones were stood at the last update, and their triangles. */
  stones(): number; triangles(): number;
  dispose(): void;
}

const lot = (i: number, j: number, k: number, seed: number) => { let h = (Math.imul(i | 0, 0x8da6b343) ^ Math.imul(j | 0, 0xd8163841) ^ Math.imul(k | 0, 0xcb1ab31f) ^ seed) | 0; h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const eye = new THREE.Vector3(), toLocal = new THREE.Matrix4();
// Stones come in three sizes of lot: most are small, some middling, a few large. Each size has a grid of cells of
// its own, since the large are few and are stood much further off than the small.
const TIERS = [[0, 0.6], [0.6, 0.9], [0.9, 1]];

/** Stones stood round the eye on stone ground. `stones` are the different stones to stand (a set's pieces, say),
 * each a rock built here or loaded from a GLB. */
export function createScatter(stones: readonly (Rock | LoadedRock)[], options: ScatterOptions = {}): Scatter {
  const radius = options.radius ?? 160, reach = options.reach ?? 130, density = options.density ?? 1.5, most = options.most ?? 8000, sink = options.sink ?? 0.25, seed = options.seed ?? 1;
  const least = options.least ?? 0.6, largest = options.largest ?? 1.4, near = options.near ?? 30, want = options.levels ?? [2, 3];
  const ground = options.ground ?? (() => 0), mask = options.mask, sizeAt = options.size;
  const group = new THREE.Group();
  group.name = 'scatter';
  const kinds = stones.map((rock) => {
    const { levels, owned } = levelsOf(rock), b = rock.pieces[0].bounds, tall = b.max[1], wide = Math.max(b.max[0] - b.min[0], b.max[2] - b.min[2]);
    const meshes = [0, 1].map((slot) => {
      const l = levels[Math.min(levels.length - 1, want[slot])];
      // (each stone fades out by leaving out a share of its pixels, as standMany()'s copies do: the share is its own)
      fading(l.material);
      const geometry = l.geometry.clone(), fade = new THREE.InstancedBufferAttribute(new Float32Array(most).fill(2), 1);
      geometry.setAttribute('aFade', fade);
      const mesh = new THREE.InstancedMesh(geometry, l.material, most);
      mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = options.shadows ?? false; mesh.receiveShadow = true;
      mesh.name = `${rock.id}-scatter-${slot}`;
      group.add(mesh);
      return { mesh, fade, triangles: (l.geometry.getIndex()?.count ?? l.geometry.getAttribute('position').count) / 3 };
    });
    return { meshes, tall, wide, owned };
  });
  const widest = Math.max(...kinds.map((k) => k.wide)), sizeOf = (u: number) => least + (largest - least) * u * u * u;
  // Each tier: how far its largest stone is stood, its share of the stones, and a cell of its grid that holds a few.
  const tiers = TIERS.map(([from, to]) => { const far = sizeAt ? radius : Math.min(radius, reach * widest * sizeOf(to) * 1.5), d = density * (to - from), cell = Math.max(1, Math.min(24, Math.sqrt(6 / d))); const mid = Math.min(radius, reach * widest * sizeOf((from + to) / 2)) + 2 * cell; return { from, to, far, d, cell, per: d * cell * cell, holds: 3.1416 * mid * mid * d }; });
  // (if the rings would hold more than the cap, a share of the stones is left out everywhere, by lot, evenly)
  // (how many stones a tier holds within their own distances: its density over a ring as far as its middling stone is stood)
  const expected = tiers.reduce((n, t) => n + t.holds, 0), keep = expected > 0.85 * most ? (0.85 * most) / expected : 1, step = Math.min(...tiers.map((t) => t.cell));
  // The stones that might be drawn: x, y, z, scale, the cosine and sine of the turn, which kind, how far off it is
  // drawn. Made afresh when the eye has moved a cell's width from where they were last made.
  let cand = new Float32Array(0), candidates = 0, madeX = Infinity, madeZ = Infinity, lastX = Infinity, lastZ = Infinity, stood = 0, drawnTriangles = 0;
  const make = (ex: number, ez: number) => {
    const out: number[] = [];
    tiers.forEach((t, tier) => {
      // (each size has its own share of the cap, so the many small stones cannot use it all up before the large are reached)
      const room = out.length / 8 + Math.ceil((most * t.holds) / Math.max(expected, 1e-9));
      const far = t.far + step, c0 = Math.floor((ex - far) / t.cell), c1 = Math.floor((ex + far) / t.cell), r0 = Math.floor((ez - far) / t.cell), r1 = Math.floor((ez + far) / t.cell), s = seed + tier * 7919;
      for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) {
        const cx = (i + 0.5) * t.cell - ex, cz = (j + 0.5) * t.cell - ez;
        if (cx * cx + cz * cz > (far + t.cell) * (far + t.cell)) continue;
        const count = Math.floor(t.per) + (lot(i, j, 0, s) < t.per - Math.floor(t.per) ? 1 : 0);
        for (let k = 0; k < count && out.length / 8 < Math.min(most, room); k++) {
          if (lot(i, j, 5 + k * 7, s) >= keep) continue;
          const x = (i + lot(i, j, 1 + k * 7, s)) * t.cell, z = (j + lot(i, j, 2 + k * 7, s)) * t.cell;
          if (mask && lot(i, j, 3 + k * 7, s) >= mask(x, z)) continue;
          const u = t.from + (t.to - t.from) * lot(i, j, 4 + k * 7, s), which = Math.floor(lot(i, j, 6 + k * 7, s) * kinds.length) % kinds.length, size = sizeOf(u) * (sizeAt ? sizeAt(x, z) : 1), turn = 6.2832 * lot(i, j, 7 + k * 7, s);
          // (a stone too small to be drawn from here is not kept at all: only those whose own distance reaches the
          // eye, or will within a cell's walk, count toward the cap)
          const own = Math.min(radius, reach * kinds[which].wide * size), ox = x - ex, oz = z - ez, limit = own + 2 * step;
          if (ox * ox + oz * oz > limit * limit) continue;
          out.push(x, ground(x, z) - sink * kinds[which].tall * size, z, size, Math.cos(turn), Math.sin(turn), which, own);
        }
      }
    });
    cand = Float32Array.from(out); candidates = out.length / 8; madeX = ex; madeZ = ez;
  };
  return {
    group,
    update(camera) {
      group.updateWorldMatrix(true, false); camera.updateWorldMatrix(true, false);
      eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(toLocal.copy(group.matrixWorld).invert());
      if (Math.abs(eye.x - madeX) > step || Math.abs(eye.z - madeZ) > step) make(eye.x, eye.z);
      else if (Math.abs(eye.x - lastX) < 0.05 && Math.abs(eye.z - lastZ) < 0.05) return;
      lastX = eye.x; lastZ = eye.z;
      const counts = kinds.map(() => [0, 0]);
      for (let c = 0; c < candidates; c++) {
        const o = c * 8, dx = cand[o] - eye.x, dz = cand[o + 2] - eye.z, d = Math.sqrt(dx * dx + dz * dz), far = cand[o + 7];
        if (d >= far) continue;
        // (over the outer third of its own distance a stone is drawn with fewer and fewer of its pixels: it thins
        // away where it stands, and is a few pixels across by then, so nothing is seen to move or to jump)
        const through = (far - d) / (0.35 * far), s = cand[o + 3], which = cand[o + 6], kind = kinds[which], slot = d < near * kind.wide * s ? 0 : 1, n = counts[which][slot]++, level = kind.meshes[slot];
        const m = level.mesh.instanceMatrix.array as Float32Array, at = n * 16, cs = cand[o + 4] * s, sn = cand[o + 5] * s;
        m[at] = cs; m[at + 1] = 0; m[at + 2] = -sn; m[at + 3] = 0; m[at + 4] = 0; m[at + 5] = s; m[at + 6] = 0; m[at + 7] = 0; m[at + 8] = sn; m[at + 9] = 0; m[at + 10] = cs; m[at + 11] = 0;
        m[at + 12] = cand[o]; m[at + 13] = cand[o + 1]; m[at + 14] = cand[o + 2]; m[at + 15] = 1;
        (level.fade.array as Float32Array)[n] = through >= 1 ? 2 : through;
      }
      stood = 0; drawnTriangles = 0;
      kinds.forEach((kind, k) => kind.meshes.forEach((l, slot) => { l.mesh.count = counts[k][slot]; l.mesh.visible = counts[k][slot] > 0; l.mesh.instanceMatrix.needsUpdate = true; l.fade.needsUpdate = true; stood += counts[k][slot]; drawnTriangles += counts[k][slot] * l.triangles; }));
    },
    stones: () => stood, triangles: () => drawnTriangles,
    dispose() { for (const kind of kinds) { for (const l of kind.meshes) { l.mesh.geometry.dispose(); l.mesh.dispose(); } kind.owned(); } group.removeFromParent(); },
  };
}
