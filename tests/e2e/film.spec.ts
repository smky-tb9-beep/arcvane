import { test, expect } from '@playwright/test';

test('first visit: coming soon, then the site, with no film in between', async ({ page }) => {
  // The teaser is skipped for automated browsers; pretend to be a person.
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
  let asked = false;
  page.on('request', (r) => { if (r.url().includes('.mp4')) asked = true; });
  await page.goto('/');
  await expect(page.locator('.teaser')).toBeVisible({ timeout: 8_000 });
  await page.locator('[data-continue]').click();
  await expect(page.locator('.preloader')).toHaveCount(0, { timeout: 8_000 });
  await expect(page.locator('html')).not.toHaveClass(/av-intro-lock/);
  expect(asked).toBe(false);
});

test('the film plays with sound from its play button', async ({ page }) => {
  test.setTimeout(90_000); // software rendering plays video slowly
  await page.goto('/');
  await expect(page.locator('.preloader')).toHaveCount(0, { timeout: 8_000 });
  const video = page.locator('.film__video');
  const play = page.getByRole('button', { name: 'Play the film' });
  await play.scrollIntoViewIfNeeded();
  await play.click();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 30_000 }).toBeGreaterThan(0);
  expect(await video.evaluate((v: HTMLVideoElement) => !v.muted && v.controls)).toBe(true);
  await expect(play).toBeHidden();
});
