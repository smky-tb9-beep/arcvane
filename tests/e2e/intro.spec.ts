import { test, expect, type Page } from '@playwright/test';

// The intro is skipped for automated browsers; pretend to be a person.
const asPerson = (page: Page) => page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));

// Browsers block sound before a click, so the enter ring comes first. Playwright's own page checks count as a
// user gesture and would lift that block at random, so copy the rule here: no sound until a real click.
const blockSound = (page: Page) => page.addInitScript(() => {
  let clicked = false;
  addEventListener('click', () => { clicked = true; }, true);
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    return clicked || this.muted ? play.call(this) : Promise.reject(new DOMException('blocked', 'NotAllowedError'));
  };
});
const enter = (page: Page) => page.getByRole('button', { name: 'Enter the site' }).click({ timeout: 15_000 });

test('first visit: ring, film with sound, then coming soon, then the site', async ({ page }) => {
  await asPerson(page);
  await blockSound(page);
  await page.goto('/');
  await enter(page);
  const video = page.locator('.intro__video');
  await expect(video).toBeVisible({ timeout: 8_000 });
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.5);
  expect(await video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(false);
  await page.getByRole('button', { name: 'Mute' }).click();
  expect(await video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(true);
  await expect(page.locator('.teaser')).toBeHidden();

  await video.evaluate((v: HTMLVideoElement) => { v.currentTime = v.duration - 0.3; });
  await expect(page.locator('.teaser')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.intro')).toHaveCount(0);
  await expect(page.locator('html')).toHaveClass(/av-intro-lock/);

  await page.locator('[data-continue]').click();
  await expect(page.locator('.preloader')).toHaveCount(0, { timeout: 8_000 });
  await expect(page.locator('html')).not.toHaveClass(/av-intro-lock/);
  await page.reload();
  await expect(page.locator('.preloader')).toHaveCount(0);
});

test('Skip goes straight to coming soon', async ({ page }) => {
  await asPerson(page);
  await blockSound(page);
  await page.goto('/');
  await enter(page);
  await page.getByRole('button', { name: 'Skip' }).click({ timeout: 8_000 });
  await expect(page.locator('.teaser')).toBeVisible();
  await expect(page.locator('.intro')).toHaveCount(0);
});

test('a film that cannot load never blocks the site', async ({ page }) => {
  await asPerson(page);
  await blockSound(page);
  await page.route(/\.mp4/, (r) => r.abort());
  await page.goto('/');
  await enter(page);
  await expect(page.locator('.teaser')).toBeVisible({ timeout: 12_000 });
});

test('reduced motion: no film', async ({ page }) => {
  await asPerson(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let asked = false;
  page.on('request', (r) => { if (r.url().includes('.mp4')) asked = true; });
  await page.goto('/');
  await expect(page.locator('.teaser')).toBeVisible({ timeout: 8_000 });
  expect(asked).toBe(false);
});

test('a browser that allows sound plays the film straight away', async ({ page }) => {
  await asPerson(page);
  await page.addInitScript(() => { HTMLMediaElement.prototype.play = () => Promise.resolve(); });
  await page.goto('/');
  await expect(page.locator('.intro.is-open')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.preloader')).not.toHaveClass(/is-gate/);
});
