import { test, expect } from '@playwright/test';

const mosaic = '[data-section="selected-work"]';

test('selected work mosaic shows device tiles linking to case studies', async ({ page }) => {
  await page.goto('/');
  const tiles = page.locator(`${mosaic} a.tile`);
  expect(await tiles.count()).toBeGreaterThanOrEqual(9);
  for (const h of await tiles.evaluateAll((as) => as.map((a) => a.getAttribute('href')))) {
    expect(h).toMatch(/\/work\/[a-z0-9-]+\/?$/);
  }
  await expect(page.locator(mosaic).getByRole('link', { name: /all projects/i })).toHaveAttribute('href', /\/work\/?$/);
});

test('mosaic rows drift sideways as you scroll (desktop)', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop motion');
  await page.goto('/');
  const row = page.locator(`${mosaic} .mosaic__row`).first();
  await row.scrollIntoViewIfNeeded();
  const x1 = await row.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m41);
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(1200);
  const x2 = await row.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m41);
  expect(Math.abs(x2 - x1)).toBeGreaterThan(20);
});

// Review Focus 5: touch phones.
test('on a phone the mosaic causes no horizontal page scroll and tiles are tappable', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch only');
  await page.goto('/');
  await page.locator(mosaic).scrollIntoViewIfNeeded();
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
  expect(sw).toBeLessThanOrEqual(iw);
  const tile = page.locator(`${mosaic} a.tile`).first();
  await expect(tile).toBeVisible();
  const box = await tile.boundingBox();
  expect(box!.width).toBeGreaterThan(80);
});

test('reduced motion keeps the mosaic still', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('http://localhost:4321/');
  const row = page.locator(`${mosaic} .mosaic__row`).first();
  await row.scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(800);
  const x = await row.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).m41);
  expect(x).toBe(0);
  await ctx.close();
});
