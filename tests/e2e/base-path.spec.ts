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
