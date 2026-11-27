import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createFoot } from '../src/foot';

// The blend itself is a shader and is judged in pictures (scripts/slope.mjs, with and without &foot=none). What can
// be checked here is that it is spliced into a material without undoing what was spliced in before it.
const fake = () => ({ uniforms: {} as Record<string, unknown>, vertexShader: 'A\n#include <common>\nB\n#include <project_vertex>\nC', fragmentShader: 'A\n#include <common>\nB\n#include <map_fragment>\nC\n#include <roughnessmap_fragment>\nD' });
const land = { height: new Float32Array(16), size: 4, extent: 30 };

describe('the foot blend', () => {
  it('adds its own code and uniforms after whatever the material already had', () => {
    const material = new THREE.MeshStandardMaterial();
    material.onBeforeCompile = (shader) => { shader.uniforms.before = { value: 1 }; shader.fragmentShader = shader.fragmentShader.replace('A', 'FIRST'); };
    material.customProgramCacheKey = () => 'first';
    const foot = createFoot({ ...land, colour: '#8a6046' });
    foot.install(material);
    const shader = fake();
    material.onBeforeCompile(shader as never, null as never);
    expect(shader.uniforms.before).toBeDefined();
    expect(shader.fragmentShader.startsWith('FIRST')).toBe(true);
    for (const name of ['cragFootLand', 'cragFootToLand', 'cragFootSize', 'cragFootColour']) expect(shader.uniforms[name], name).toBeDefined();
    expect(shader.vertexShader).toContain('vCragFootAt = ');
    expect(shader.fragmentShader).toContain('diffuseColor.rgb = mix(diffuseColor.rgb, cragFootColour, cragFoot)');
    expect(shader.fragmentShader).toContain('roughnessFactor = mix(roughnessFactor');
    // (the colour is changed after the rock's own colour map is read, the roughness after its roughness map)
    expect(shader.fragmentShader.indexOf('cragFootShare();')).toBeGreaterThan(shader.fragmentShader.indexOf('#include <map_fragment>'));
    expect(material.customProgramCacheKey()).toBe('first|crag-foot-colour');
    foot.dispose();
  });
  it('takes a picture of the land for its colour, and its band and strength as given', () => {
    const material = new THREE.MeshStandardMaterial(), foot = createFoot({ ...land, colour: new Uint8Array(64), band: 0.8, strength: 0.7 });
    foot.install(material);
    const shader = fake();
    material.onBeforeCompile(shader as never, null as never);
    expect(shader.uniforms.cragFootPicture).toBeDefined();
    expect(shader.uniforms.cragFootColour).toBeUndefined();
    expect(shader.fragmentShader).toContain('texture2D(cragFootPicture');
    expect((shader.uniforms.cragFootSize as { value: THREE.Vector4 }).value.toArray()).toEqual([4, 30, 0.8, 0.699999988079071].map((v, i) => (i === 3 ? expect.closeTo(0.7, 5) : v)));
    expect(material.customProgramCacheKey()).toContain('crag-foot-picture');
  });
});
