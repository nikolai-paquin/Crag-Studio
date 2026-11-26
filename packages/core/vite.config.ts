import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// One entry, no dependencies: the generator runs anywhere (browser, worker, Node).
export default defineConfig({
  build: {
    target: 'es2022',
    lib: { entry: { index: resolve(__dirname, 'src/index.ts') }, formats: ['es'] },
    rollupOptions: { output: { minify: true } },
  },
});
