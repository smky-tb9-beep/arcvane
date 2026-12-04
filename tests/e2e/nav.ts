import { expect, type Page } from '@playwright/test';

/** Opens the header pill into the menu. */
export async function openMenu(page: Page) {
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
}

/** Opens the menu and follows one of its main links. */
export async function navTo(page: Page, name: string) {
  await openMenu(page);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true }).click();
}
