import { test, expect } from '@playwright/test';

// The whole recovery story: a learner forgets the password, an admin issues a code, the learner
// signs in with the new password. Uses its own account so the demo accounts stay untouched.
test('a learner recovers a forgotten password with a code from an admin', async ({
  page,
  browser,
}) => {
  const email = `forgot-${Date.now()}@example.com`;
  const registered = await page.request.post('/api/auth/register', {
    data: { name: 'Quên Mật Khẩu', email, password: 'Forgotten@1', confirm: 'Forgotten@1' },
  });
  expect(registered.ok()).toBeTruthy();

  await page.goto('/login');
  await page.getByRole('link', { name: 'Quên mật khẩu?', exact: true }).click();
  // Both pages have an email field with the same label: wait until the login page is gone.
  await expect(page.getByRole('heading', { name: 'Quên mật khẩu', exact: true })).toBeVisible();
  await page.getByLabel('Địa chỉ email', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Gửi yêu cầu', exact: true }).click();
  await expect(page.getByLabel('Mã đặt lại', { exact: true })).toBeVisible();

  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await admin.goto('/login');
  await admin.getByRole('button', { name: 'Quản trị viên', exact: true }).click();
  await expect(admin).not.toHaveURL(/login/);
  await admin.goto('/notifications');
  await admin.getByRole('button', { name: new RegExp(email) }).click();
  await admin.getByRole('button', { name: 'Quản lý', exact: true }).click();
  await admin.getByRole('button', { name: 'Tạo mã đặt lại mật khẩu', exact: true }).click();
  const code = await admin.getByTestId('reset-code').textContent();
  await adminContext.close();

  await page.getByLabel('Mã đặt lại', { exact: true }).fill('AAAA-AAAA');
  await page.getByLabel('Mật khẩu mới', { exact: true }).fill('Remembered@2');
  await page.getByLabel('Nhập lại mật khẩu mới', { exact: true }).fill('Remembered@2');
  await page.getByRole('button', { name: 'Đặt mật khẩu mới', exact: true }).click();
  await expect(page.getByText(/Mã không đúng hoặc đã hết hạn/).first()).toBeVisible();

  await page.getByLabel('Mã đặt lại', { exact: true }).fill(code);
  await page.getByRole('button', { name: 'Đặt mật khẩu mới', exact: true }).click();
  await expect(page).toHaveURL(/login/);
  await expect(page.getByRole('button', { name: 'Đăng nhập', exact: true })).toBeVisible();

  await page.getByLabel('Địa chỉ email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Remembered@2');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).not.toHaveURL(/login/);
});
