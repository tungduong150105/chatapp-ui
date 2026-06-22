import { expect, test } from '@playwright/test';

test('home page loads', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).toBeVisible();
});

test('settings dialog opens from sidebar', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
});

test('empty home state is shown at root', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Select a conversation to start messaging.')).toBeVisible();
});
