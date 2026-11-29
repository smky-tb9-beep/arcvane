// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: process.env.SITE ?? 'https://arcvane.com',
  base: process.env.BASE_PATH ?? '/',
  outDir: process.env.OUT_DIR ?? './dist',
  trailingSlash: 'ignore',
  integrations: [sitemap()],
  vite: {
    // three.js add-ons import 'three'; point them at the WebGPU build so only one copy of three ships.
    resolve: { alias: [{ find: /^three$/, replacement: 'three/webgpu' }] },
  },
});
