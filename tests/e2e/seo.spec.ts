import { test, expect } from '@playwright/test';

test('home has one h1, one canonical, a working og:image, sitemap and robots', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  await expect(page).toHaveTitle('Arcstead Studio — We build it. We run it. We grow it with you.');

  const og = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(og).toMatch(/^https?:\/\/.+\/og\/default\.png$/);
  // og:image is absolute on the production site; check the same path is served locally.
  const local = await request.get(new URL(og!).pathname);
  expect(local.status()).toBe(200);

  const ld = await page.locator('script[type="application/ld+json"]').first().textContent();
  expect(JSON.parse(ld!).name).toBe('Arcstead Studio');

  expect((await request.get('/sitemap-index.xml')).status()).toBe(200);
  const robots = await request.get('/robots.txt');
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain('sitemap-index.xml');
});
