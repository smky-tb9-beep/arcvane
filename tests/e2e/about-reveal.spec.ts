import { test, expect } from '@playwright/test';

const about = '[data-section="about-reveal"]';

test('about section has its heading, headline and six case-study links', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator(about).getByRole('heading', { level: 2, name: "The studio" })).toBeAttached();
  await expect(page.locator(`${about} .about__hl`)).toHaveCount(2);
  const links = await page.locator(`${about} .about__card a`).evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(links).toHaveLength(6);
  for (const href of links) expect(href).toMatch(/\/work\/[\w-]+$/);
});

test('desktop: the section becomes a pinned 3D ribbon stage and the cards land as a grid', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop 3D stage');
  await page.goto('/');
  const root = page.locator(about);
  await expect(root).toHaveClass(/is-3d/);
  await expect(page.locator(`${about} .about__canvas`)).toHaveAttribute('data-backend', /webgpu|webgl2/);
  await root.evaluate((e) => {
    const el = e as HTMLElement;
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + (el.offsetHeight - innerHeight) * 0.97);
  });
  await expect(root).toHaveClass(/is-grid/, { timeout: 10_000 });
  const box = await page.locator(`${about} .about__card`).first().boundingBox();
  expect(box && box.width).toBeGreaterThan(100);
});

test('with reduced motion the about section is a static headline and card grid', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto('http://localhost:4321/');
  await expect(page.locator(`${about}.is-3d`)).toHaveCount(0);
  for (const card of await page.locator(`${about} .about__card`).all()) await expect(card).toBeVisible();
  await ctx.close();
});

test('on phones the about cards are a plain grid', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  await page.goto('/');
  await expect(page.locator(`${about}.is-3d`)).toHaveCount(0);
  await expect(page.locator(`${about} .about__card`).first()).toBeVisible();
});
