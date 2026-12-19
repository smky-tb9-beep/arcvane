// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  site: process.env.SITE ?? 'https://arcsteadstudio.com',
  base: process.env.BASE_PATH ?? '/',
  outDir: process.env.OUT_DIR ?? './dist',
  trailingSlash: 'ignore',
  integrations: [sitemap()],
  vite: {
    // three.js add-ons import 'three'; point them at the WebGPU build so only one copy of three ships.
    // 'three-classic' is the plain WebGL build, for the hero cube (HeroCube.astro), whose shaders patch
    // three's WebGL materials. Both builds share three.core.js, so the core still ships once.
    resolve: {
      alias: [
        { find: /^three$/, replacement: 'three/webgpu' },
        { find: /^three-classic$/, replacement: fileURLToPath(new URL('./node_modules/three/build/three.module.js', import.meta.url)) },
      ],
    },
  },
});
