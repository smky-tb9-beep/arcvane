import { test, expect } from '@playwright/test';

test('nav link navigates client-side without a full reload', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop nav');
  await page.goto('/');
  await page.evaluate(() => { (window as any).__marker = 42; });
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Work' }).click();
  await expect(page).toHaveURL(/\/work\/?$/);
  expect(await page.evaluate(() => (window as any).__marker)).toBe(42);
});

test('active nav item is marked as current page', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop nav');
  await page.goto('/work');
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Work' })).toHaveAttribute('aria-current', 'page');
});

test('menu opens with keyboard, Escape closes it and focus returns to the toggle', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: /menu/i });
  await toggle.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Menu' });
  await expect(dialog).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(toggle).toBeFocused();
});

test('custom cursor is hidden on touch devices', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch only');
  await page.goto('/');
  await expect(page.locator('.cursor')).toBeHidden();
});

test('custom cursor follows the pointer on desktop', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop only');
  await page.goto('/');
  await page.mouse.move(400, 300);
  await expect(page.locator('.cursor')).toBeVisible();
});

test('reduced motion turns smooth scrolling off', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto('http://localhost:4321/');
  await page.waitForLoadState('networkidle');
  expect(await page.evaluate(() => document.documentElement.classList.contains('lenis'))).toBe(false);
  await ctx.close();
});

test('smooth scrolling is on for desktop with motion allowed', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop only');
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(await page.evaluate(() => document.documentElement.classList.contains('lenis'))).toBe(true);
});
