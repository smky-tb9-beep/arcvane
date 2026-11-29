// Captures every sitemap page at 1440 and 390 wide into ./screenshots for visual review.
// Usage: preview running on LH_BASE (default http://localhost:4321), then: node scripts/screenshots.mjs
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const BASE = process.env.LH_BASE ?? 'http://localhost:4321';
const xml = await (await fetch(`${BASE}/sitemap-0.xml`)).text();
const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
await mkdir('screenshots', { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500, isMobile: w < 500 });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('av-loaded', '1'); } catch {} });
  const page = await ctx.newPage();
  for (const p of paths) {
    await page.goto(BASE + p, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    const name = (p.replace(/\/$/, '').replace(/\//g, '_') || '_home') + `-${w}.png`;
    await page.screenshot({ path: `screenshots/${name}` });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    console.log(`${overflow ? 'OVERFLOW' : 'ok      '} ${w} ${p}`);
  }
  await ctx.close();
}
await browser.close();
