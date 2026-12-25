import { test, expect } from '@playwright/test';

test('home sections appear in the DesignCube-inspired order', async ({ page }) => {
  await page.goto('/');
  const order = await page.$$eval('main [data-section]', (els) => els.map((e) => (e as HTMLElement).dataset.section));
  expect(order).toEqual(['hero', 'about-reveal', 'about', 'film', 'metrics', 'services', 'selected-work', 'in-detail', 'cta']);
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

test('services list shows all fourteen services numbered in the accent colour', async ({ page }) => {
  // Every screen gets the dial when motion is allowed; the plain numbered list is the reduced-motion layout.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const items = page.locator('[data-section="services"] [data-service]');
  await expect(items).toHaveCount(14);
  await expect(items.first()).toContainText('Web Development');
  const color = await items.first().locator('.num').evaluate((e) => getComputedStyle(e).color);
  expect(color).toBe('rgb(61, 116, 0)'); // --c-accent-ink in the light theme
});

test('phones get the services dial when motion is allowed', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('.svc-sec')).toHaveClass(/is-dial/);
  await expect(page.locator('.svc-dial__label')).toHaveCount(14);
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
  await expect(ticker.getByRole('list', { name: 'Our services' }).getByRole('listitem')).toHaveCount(14);
  await expect(ticker).toContainText('Video Editing');
  // The second copy only exists for the loop and is hidden from assistive tech.
  await expect(ticker.locator('ul[aria-hidden="true"]')).toHaveCount(1);
});

test('services dial pins on wide screens and steps through every service', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const sec = page.locator('[data-section="services"]');
  await expect(sec).toHaveClass(/is-dial/);
  const active = sec.locator('.svc__item.is-active');
  await expect(active).toHaveCount(1);
  await expect(active).toHaveAttribute('data-service', 'web');
  const top = await page.evaluate(() => document.querySelector('.svc-stage')!.getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => window.scrollTo(0, y + innerHeight * 0.5 * 13.5), top);
  await expect(active).toHaveAttribute('data-service', 'consulting', { timeout: 5000 });
  await expect(sec.locator('.svc-dial__tick.is-on')).toHaveCount(14);
});

test('services dial stops on each service: one wheel gesture moves exactly one service', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the dial is a desktop layout');
  await page.goto('/');
  const sec = page.locator('[data-section="services"]');
  await expect(sec).toHaveClass(/is-dial/);
  await page.mouse.move(700, 450);
  const top = await page.evaluate(() => document.querySelector('.svc-stage')!.getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => window.scrollTo(0, y - 300), top);
  await page.waitForTimeout(600);
  const active = sec.locator('.svc__item.is-active');
  // Scroll in: the section catches the scroll on the first service.
  for (let k = 0; k < 4; k++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(60); }
  await page.waitForTimeout(1200);
  await expect(active).toHaveAttribute('data-service', 'web');
  // A fast burst of wheel events (one swipe) moves one service, not several.
  for (let k = 0; k < 8; k++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(30); }
  await expect(active).toHaveAttribute('data-service', 'platforms', { timeout: 3000 });
  await page.waitForTimeout(1200);
  await expect(active).toHaveAttribute('data-service', 'platforms');
  await page.keyboard.press('ArrowDown');
  await expect(active).toHaveAttribute('data-service', 'ai', { timeout: 3000 });
});

test('services dial: clicking a service on the wheel jumps to it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'clicking is a desktop interaction');
  await page.goto('/');
  const sec = page.locator('[data-section="services"]');
  await expect(sec).toHaveClass(/is-dial/);
  const top = await page.evaluate(() => document.querySelector('.svc-stage')!.getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => window.scrollTo(0, y + 2), top);
  await page.waitForTimeout(800);
  await sec.locator('.svc-dial__hit[data-step="6"]').click({ force: true });
  await expect(sec.locator('.svc__item.is-active')).toHaveAttribute('data-service', 'uiux', { timeout: 3000 });
});

test('IN*DETAIL cloth line: scrolling pulls the line, a focused print shows its project, Enter opens it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the line is a desktop layout');
  await page.goto('/');
  const sec = page.locator('[data-section="in-detail"]');
  await expect(sec).toHaveClass(/is-line/);
  await expect(sec.locator('canvas.indetail__gl')).toBeVisible();
  const top = await sec.evaluate((e) => e.getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => window.scrollTo(0, y + 2), top);
  const count = sec.locator('[data-now]');
  await expect(count).toHaveText('01');
  await page.evaluate((y) => window.scrollTo(0, y + innerHeight * 1.5), top);
  await expect(count).not.toHaveText('01', { timeout: 5000 });

  const link = sec.locator('.indetail__line .shot').nth(2);
  await link.focus();
  await expect(sec.locator('.indetail__info')).toHaveClass(/is-showing/);
  await expect(sec.locator('.indetail__title')).toHaveText((await link.getAttribute('data-title'))!);
  const href = (await link.getAttribute('href'))!;
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(href.replace(/\//g, '\\/') + '\\/?$'));
});
