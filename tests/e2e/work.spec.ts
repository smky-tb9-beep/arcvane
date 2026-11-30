import { test, expect } from '@playwright/test';

const visibleCards = (page: import('@playwright/test').Page) => page.locator('[data-work-card]:visible');

test('work index lists every project with concept projects badged', async ({ page }) => {
  await page.goto('/work');
  await expect(page.locator('[data-work-card]')).toHaveCount(7);
  await expect(page.locator('[data-work-card="lumen-assist"]')).toContainText('Concept');
  await expect(page.locator('[data-work-card="smk-residence"]')).not.toContainText('Concept');
});

test('?service=seo shows only SEO projects', async ({ page }) => {
  await page.goto('/work?service=seo');
  await expect(visibleCards(page)).toHaveCount(2);
  await expect(page.locator('[data-work-card="northline-seo"]')).toBeVisible();
  await expect(page.locator('[data-work-card="nasir-polyclinic"]')).toBeVisible();
});

test('clicking a filter chip updates the URL and the visible projects', async ({ page }) => {
  await page.goto('/work');
  await page.getByRole('link', { name: 'AI & Automation' }).click();
  await expect(page).toHaveURL(/service=ai/);
  await expect(visibleCards(page)).toHaveCount(1);
  await page.getByRole('link', { name: 'All' }).click();
  await expect(visibleCards(page)).toHaveCount(7);
});

test('case study shows details, metrics, a live link and a working Next project link', async ({ page, request }) => {
  await page.goto('/work/smk-residence');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('SMK Residence');
  await expect(page.getByText('Challenge', { exact: true })).toBeVisible();
  await expect(page.locator('[data-metric]')).toHaveCount(3);
  await expect(page.getByRole('link', { name: /visit live site/i })).toHaveAttribute('href', /^https:\/\//);
  const next = page.locator('[data-next-project]');
  const href = await next.getAttribute('href');
  expect(href).toMatch(/\/work\/[a-z0-9-]+\/?$/);
  expect((await request.get(href!)).status()).toBe(200);
});

test('case study carries CreativeWork structured data', async ({ page }) => {
  await page.goto('/work/smk-residence');
  const types = await page.locator('script[type="application/ld+json"]').evaluateAll((s) => s.map((e) => JSON.parse(e.textContent!)['@type']));
  expect(types).toContain('CreativeWork');
});

test('concept case studies say they are concepts', async ({ page }) => {
  await page.goto('/work/pulse-social');
  await expect(page.getByText(/studio concept/i).first()).toBeVisible();
});
