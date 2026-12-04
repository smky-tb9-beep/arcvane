import { test, expect, chromium } from '@playwright/test';

const consoleErrors = (page: import('@playwright/test').Page) => {
  const errs: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(e.message));
  return errs;
};

test('hero renders a 3D canvas on a GPU-capable browser', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop GPU path');
  const errs = consoleErrors(page);
  await page.goto('/');
  const canvas = page.locator('.hero canvas[data-backend]');
  await expect(canvas).toHaveCount(1, { timeout: 15_000 });
  expect(await canvas.getAttribute('data-backend')).toMatch(/^(webgpu|webgl2)$/);
  await expect(canvas).toHaveAttribute('aria-hidden', 'true');
  expect(errs).toEqual([]);
});

test('reduced motion shows the poster, no canvas and never loads three.js', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const scripts: string[] = [];
  page.on('request', (r) => { if (r.resourceType() === 'script') scripts.push(r.url()); });
  await page.goto('http://localhost:4321/');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.hero__poster')).toBeVisible();
  await expect(page.locator('.hero canvas')).toHaveCount(0);
  expect(scripts.filter((u) => /three|heroScene/i.test(u))).toEqual([]);
  await ctx.close();
});

// Review Focus 1: no GPU at all.
test('without WebGL or WebGPU the page is complete and error-free', async ({ isMobile }) => {
  test.skip(isMobile, 'launches its own desktop browser; run once');
  test.setTimeout(90_000);
  const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--disable-webgl', '--disable-webgl2', '--disable-features=WebGPU', '--disable-software-rasterizer'] });
  const page = await browser.newPage();
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://localhost:4321/');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('.hero__poster')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'ARCVANE' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Work' })).toBeVisible();
  expect(errs).toEqual([]);
  await browser.close();
});

// Review Focus 2: repeated client-side navigation must not leak GL contexts.
test('navigating Home and Work 20 times does not exhaust WebGL contexts', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop nav');
  test.setTimeout(120_000);
  const warnings: string[] = [];
  page.on('console', (m) => warnings.push(m.text()));
  await page.goto('/');
  await expect(page.locator('.hero canvas[data-backend]')).toHaveCount(1, { timeout: 15_000 });
  const nav = page.getByRole('navigation', { name: 'Main' });
  for (let i = 0; i < 10; i++) {
    await nav.getByRole('link', { name: 'Work' }).click();
    await expect(page).toHaveURL(/\/work\/?$/);
    await nav.getByRole('link', { name: 'Home' }).click();
    await expect(page.locator('.hero canvas[data-backend]')).toHaveCount(1, { timeout: 15_000 });
  }
  expect(warnings.filter((w) => /too many active webgl contexts/i.test(w))).toEqual([]);
  // The 2D background field is not WebGL; the IN*DETAIL cloth line is one more context, released on every page change.
  expect(await page.locator('canvas:not(.bg-field):not(.indetail__over)').count()).toBe(2);
});

test('preloader plays on the first visit only (per session)', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.preloader')).toBeVisible();
  await expect(page.locator('.preloader')).toBeHidden({ timeout: 6_000 });
  await page.reload();
  await expect(page.locator('.preloader')).toHaveCount(0);
});

test('returning to Home via the nav never shows a blocking preloader', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop nav');
  await page.goto('/');
  await expect(page.locator('.preloader')).toHaveCount(0, { timeout: 6_000 });
  const nav = page.getByRole('navigation', { name: 'Main' });
  await nav.getByRole('link', { name: 'Work' }).click();
  await expect(page).toHaveURL(/\/work\/?$/);
  await nav.getByRole('link', { name: 'Home' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('.preloader')).toHaveCount(0);
});
