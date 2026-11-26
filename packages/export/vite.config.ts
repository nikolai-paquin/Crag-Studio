import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// One entry. @crag/core stays its own package; this package never loads three.js.
export default defineConfig({
  build: {
    target: 'es2022',
    lib: { entry: { index: resolve(__dirname, 'src/index.ts') }, formats: ['es'] },
    rollupOptions: { external: [/^@crag\/core($|\/)/, /^node:/] },
  },
});
