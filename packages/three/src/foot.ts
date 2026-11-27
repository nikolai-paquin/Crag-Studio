// The foot blend: where a stood piece meets the land, the land's ground is faded onto the rock, so the piece reads
// as coming out of the ground and not as set down on it. Nothing is drawn in front of the rock and nothing is cut:
// only its colour and roughness change, in a band above the ground line.
//
// The ground line is the land's own, not the piece's: a piece stood on a slope is sunk by metres at its back, so
// where it meets the ground differs all round it. The land's height grid is handed to the shader as a picture and
// read at each fragment's place (between samples, as stand() reads it). The band's upper edge is broken up by a
// little lattice noise (K. Perlin, "An image synthesizer", SIGGRAPH 1985), so it is not a ruled line, and it reaches
// higher where the rock lies flatter, since dust and sand settle on ledges and not on walls.
import * as THREE from 'three';

export interface FootOptions {
  /** The land's height grid, as in @crag/core's Land: sample (i, j) at index j * size + i, i east, j south, the
   * middle of the land at the origin; `extent` metres along each side. */
  height: Float32Array; size: number; extent: number;
  /** The ground's colour: one colour, or a picture of the land (RGBA bytes, sRGB, `size` by `size`, laid as the heights are). */
  colour: THREE.ColorRepresentation | Uint8Array;
  /** How far above the ground the blend reaches on an upright face, metres (default 0.5); on flatter rock up to three times that. */
  band?: number;
  /** How much of the ground's colour shows at the ground line itself, 0 to 1 (default 0.9). */
  strength?: number;
}

export interface Foot {
  /** Splices the blend into a piece's material, after anything already spliced into it. */
  install(material: THREE.MeshStandardMaterial): void;
  /** The matrix that takes world space to the land's own space: keep it up to date if the land is moved. */
  readonly toLand: THREE.Matrix4;
  dispose(): void;
}

const VERTEX_HEAD = /* glsl */ `
uniform mat4 cragFootToLand;
varying vec3 vCragFootAt;
varying float vCragFootUp;`;
const VERTEX_BODY = /* glsl */ `
  vCragFootAt = (cragFootToLand * modelMatrix * vec4(transformed, 1.0)).xyz;
  vCragFootUp = normalize(mat3(cragFootToLand) * mat3(modelMatrix) * objectNormal).y;`;
const fragmentHead = (picture: boolean) => /* glsl */ `
uniform sampler2D cragFootLand;
uniform vec4 cragFootSize; // samples a side, metres a side, the band, the strength
${picture ? 'uniform sampler2D cragFootPicture;' : 'uniform vec3 cragFootColour;'}
varying vec3 vCragFootAt;
varying float vCragFootUp;
float cragFootGround(vec2 at) {
  vec2 f = clamp((at / cragFootSize.y + 0.5) * (cragFootSize.x - 1.0), 0.0, cragFootSize.x - 1.001), u = fract(f);
  ivec2 i = ivec2(floor(f));
  return mix(mix(texelFetch(cragFootLand, i, 0).r, texelFetch(cragFootLand, i + ivec2(1, 0), 0).r, u.x),
    mix(texelFetch(cragFootLand, i + ivec2(0, 1), 0).r, texelFetch(cragFootLand, i + ivec2(1, 1), 0).r, u.x), u.y);
}
float cragFootHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cragFootNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(cragFootHash(i), cragFootHash(i + vec3(1, 0, 0)), u.x), mix(cragFootHash(i + vec3(0, 1, 0)), cragFootHash(i + vec3(1, 1, 0)), u.x), u.y),
    mix(mix(cragFootHash(i + vec3(0, 0, 1)), cragFootHash(i + vec3(1, 0, 1)), u.x), mix(cragFootHash(i + vec3(0, 1, 1)), cragFootHash(i + vec3(1, 1, 1)), u.x), u.y), u.z);
}
float cragFootShare() {
  float above = vCragFootAt.y - cragFootGround(vCragFootAt.xz);
  // (the band: wider on rock that lies flatter, its edge moved up and down by noise at two sizes)
  float band = cragFootSize.z * (1.0 + 2.0 * smoothstep(0.35, 0.9, vCragFootUp)) * (0.55 + 0.6 * cragFootNoise(vCragFootAt * 1.7) + 0.35 * cragFootNoise(vCragFootAt * 6.3));
  return cragFootSize.w * (1.0 - smoothstep(0.0, band, above));
}`;
const fragmentColour = (picture: boolean) => /* glsl */ `
  float cragFoot = cragFootShare();
  diffuseColor.rgb = mix(diffuseColor.rgb, ${picture ? 'texture2D(cragFootPicture, vCragFootAt.xz / cragFootSize.y + 0.5).rgb' : 'cragFootColour'}, cragFoot);`;
const FRAGMENT_ROUGH = /* glsl */ `
  roughnessFactor = mix(roughnessFactor, 0.96, cragFoot);`;

/** A foot blend for the pieces stood on one land. Its pictures are shared by every material it is installed in. */
export function createFoot(o: FootOptions): Foot {
  const land = new THREE.DataTexture(o.height, o.size, o.size, THREE.RedFormat, THREE.FloatType);
  land.minFilter = land.magFilter = THREE.NearestFilter;
  land.needsUpdate = true;
  const picture = o.colour instanceof Uint8Array ? new THREE.DataTexture(o.colour, o.size, o.size, THREE.RGBAFormat) : null;
  if (picture) { picture.colorSpace = THREE.SRGBColorSpace; picture.minFilter = picture.magFilter = THREE.LinearFilter; picture.needsUpdate = true; }
  const toLand = new THREE.Matrix4();
  const uniforms = {
    cragFootLand: { value: land }, cragFootToLand: { value: toLand }, cragFootSize: { value: new THREE.Vector4(o.size, o.extent, o.band ?? 0.5, o.strength ?? 0.9) },
    ...(picture ? { cragFootPicture: { value: picture } } : { cragFootColour: { value: new THREE.Color(o.colour as THREE.ColorRepresentation) } }),
  };
  return {
    toLand,
    install(material) {
      const before = material.onBeforeCompile, keyBefore = material.customProgramCacheKey;
      material.onBeforeCompile = (shader, renderer) => {
        before?.call(material, shader, renderer);
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${VERTEX_HEAD}`).replace('#include <project_vertex>', `#include <project_vertex>${VERTEX_BODY}`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>${fragmentHead(!!picture)}`)
          .replace('#include <map_fragment>', `#include <map_fragment>${fragmentColour(!!picture)}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>${FRAGMENT_ROUGH}`);
      };
      material.customProgramCacheKey = () => `${keyBefore?.call(material) ?? ''}|crag-foot-${picture ? 'picture' : 'colour'}`;
      material.needsUpdate = true;
    },
    dispose() { land.dispose(); picture?.dispose(); },
  };
}
