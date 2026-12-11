import { test, expect } from '@playwright/test';

const mosaic = '[data-section="selected-work"]';

test('selected work shows projects on different devices linking to case studies', async ({ page }) => {
  await page.goto('/');
  const tiles = page.locator(`${mosaic} a.tile`);
  expect(await tiles.count()).toBeGreaterThanOrEqual(4);
  for (const h of await tiles.evaluateAll((as) => as.map((a) => a.getAttribute('href')))) {
    expect(h).toMatch(/\/work\/[a-z0-9-]+\/?$/);
  }
  for (const d of ['monitor', 'laptop', 'tablet', 'phone']) await expect(page.locator(`${mosaic} .tile--${d}`).first()).toBeAttached();
  await expect(page.locator(mosaic).getByRole('link', { name: /all projects/i })).toHaveAttribute('href', /\/work\/?$/);
});

test('devices turn in 3D as you scroll (desktop)', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop motion');
  await page.goto('/');
  const body = page.locator(`${mosaic} .d3__body`).first();
  await page.locator(`${mosaic} [data-devices]`).scrollIntoViewIfNeeded();
  const t1 = await body.evaluate((e) => getComputedStyle(e).transform);
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(1500);
  expect(await body.evaluate((e) => getComputedStyle(e).transform)).not.toBe(t1);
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
