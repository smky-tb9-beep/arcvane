// Builds the site under the GitHub Pages sub-path and serves it on :4322 (used by the base-path e2e project).
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const BASE = '/arcvane-website/';
const OUT = './dist-base';
const env = { ...process.env, BASE_PATH: BASE, OUT_DIR: OUT };
const b = spawnSync('npx', ['astro', 'build'], { env, stdio: 'inherit', shell: true });
if (b.status !== 0) process.exit(b.status ?? 1);

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2',
  '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain', '.ico': 'image/x-icon', '.mp4': 'video/mp4',
};

async function resolveFile(p) {
  for (const c of [p, join(p, 'index.html'), `${p}.html`]) {
    try { if ((await stat(c)).isFile()) return c; } catch {}
  }
  return null;
}

createServer(async (req, res) => {
  const url = decodeURIComponent((req.url ?? '/').split('?')[0]);
  if (!url.startsWith(BASE)) { res.writeHead(404).end('outside base'); return; }
  const rel = normalize(url.slice(BASE.length)).replace(/^(\.\.[/\\])+/, '');
  const file = await resolveFile(join(OUT, rel));
  if (!file) {
    const nf = await resolveFile(join(OUT, '404.html'));
    res.writeHead(404, { 'content-type': TYPES['.html'] }).end(nf ? await readFile(nf) : 'not found');
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(await readFile(file));
}).listen(4322, () => console.log('base-path server on http://localhost:4322' + BASE));
