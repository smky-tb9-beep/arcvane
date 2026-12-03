import { test, expect } from '@playwright/test';

test('home sections appear in the DesignCube-inspired order', async ({ page }) => {
  await page.goto('/');
  const order = await page.$$eval('main [data-section]', (els) => els.map((e) => (e as HTMLElement).dataset.section));
  expect(order).toEqual(['hero', 'about', 'metrics', 'services', 'selected-work', 'in-detail', 'cta']);
});

test('the home page never shows a price', async ({ page }) => {
  await page.goto('/');
  const text = await page.locator('body').innerText();
  expect(text).not.toMatch(/£|\$\s?\d|\bRs\.?\s?\d|PKR|\bprice|\bpricing/i);
});

test('every Start a project link points to the contact page', async ({ page }) => {
  await page.goto('/');
  const hrefs = await page.getByRole('link', { name: /start a project/i }).evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(hrefs.length).toBeGreaterThan(0);
  for (const h of hrefs) expect(h).toMatch(/\/contact\/?$/);
});

test('services list shows all twelve services numbered in the accent colour', async ({ page }) => {
  await page.goto('/');
  const items = page.locator('[data-section="services"] [data-service]');
  await expect(items).toHaveCount(12);
  await expect(items.first()).toContainText('AI & Automation');
  const color = await items.first().locator('.num').evaluate((e) => getComputedStyle(e).color);
  expect(color).toBe('rgb(61, 116, 0)'); // --c-accent-ink in the light theme
});

test('client voices stays hidden until real testimonials exist', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-section="client-voices"]')).toHaveCount(0);
});

test('IN*DETAIL screenshots each link to their case study', async ({ page }) => {
  await page.goto('/');
  const links = page.locator('[data-section="in-detail"] a');
  expect(await links.count()).toBeGreaterThanOrEqual(4);
  for (const h of await links.evaluateAll((as) => as.map((a) => a.getAttribute('href')))) {
    expect(h).toMatch(/\/work\/[a-z0-9-]+\/?$/);
  }
});

test('service ticker under the nav lists every service and loops seamlessly', async ({ page }) => {
  await page.goto('/');
  const ticker = page.locator('.hero [data-ticker]');
  await expect(ticker.getByRole('list', { name: 'Our services' }).getByRole('listitem')).toHaveCount(12);
  await expect(ticker).toContainText('Video Editing');
  // The second copy only exists for the loop and is hidden from assistive tech.
  await expect(ticker.locator('ul[aria-hidden="true"]')).toHaveCount(1);
});
