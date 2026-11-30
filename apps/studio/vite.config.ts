import { defineConfig } from 'vite';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

// The ground page's Save: the dev server writes grounds/<id>/ground.json. A page cannot write a file itself, and
// nothing else can be written through this: the id must be plain words joined by hyphens, the body a JSON object of
// modest size with that id, and the file is always that one name in that one folder. It exists only while the studio
// is run with `npm run dev`.
const saveGround = (): Plugin => ({
  name: 'crag-save-ground', apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__crag/ground', (req, res) => {
      const tell = (status: number, body: object) => { res.statusCode = status; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(body)); };
      if (req.method !== 'POST') { tell(405, { error: 'Only POST.' }); return; }
      let text = '';
      req.on('data', (chunk) => { text += chunk; if (text.length > 65536) req.destroy(); });
      req.on('end', () => {
        try {
          const ground = JSON.parse(text) as { id?: unknown; name?: unknown; stones?: unknown; bake?: unknown; scatter?: unknown };
          if (typeof ground.id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(ground.id) || ground.id.length > 60) { tell(400, { error: 'The ground needs an id of lower-case words joined by hyphens.' }); return; }
          if (typeof ground.name !== 'string' || typeof ground.stones !== 'string' || typeof ground.bake !== 'object' || !Array.isArray(ground.scatter)) { tell(400, { error: 'That is not a ground.' }); return; }
          const folder = resolve(__dirname, '../../grounds', ground.id);
          if (!existsSync(folder)) mkdirSync(folder, { recursive: true });
          writeFileSync(resolve(folder, 'ground.json'), `${JSON.stringify(ground, null, 2)}\n`);
          tell(200, { saved: `grounds/${ground.id}/ground.json` });
        } catch { tell(400, { error: 'That is not JSON.' }); }
      });
    });
  },
});

// The studio reads the packages' source directly (no build step between them) and the recipes from rocks/.
export default defineConfig({
  // Where the built studio is served from. '/' unless CRAG_BASE says otherwise: the public demo on GitHub Pages lives
  // under /<repository name>/, and its workflow (.github/workflows/pages.yml) sets this.
  base: process.env.CRAG_BASE ?? '/',
  plugins: [saveGround()],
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
