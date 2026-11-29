import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// The studio reads the packages' source directly (no build step between them) and the recipes from rocks/.
export default defineConfig({
  resolve: {
    alias: {
      '@crag/core': resolve(__dirname, '../../packages/core/src/index.ts'),
      '@crag/three': resolve(__dirname, '../../packages/three/src/index.ts'),
      '@crag/export': resolve(__dirname, '../../packages/export/src/index.ts'),
    },
  },
  server: { port: 5211, strictPort: true, fs: { allow: [resolve(__dirname, '../..')] } },
  preview: { port: 5212 },
  worker: { format: 'es' },
  // (two pages are built: the studio itself and its stone ground page, which the studio's list links to)
  build: { target: 'es2022', rollupOptions: { input: { main: resolve(__dirname, 'index.html'), ground: resolve(__dirname, 'ground.html') } } },
});
