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
// then forty), every stone of one kind and level in one draw call, and it sinks into the ground over the outer
// part of the ring, where the baked ground takes over, so none pops in or out.
import * as THREE from 'three';
import type { Ground, Rock } from '@crag/core';
import type { LoadedRock } from './load';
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
  /** How far from the eye stones are stood, metres (default 28). */
  radius?: number;
  /** Stones to a square metre, before `mask` (default 1.5). */
  density?: number;
  /** The most stones stood at once (default 6000): the cost is this, whatever the area. */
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
  /** Which levels of detail to draw near and far (default 2 and 3), and the distance they hand over at, metres (default 9). */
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

/** Stones stood round the eye on stone ground. `stones` are the different stones to stand (a set's pieces, say),
 * each a rock built here or loaded from a GLB. */
export function createScatter(stones: readonly (Rock | LoadedRock)[], options: ScatterOptions = {}): Scatter {
  const radius = options.radius ?? 28, density = options.density ?? 1.5, most = options.most ?? 6000, sink = options.sink ?? 0.25, seed = options.seed ?? 1;
  const least = options.least ?? 0.6, largest = options.largest ?? 1.4, near = options.near ?? 9, want = options.levels ?? [2, 3];
  const ground = options.ground ?? (() => 0), mask = options.mask, sizeAt = options.size;
  // (a cell of the grid holds about eight stones: small enough that few lie outside the ring, large enough to be few)
  const cell = Math.max(1, Math.min(8, Math.sqrt(8 / density))), per = density * cell * cell;
  const group = new THREE.Group();
  group.name = 'scatter';
  const kinds = stones.map((rock) => {
    const { levels, owned } = levelsOf(rock), b = rock.pieces[0].bounds, tall = b.max[1];
    const meshes = [0, 1].map((slot) => {
      const l = levels[Math.min(levels.length - 1, want[slot])], mesh = new THREE.InstancedMesh(l.geometry, l.material, most);
      mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = options.shadows ?? false; mesh.receiveShadow = true;
      mesh.name = `${rock.id}-scatter-${slot}`;
      group.add(mesh);
      return { mesh, triangles: (l.geometry.getIndex()?.count ?? l.geometry.getAttribute('position').count) / 3 };
    });
    return { meshes, tall, owned };
  });
  // The stones that might be drawn: x, y, z, scale, the cosine and sine of the turn, which kind. Made afresh when
  // the eye has moved a cell's width from where they were last made.
  let cand = new Float32Array(0), candidates = 0, madeX = Infinity, madeZ = Infinity, lastX = Infinity, lastZ = Infinity, stood = 0, drawnTriangles = 0;
  const make = (ex: number, ez: number) => {
    const reach = radius + cell, c0 = Math.floor((ex - reach) / cell), c1 = Math.floor((ex + reach) / cell), r0 = Math.floor((ez - reach) / cell), r1 = Math.floor((ez + reach) / cell);
    // (if the ring would hold more than the cap, a share of the stones is left out everywhere, by lot, evenly)
    const expected = 3.1416 * reach * reach * density, keep = expected > most ? most / expected : 1;
    const out: number[] = [];
    for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) {
      const count = Math.floor(per) + (lot(i, j, 0, seed) < per - Math.floor(per) ? 1 : 0);
      for (let k = 0; k < count && out.length / 7 < most; k++) {
        if (lot(i, j, 5 + k * 7, seed) >= keep) continue;
        const x = (i + lot(i, j, 1 + k * 7, seed)) * cell, z = (j + lot(i, j, 2 + k * 7, seed)) * cell;
        if (mask && lot(i, j, 3 + k * 7, seed) >= mask(x, z)) continue;
        const u = lot(i, j, 4 + k * 7, seed), which = Math.floor(lot(i, j, 6 + k * 7, seed) * kinds.length) % kinds.length, s = (least + (largest - least) * u * u * u) * (sizeAt ? sizeAt(x, z) : 1), turn = 6.2832 * lot(i, j, 7 + k * 7, seed);
        out.push(x, ground(x, z) - sink * kinds[which].tall * s, z, s, Math.cos(turn), Math.sin(turn), which);
      }
    }
    cand = Float32Array.from(out); candidates = out.length / 7; madeX = ex; madeZ = ez;
  };
  return {
    group,
    update(camera) {
      group.updateWorldMatrix(true, false); camera.updateWorldMatrix(true, false);
      eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(toLocal.copy(group.matrixWorld).invert());
      if (Math.abs(eye.x - madeX) > cell || Math.abs(eye.z - madeZ) > cell) make(eye.x, eye.z);
      else if (Math.abs(eye.x - lastX) < 0.05 && Math.abs(eye.z - lastZ) < 0.05) return;
      lastX = eye.x; lastZ = eye.z;
      const counts = kinds.map(() => [0, 0]), fadeFrom = 0.75 * radius;
      for (let c = 0; c < candidates; c++) {
        const o = c * 7, dx = cand[o] - eye.x, dz = cand[o + 2] - eye.z, d = Math.sqrt(dx * dx + dz * dz);
        if (d >= radius) continue;
        // (over the outer quarter of the ring a stone shrinks and sinks into the ground it stands on)
        const fade = d <= fadeFrom ? 1 : (radius - d) / (radius - fadeFrom), s = cand[o + 3] * (0.25 + 0.75 * fade), which = cand[o + 6], slot = d < near ? 0 : 1, kind = kinds[which], n = counts[which][slot]++;
        const m = kind.meshes[slot].mesh.instanceMatrix.array as Float32Array, at = n * 16, cs = cand[o + 4] * s, sn = cand[o + 5] * s;
        m[at] = cs; m[at + 1] = 0; m[at + 2] = -sn; m[at + 3] = 0; m[at + 4] = 0; m[at + 5] = s; m[at + 6] = 0; m[at + 7] = 0; m[at + 8] = sn; m[at + 9] = 0; m[at + 10] = cs; m[at + 11] = 0;
        m[at + 12] = cand[o]; m[at + 13] = cand[o + 1] - (1 - fade) * 0.6 * kind.tall * cand[o + 3]; m[at + 14] = cand[o + 2]; m[at + 15] = 1;
      }
      stood = 0; drawnTriangles = 0;
      kinds.forEach((kind, k) => kind.meshes.forEach((l, slot) => { l.mesh.count = counts[k][slot]; l.mesh.visible = counts[k][slot] > 0; l.mesh.instanceMatrix.needsUpdate = true; stood += counts[k][slot]; drawnTriangles += counts[k][slot] * l.triangles; }));
    },
    stones: () => stood, triangles: () => drawnTriangles,
    dispose() { for (const kind of kinds) { for (const l of kind.meshes) l.mesh.dispose(); kind.owned(); } group.removeFromParent(); },
  };
}
