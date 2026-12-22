// Captures 4K section screenshots and full-page scrolls of live client sites into src/assets/work/<slug>.
//   cover.jpg          hero, 3840×2160 (1920×1080 at 2×)
//   shot-1..3.jpg      the page's own <section>s, each aligned to the top of the frame, 3840×2160
//   full.jpg           whole desktop page, 1920 wide (capped at 8000 px: GPU texture limit)
//   mobile.jpg         phone hero, 1170×2532 (390×844 at 3×)
//   mobile-full.jpg    whole phone page, 780 wide (capped at 8000 px)
// Usage: node scripts/capture-sites.mjs [slug]
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

// Optional per site: `shots` picks the sections to capture by selector, or { sel, gap, click, wait } to set the space
// above it (default 100), click something in it first and wait longer for its animation. `tallCss` is applied to the desktop whole-page capture only.
const sites = [
  { slug: 'smk-residence', url: 'https://smky-tb9-beep.github.io/smk-residence/' },
  { slug: 'nasir-polyclinic', url: 'https://nasirpolyclinic.com/en/' },
  {
    slug: 'learnisium-hub', url: 'https://learnisiumhub.com/',
    // The live-lesson demo cycles through subjects: restart it on Maths and wait until the sum is solved.
    shots: [{ sel: '.lv-mark', click: '.lv-mark .hx-tab', wait: 5000 }, { sel: '#exam-boards', gap: 0 }, { sel: '#pricing', gap: 0 }],
  },
  { slug: 'minsa-organic', url: 'https://minsaorganic.com/' },
  { slug: 'all-age-care', url: 'https://www.allagecare.com/' },
  {
    slug: '3m-infra-group', url: 'https://3minfragroup.com/',
    shots: ['.sx-step', '#immersive-preview', '.pec-band'],
    // The sector list dims and spaces out its steps for a scroll effect, which leaves the whole-page capture mostly blank.
    tallCss: '.sx-step{opacity:1!important;min-height:0!important}',
  },
];
const MAX_TALL = 8000; // WebGPU's default max texture size is 8192
const JPEG = { type: 'jpeg', quality: 88, timeout: 180_000 }; // WebGL-heavy pages (SMK) render slowly at 4K

// Closes campaign/cookie popups so they don't cover the screenshot.
const dismiss = async (page) => {
  await page.keyboard.press('Escape').catch(() => {});
  for (const sel of ['[aria-label*="close" i]', 'button:has-text("×")', '.modal .close', '[data-dismiss="modal"]', 'button:has-text("Accept")']) {
    const el = page.locator(sel).first();
    if (await el.isVisible().catch(() => false)) await el.click({ timeout: 2000 }).catch(() => {});
  }
  await page.waitForTimeout(800);
};

// Load the page and scroll through once so lazy images and reveal animations have run.
const open = async (page, url) => {
  await page.goto(url, { waitUntil: 'networkidle', timeout: 90_000 }).catch(() => {});
  await page.waitForTimeout(3500);
  await dismiss(page);
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 500) { await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(220); }
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(1800);
};

// Tops of the page's top-level sections (not nested in another section), tall enough to fill a frame.
// Shifted up by the sticky header's height so it doesn't cover the section's heading.
const sectionTops = (page) => page.evaluate(() => {
  const header = [...document.querySelectorAll('body *')]
    .filter((el) => ['fixed', 'sticky'].includes(getComputedStyle(el).position) && el.getBoundingClientRect().top <= 1 && el.getBoundingClientRect().width > innerWidth * 0.5)
    .reduce((m, el) => Math.max(m, el.getBoundingClientRect().bottom), 0);
  const all = [...document.querySelectorAll('section, main > div, [class*="section"]')];
  const tops = all
    .filter((el) => !el.parentElement?.closest('section') && el.getBoundingClientRect().height >= 380)
    .map((el) => Math.round(el.getBoundingClientRect().top + scrollY))
    .filter((y) => y > 200)
    .sort((a, b) => a - b);
  return tops.filter((y, i) => i === 0 || y - tops[i - 1] > 500).map((y) => Math.max(0, y - header - 12)); // skip near-duplicates
});

// Pick n evenly spread items.
const spread = (arr, n) => (arr.length <= n ? arr : Array.from({ length: n }, (_, i) => arr[Math.round((i * (arr.length - 1)) / (n - 1))]));

const only = process.argv[2];
const args = ['--ignore-gpu-blocklist', '--enable-gpu-rasterization'];
const browser = await chromium.launch({ channel: 'chrome', args }).catch(() => chromium.launch({ args }));
for (const s of sites.filter((x) => !only || x.slug === only)) {
  const dir = `src/assets/work/${s.slug}`;
  await mkdir(dir, { recursive: true });

  const desk = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
  await open(desk, s.url);
  await desk.screenshot({ path: `${dir}/cover.jpg`, ...JPEG });
  const shots = s.shots?.map((x) => (typeof x === 'string' ? { sel: x } : x));
  const tops = shots
    ? await desk.evaluate((list) => list.map(({ sel, gap = 100 }) => Math.max(0, Math.round(document.querySelector(sel).getBoundingClientRect().top + scrollY) - gap)), shots)
    : spread(await sectionTops(desk), 3);
  for (const [i, y] of tops.entries()) {
    await desk.evaluate((y) => scrollTo(0, y), y);
    if (shots?.[i].click) await desk.locator(shots[i].click).first().click();
    await desk.waitForTimeout(shots?.[i].wait ?? 1600);
    await desk.screenshot({ path: `${dir}/shot-${i + 1}.jpg`, ...JPEG });
  }
  await desk.close();

  const tall = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await open(tall, s.url);
  if (s.tallCss) await tall.addStyleTag({ content: s.tallCss });
  const th = await tall.evaluate(() => document.documentElement.scrollHeight);
  await tall.screenshot({ path: `${dir}/full.jpg`, fullPage: true, clip: { x: 0, y: 0, width: 1920, height: Math.min(th, MAX_TALL) }, ...JPEG });
  await tall.close();

  const mob = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await open(mob, s.url);
  await mob.screenshot({ path: `${dir}/mobile.jpg`, ...JPEG });
  await mob.close();

  const mobTall = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await open(mobTall, s.url);
  const mh = await mobTall.evaluate(() => document.documentElement.scrollHeight);
  await mobTall.screenshot({ path: `${dir}/mobile-full.jpg`, fullPage: true, clip: { x: 0, y: 0, width: 390, height: Math.min(mh, MAX_TALL / 2) }, ...JPEG });
  await mobTall.close();

  console.log('done', s.slug, `${tops.length} sections`);
}
await browser.close();
