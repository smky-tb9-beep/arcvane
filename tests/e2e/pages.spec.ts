import { test, expect } from '@playwright/test';

const SERVICES = [
  ['ai', 'AI & Automation'],
  ['web', 'Web Development'],
  ['seo', 'SEO'],
  ['social', 'Social Media Marketing'],
  ['platforms', 'Learning Platforms & SaaS'],
  ['care', 'Hosting, Care & Support'],
] as const;

for (const [slug, name] of SERVICES) {
  test(`service page /services/${slug} shows ${name}`, async ({ page }) => {
    const res = await page.goto(`/services/${slug}`);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    await expect(page.locator('[data-deliverable]').first()).toBeVisible();
  });
}

test('service FAQ carries FAQPage structured data', async ({ page }) => {
  await page.goto('/services/seo');
  const types = await page.locator('script[type="application/ld+json"]').evaluateAll((s) => s.map((e) => JSON.parse(e.textContent!)['@type']));
  expect(types).toContain('FAQPage');
  await expect(page.locator('details').first()).toBeVisible();
});

test('web service page lists related projects', async ({ page }) => {
  await page.goto('/services/web');
  const hrefs = await page.locator('[data-related] a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(hrefs.some((h) => /smk-residence/.test(h!))).toBe(true);
});

test('service page renders its 3D accent on a GPU browser', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop GPU path');
  await page.goto('/services/ai');
  await expect(page.locator('.svc-hero canvas[data-backend]')).toHaveCount(1, { timeout: 15_000 });
});

test('studio, privacy and cookies pages load', async ({ page }) => {
  for (const [path, h1] of [['/studio', /studio/i], ['/privacy', /privacy/i], ['/cookies', /cookies/i]] as const) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
  }
});

test('unknown URLs show the branded 404 page with a way home', async ({ page }) => {
  const res = await page.goto('/this-page-does-not-exist');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/404|lost/i);
  await expect(page.locator('main').getByRole('link', { name: /home/i })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('no page in the sitemap ever shows a price', async ({ page, request }) => {
  test.setTimeout(120_000);
  const index = await (await request.get('/sitemap-0.xml')).text();
  const paths = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(paths.length).toBeGreaterThan(8);
  for (const p of paths) {
    await page.goto(p);
    const text = await page.locator('body').innerText();
    expect(text, p).not.toMatch(/£|\$\s?\d|\bRs\.?\s?\d|PKR|\bprice|\bpricing/i);
  }
});
