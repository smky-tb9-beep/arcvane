import { test, expect } from '@playwright/test';

// Review Focus 3: the site must work under a GitHub Pages sub-path.
test('every internal link and asset resolves under /arcvane-website/', async ({ page }) => {
  const bad: string[] = [];
  page.on('response', (r) => {
    const u = new URL(r.url());
    if (u.host === 'localhost:4322' && r.status() >= 400) bad.push(`${r.status()} ${u.pathname}`);
  });

  await page.goto('./');
  await page.waitForLoadState('networkidle');

  const hrefs = await page.$$eval('a[href], link[href]', (els) =>
    els.map((e) => e.getAttribute('href') ?? ''));
  const internal = hrefs.filter((h) => h.startsWith('/'));
  for (const h of internal) expect(h, `href ${h}`).toMatch(/^\/arcvane-website\//);

  expect(bad).toEqual([]);
});

// Final review — Important #1: share images must carry the base path exactly once.
test('case-study og:image and JSON-LD image include the base path once', async ({ page }) => {
  await page.goto('./work/smk-residence');
  const og = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(og).toMatch(/\/arcvane-website\/_astro\//);
  expect(og).not.toMatch(/arcvane-website\/arcvane-website/);
  const ld = await page.locator('script[type="application/ld+json"]').evaluateAll((s) => s.map((e) => e.textContent).join(' '));
  expect(ld).not.toMatch(/arcvane-website\/arcvane-website/);
});
