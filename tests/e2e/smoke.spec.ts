import { test, expect } from '@playwright/test';

test('home renders with brand, tagline and light background, no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));

  const res = await page.goto('/');
  expect(res?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: 'Arcstead Studio' })).toBeVisible();
  await expect(page.locator('main').getByText('A digital product studio. We design and build', { exact: false }).first()).toBeVisible();
  const bg = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  expect(bg).toBe('rgb(244, 242, 236)');
  expect(errors).toEqual([]);
});
