// Captures cover, gallery and mobile screenshots of live client sites into src/assets/work/<slug>.
// Usage: node scripts/capture-sites.mjs
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const sites = [
  { slug: 'nasir-polyclinic', url: 'https://nasirpolyclinic.com/en/' },
  { slug: 'learnisium-hub', url: 'https://learnisiumhub.com/' },
  { slug: 'minsa-organic', url: 'https://minsaorganic.com/' },
];

// Closes campaign/cookie popups so they don't cover the screenshot.
const dismiss = async (page) => {
  await page.keyboard.press('Escape').catch(() => {});
  for (const sel of ['[aria-label*="close" i]', 'button:has-text("×")', '.modal .close', '[data-dismiss="modal"]']) {
    const el = page.locator(sel).first();
    if (await el.isVisible().catch(() => false)) await el.click({ timeout: 2000 }).catch(() => {});
  }
  await page.waitForTimeout(800);
};

const only = process.argv[2];
const browser = await chromium.launch({ channel: 'chrome' });
for (const s of sites.filter((x) => !only || x.slug === only)) {
  const dir = `src/assets/work/${s.slug}`;
  await mkdir(dir, { recursive: true });
  const desk = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await desk.goto(s.url, { waitUntil: 'networkidle', timeout: 60_000 }).catch(() => {});
  await desk.waitForTimeout(3000);
  await dismiss(desk);
  // Scroll through once so lazy images and reveal animations load.
  const h = await desk.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 600) { await desk.evaluate((y) => scrollTo(0, y), y); await desk.waitForTimeout(250); }
  await desk.evaluate(() => scrollTo(0, 0)); await desk.waitForTimeout(1500);
  await desk.screenshot({ path: `${dir}/cover.jpg`, type: 'jpeg', quality: 82 });
  for (const [i, f] of [0.3, 0.6].entries()) {
    await desk.evaluate((f) => scrollTo(0, document.documentElement.scrollHeight * f), f);
    await desk.waitForTimeout(1500);
    await desk.screenshot({ path: `${dir}/shot-${i + 1}.jpg`, type: 'jpeg', quality: 82 });
  }
  const text = await desk.evaluate(() => document.title + '\n' + (document.querySelector('meta[name=description]')?.content ?? '') + '\n' + document.body.innerText);
  await writeFile(`${process.env.SP}/${s.slug}.txt`, text);
  await desk.close();
  const mob = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await mob.goto(s.url, { waitUntil: 'networkidle', timeout: 60_000 }).catch(() => {});
  await mob.waitForTimeout(3000);
  await dismiss(mob);
  await mob.screenshot({ path: `${dir}/mobile.jpg`, type: 'jpeg', quality: 82 });
  await mob.close();
  console.log('done', s.slug);
}
await browser.close();
