// Renders the hero device poster (public/og/hero-poster.jpg) from the same drawing code as the live
// 3D screen (src/scripts/gl/screenDraw.ts), so the poster and the animation always match.
// Transparent background so the poster sits on any page colour. Writes a PNG; convert to WebP with:
//   python3 -c "from PIL import Image; Image.open('public/og/hero-poster.png').save('public/og/hero-poster.webp', quality=86, method=6)"
// Usage: node scripts/hero-poster.mjs            -> writes the poster
//        node scripts/hero-poster.mjs <dir>      -> also writes one frame per service into <dir> for review
import { build } from 'vite';
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';

const out = await build({
  logLevel: 'silent',
  configFile: false,
  build: {
    write: false,
    minify: false,
    lib: { entry: 'src/scripts/gl/screenDraw.ts', name: 'ScreenDraw', formats: ['iife'], fileName: 'screen' },
  },
});
const code = (Array.isArray(out) ? out[0] : out).output[0].code;
const inter = readFileSync('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2').toString('base64');
const mono = readFileSync('node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2').toString('base64');

const html = `<html><head><style>
@font-face{font-family:'Inter Variable';src:url(data:font/woff2;base64,${inter}) format('woff2');font-weight:100 900}
@font-face{font-family:'JetBrains Mono';src:url(data:font/woff2;base64,${mono}) format('woff2')}
*{margin:0;box-sizing:border-box}
body{width:820px;height:530px;background:transparent;display:grid;place-items:center;overflow:hidden}
.device{width:760px;height:482px;border-radius:16px;padding:9px;background:#0c0c0c;
  box-shadow:0 0 0 3px #9cff33,0 0 40px rgba(156,255,51,.25),inset 0 1px 0 rgba(255,255,255,.08)}
canvas{width:100%;height:100%;display:block;border-radius:8px}
</style></head><body><div class="device"><canvas></canvas></div>
<script>${code}</script></body></html>`;

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 820, height: 530 }, deviceScaleFactor: 1.5 });
await page.setContent(html);
// Canvas text only triggers font loading on first use, so load every weight up front.
await page.evaluate(() => Promise.all(['400', '500', '600', '700', '800'].map((w) => document.fonts.load(`${w} 40px "Inter Variable"`)).concat(document.fonts.load('400 20px "JetBrains Mono"'))));
const render = (t) => page.evaluate((t) => {
  const c = document.querySelector('canvas');
  c.width = 1600; c.height = 968;
  globalThis.ScreenDraw.drawScreen(c.getContext('2d'), c.width, c.height, t);
}, t);

await render(await page.evaluate(() => globalThis.ScreenDraw.POSTER_T));
await page.screenshot({ path: 'public/og/hero-poster.png', omitBackground: true });
console.log('wrote public/og/hero-poster.png');

const reviewDir = process.argv[2];
if (reviewDir) {
  const slide = await page.evaluate(() => globalThis.ScreenDraw.SLIDE);
  for (let i = 0; i < 12; i++) {
    await render(i * slide + 2.8);
    await page.screenshot({ path: `${reviewDir}/screen-${String(i + 1).padStart(2, '0')}.png` });
  }
  console.log('wrote review frames to', reviewDir);
}
await browser.close();
