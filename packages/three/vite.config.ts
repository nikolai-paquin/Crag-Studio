import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { glslMinify } from './glsl-minify.mjs';

// three.js stays the user's own copy, and @crag/core is its own package: neither is bundled in.
// (shader text minified by glsl-minify.mjs, the JavaScript's whitespace too: the runtime budget is counted on these files)
export default defineConfig({
  plugins: [glslMinify()],
  build: {
    target: 'es2022',
    lib: { entry: { index: resolve(__dirname, 'src/index.ts') }, formats: ['es'] },
    rollupOptions: { external: [/^three($|\/)/, /^@crag\/core($|\/)/], output: { minify: true } },
  },
});
