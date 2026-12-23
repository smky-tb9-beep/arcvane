import { test, expect } from '@playwright/test';

test('hero: a still of the cube stands in when the 3D cube cannot load', async ({ page }) => {
  await page.route(/onyxRiddle/, (r) => r.abort());
  await page.goto('/');
  await expect(page.locator('.hcube')).toHaveClass(/no-gl/, { timeout: 20_000 });
  const still = page.locator('.hcube__poster');
  await expect(still).toBeVisible();
  expect(await still.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
});

test('hero: no broken-image box when the still cannot load either', async ({ page }) => {
  await page.route(/onyxRiddle|cube-poster/, (r) => r.abort());
  await page.goto('/');
  await expect(page.locator('.hcube__poster')).toBeHidden({ timeout: 20_000 });
});
