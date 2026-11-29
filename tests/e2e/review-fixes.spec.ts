import { test, expect } from '@playwright/test';

// Final review — Important #2: WebGL contexts must be released when a 3D page is left.
test('leaving Home releases the hero WebGL context', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop nav');
  await page.goto('/');
  await page.mouse.move(300, 300);
  const canvas = page.locator('.hero canvas[data-backend]');
  await expect(canvas).toHaveCount(1, { timeout: 15_000 });
  const backend = await canvas.getAttribute('data-backend');
  test.skip(backend !== 'webgl2', 'WebGPU path releases via device.destroy()');
  await page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('.hero canvas')!;
    (window as any).__gl = c.getContext('webgl2');
  });
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Work' }).click();
  await expect(page).toHaveURL(/\/work\/?$/);
  await expect.poll(() => page.evaluate(() => (window as any).__gl?.isContextLost()), { timeout: 5_000 }).toBe(true);
});

// Final review — Important #3: no-JS visitors must see the site, not the preloader.
test('with JavaScript disabled the home page content is visible', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('http://localhost:4321/');
  await expect(page.locator('.preloader')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: 'ARCVANE' })).toBeVisible();
  await ctx.close();
});

// Final review — Minor #1 (re-graded): arriving at Home by client-side navigation must not replay the preloader.
test('clicking Home from another first page shows no preloader', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop nav');
  await page.goto('/work');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Home' }).click();
  await expect(page).toHaveURL(/\/$/);
  // Checked once, immediately: a retrying assertion would wait for the preloader to finish on its own.
  expect(await page.locator('.preloader').count()).toBe(0);
});

// Final review — Minor #2 (re-graded): validation errors must reach screen-reader users.
test('a failed step moves focus to the first invalid control', async ({ page }) => {
  await page.goto('/contact');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('checkbox', { name: 'AI & Automation' })).toBeFocused();
  await expect(page.locator('#err-services')).toHaveAttribute('role', 'alert');
});
