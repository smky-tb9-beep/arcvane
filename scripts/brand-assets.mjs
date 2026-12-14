// Renders brand raster assets (OG image, apple touch icon, PNG favicon) and the wordmark/full SVGs.
// Run: node scripts/brand-assets.mjs   (uses the installed Chrome via Playwright)
import { chromium } from '@playwright/test';
import { writeFile, mkdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';

const LIME = '#9cff33';
// Light theme colours (keep in step with src/styles/tokens.css).
const BG = '#f4f2ec', INK = '#121212', TEXT = '#4a4842', ACCENT_INK = '#3d7400';
const MARK = 'M12 39 V21 A12 12 0 0 1 36 21 V39 M4 32 L44 22';
const inter = readFileSync('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2').toString('base64');
const fontCss = `@font-face{font-family:Inter;src:url(data:font/woff2;base64,${inter}) format('woff2');font-weight:100 900}`;

const markSvg = (size, stroke = 4.5, color = LIME) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="${size}" height="${size}"><path d="${MARK}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const ogHtml = `<html><head><style>${fontCss}
*{margin:0}body{width:1200px;height:630px;background:${BG};color:${INK};font-family:Inter;display:flex;flex-direction:column;justify-content:space-between;padding:64px;box-sizing:border-box}
.top{display:flex;align-items:center;gap:18px;font-weight:800;letter-spacing:.08em;font-size:28px}
h1{font-size:170px;font-weight:800;letter-spacing:-.045em;line-height:.8}
h1 span{color:${ACCENT_INK}}
p{font-size:34px;font-weight:300;color:${TEXT}}
</style></head><body><div class="top">${markSvg(48, 4.5, ACCENT_INK)}ARCSTEAD STUDIO</div><h1>ARC<span>*</span>STEAD</h1><p>We build it. We run it. We grow it with you.</p></body></html>`;

const iconHtml = (px) => `<html><body style="margin:0;width:${px}px;height:${px}px;background:#000;display:grid;place-items:center">${markSvg(Math.round(px * 0.72), 5)}</body></html>`;

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
await mkdir('public/og', { recursive: true });

await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(ogHtml);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'public/og/default.png' });

for (const [px, out] of [[180, 'public/apple-touch-icon.png'], [32, 'public/favicon-32.png'], [512, 'public/icon-512.png']]) {
  await page.setViewportSize({ width: px, height: px });
  await page.setContent(iconHtml(px));
  await page.screenshot({ path: out });
}
await browser.close();

await writeFile('public/logo-wordmark.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 40"><text x="0" y="32" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="36" letter-spacing="3" fill="${INK}">ARCSTEAD</text></svg>\n`);
await writeFile('public/logo-full.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 48"><path d="${MARK}" fill="none" stroke="${ACCENT_INK}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><text x="60" y="38" font-family="Inter, Arial, sans-serif" font-weight="800" font-size="36" letter-spacing="3" fill="${INK}">ARCSTEAD</text></svg>\n`);
console.log('brand assets written');
