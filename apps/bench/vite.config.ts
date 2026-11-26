import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { homedir } from 'node:os';

// The canyon bench reads Terrain (land and renderer) from its own folder, read only: its packages from source, its
// first canyon's recipe, and its ground packs, served as Terrain's own studio serves them. This is the one place in
// the repo that reaches into a neighbour, and only for judging: no package depends on it, and `npm run build` does
// not build it. TERRAIN_DIR names the folder if it is not in its usual place.
const terrain = process.env.TERRAIN_DIR ?? resolve(homedir(), 'World Builder | Terrian builder');
export default defineConfig({
  resolve: {
    alias: {
      '@terrain/core': resolve(terrain, 'packages/core/src/index.ts'),
      '@terrain/three': resolve(terrain, 'packages/three/src/index.ts'),
      '@terrain/first-canyon': resolve(terrain, 'terrains/canyon/first-canyon/recipe.json'),
      '@crag/core': resolve(__dirname, '../../packages/core/src/index.ts'),
      '@crag/three': resolve(__dirname, '../../packages/three/src/index.ts'),
    },
    // (Terrain's packages must draw with the same three.js as Crag's)
    dedupe: ['three'],
  },
  publicDir: resolve(terrain, 'assets'),
  worker: { format: 'es' },
  server: { port: 5214, strictPort: true, fs: { allow: [resolve(__dirname, '../..'), terrain] } },
});
