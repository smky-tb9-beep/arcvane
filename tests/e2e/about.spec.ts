import { test, expect } from '@playwright/test';

const about = '[data-section="about"]';

test('about section has the ABOUT*US title and four numbered faces 04→01', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator(about).getByRole('heading', { level: 2, name: 'About us' })).toBeAttached();
  const nums = await page.locator(`${about} [data-face] .face__num`).allTextContents();
  expect(nums.map((n) => n.trim())).toEqual(['04', '03', '02', '01']);
});

test('scrolling through about rotates the 3D block (desktop)', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop 3D');
  await page.goto('/');
  const prism = page.locator(`${about} .prism`);
  await page.locator(about).scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const before = await prism.evaluate((e) => getComputedStyle(e).transform);
  await page.mouse.wheel(0, 1400);
  await page.waitForTimeout(1500);
  const after = await prism.evaluate((e) => getComputedStyle(e).transform);
  expect(after).not.toBe(before);
});

test('with reduced motion the about faces are a readable stacked list', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('http://localhost:4321/');
  await expect(page.locator(`${about}.is-3d`)).toHaveCount(0);
  for (const face of await page.locator(`${about} [data-face]`).all()) await expect(face).toBeVisible();
  await ctx.close();
});

test('on phones the about faces are stacked, not rotated', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  await page.goto('/');
  await expect(page.locator(`${about}.is-3d`)).toHaveCount(0);
  await expect(page.locator(`${about} [data-face]`).first()).toBeVisible();
});
