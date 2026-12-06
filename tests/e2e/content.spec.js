import { test, expect } from '@playwright/test';

test('both printable worksheets are served with exercises and answer keys', async ({ page }) => {
  for (const course of ['foundations', 'everyday']) {
    await page.goto('/materials/' + course + '-worksheet.html');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.locator('summary').click();
    await expect(page.locator('details')).toHaveAttribute('open', '');
    await expect(page.locator('details')).toContainText(/Answer|studies|Pronouns/);
  }
});
