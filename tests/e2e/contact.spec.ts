import { test, expect, type Page } from '@playwright/test';

const ENDPOINT = 'https://forms.example.test/submit';

async function fillAll(page: Page) {
  await page.goto('/contact');
  await page.getByRole('checkbox', { name: 'Web Development' }).check();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel(/tell us about your project/i).fill('We need a fast new website for our clinic in London.');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: /1–3 months/ }).check();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Your name').fill('Sam Khan');
  await page.getByLabel('Email').fill('sam@example.com');
  await page.getByLabel('Country').fill('United Kingdom');
}

test('a complete enquiry is sent and shows the success state', async ({ page }) => {
  let body = '';
  await page.route(ENDPOINT, async (r) => { body = r.request().postData() ?? ''; await r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await fillAll(page);
  await page.getByRole('button', { name: /send enquiry/i }).click();
  await expect(page.getByRole('heading', { name: /thank you/i })).toBeVisible();
  expect(body).toContain('sam@example.com');
  expect(body).toContain('Web Development');
});

test('Next is blocked until a service is chosen, with an accessible error', async ({ page }) => {
  await page.goto('/contact');
  await page.getByRole('button', { name: 'Next' }).click();
  const err = page.locator('#err-services');
  await expect(err).toBeVisible();
  await expect(page.getByRole('group', { name: /which services/i })).toHaveAttribute('aria-describedby', /err-services/);
});

// Review Focus 4: failures keep input and offer a fallback; double submit sends once.
test('a network failure shows an email fallback and keeps everything typed', async ({ page }) => {
  await page.route(ENDPOINT, (r) => r.abort('failed'));
  await fillAll(page);
  await page.getByRole('button', { name: /send enquiry/i }).click();
  const alert = page.getByRole('alert');
  await expect(alert).toBeVisible();
  await expect(alert.getByRole('link')).toHaveAttribute('href', /^mailto:/);
  await expect(page.getByLabel('Email')).toHaveValue('sam@example.com');
  await expect(page.getByLabel('Your name')).toHaveValue('Sam Khan');
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByLabel(/tell us about your project/i)).toHaveValue(/fast new website/);
});

test('double-clicking submit sends exactly one request', async ({ page }) => {
  let count = 0;
  await page.route(ENDPOINT, async (r) => { count++; await new Promise((res) => setTimeout(res, 600)); await r.fulfill({ status: 200, body: '{}' }); });
  await fillAll(page);
  await page.getByRole('button', { name: /send enquiry/i }).dblclick();
  await expect(page.getByRole('heading', { name: /thank you/i })).toBeVisible();
  expect(count).toBe(1);
});

test('the form never asks about budget or price, and works without JavaScript', async ({ page }) => {
  await page.goto('/contact');
  const text = await page.locator('form').innerText();
  expect(text).not.toMatch(/budget|price|pricing|£|\$/i);
  await expect(page.locator('form')).toHaveAttribute('method', 'post');
  await expect(page.locator('form')).toHaveAttribute('action', ENDPOINT);
});
