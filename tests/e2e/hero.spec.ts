import { test, expect, chromium } from '@playwright/test';
import { navTo } from './nav';

const consoleErrors = (page: import('@playwright/test').Page) => {
  const errs: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(e.message));
  return errs;
};

test('hero: the wordmark is rebuilt in 3D pixels on a GPU-capable browser', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop GPU path');
  const errs = consoleErrors(page);
  await page.goto('/');
  const canvas = page.locator('.hero canvas[data-backend]');
  await expect(canvas).toHaveCount(1, { timeout: 15_000 });
  expect(await canvas.getAttribute('data-backend')).toMatch(/^(webgpu|webgl2)$/);
  await expect(canvas).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('.hero')).toHaveClass(/has-3d/);
  // The HTML wordmark stays as the accessible heading.
  await expect(page.getByRole('heading', { level: 1, name: 'Arcstead Studio' })).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Selected work' }).first()).toBeVisible();
  expect(errs).toEqual([]);
});

test('hero: scrolling splits the wordmark and ends on the About tone', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.hero')).toHaveClass(/is-split/);
  const vh = await page.evaluate(() => innerHeight);
  await page.evaluate((y) => window.scrollTo(0, y), vh * 0.55);
  await page.waitForTimeout(600);
  const x = await page.locator('.hero__part').first().evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
  expect(x).toBeLessThan(-100);
  const clip = await page.locator('.hero__open').evaluate((el) => getComputedStyle(el).clipPath);
  expect(clip).not.toContain('50%');
});

test('reduced motion: plain wordmark, one screen tall, no 3D', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto('http://localhost:4321/');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading', { level: 1, name: 'Arcstead Studio' })).toBeVisible();
  await expect(page.locator('.hero')).not.toHaveClass(/is-split|has-3d/);
  await expect(page.locator('.hero canvas')).toHaveCount(0);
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
  await expect(page.getByRole('heading', { level: 1, name: 'Arcstead Studio' })).toBeVisible();
  await expect(page.locator('.hero canvas')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open menu' })).toBeVisible();
  expect(errs).toEqual([]);
  await browser.close();
});

// Review Focus 2: repeated client-side navigation must not leak GL contexts.
test('navigating Home and Work 10 times does not exhaust WebGL contexts', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop nav');
  test.setTimeout(120_000);
  const warnings: string[] = [];
  page.on('console', (m) => warnings.push(m.text()));
  await page.goto('/');
  await expect(page.locator('.hero canvas[data-backend]')).toHaveCount(1, { timeout: 15_000 });
  for (let i = 0; i < 10; i++) {
    await navTo(page, 'Work');
    await expect(page).toHaveURL(/\/work\/?$/);
    await navTo(page, 'Home');
    await expect(page.locator('.hero canvas[data-backend]')).toHaveCount(1, { timeout: 15_000 });
  }
  expect(warnings.filter((w) => /too many active webgl contexts/i.test(w))).toEqual([]);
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
  await navTo(page, 'Work');
  await expect(page).toHaveURL(/\/work\/?$/);
  await navTo(page, 'Home');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('.preloader')).toHaveCount(0);
});

test('first visit: the enter ring waits for a click, then the glass shatters into the hero', async ({ page, isMobile }) => {
  // The gate is skipped for automated browsers; pretend to be a person for this test.
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
  await page.goto('/');
  const enter = page.getByRole('button', { name: 'Enter the site' });
  await expect(enter).toBeVisible({ timeout: 6_000 });
  await expect(page.locator('html')).toHaveClass(/av-intro-lock/);
  await page.waitForTimeout(800);
  await expect(page.locator('.preloader')).toBeVisible(); // still waiting: no auto-dismiss
  if (isMobile) await page.tap('.preloader', { position: { x: 100, y: 200 } });
  else await page.mouse.click(400, 300);
  await expect(page.locator('.preloader__glass')).toHaveCount(1);
  await expect(page.locator('.preloader')).toHaveCount(0, { timeout: 5_000 });
  await expect(page.locator('html')).not.toHaveClass(/av-intro-lock/);
  await expect(page.locator('.hero__word')).toBeVisible();
});

test('the enter ring works from the keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard');
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Enter the site' })).toBeFocused({ timeout: 6_000 });
  await page.keyboard.press('Enter');
  await expect(page.locator('.preloader')).toHaveCount(0, { timeout: 5_000 });
});

test('reduced motion: no gate, the overlay lifts by itself', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
  await page.goto('http://localhost:4321/');
  await expect(page.locator('.preloader')).toHaveCount(0, { timeout: 4_000 });
  await ctx.close();
});
