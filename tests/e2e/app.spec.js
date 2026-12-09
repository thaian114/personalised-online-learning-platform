import { test, expect } from '@playwright/test';

// Full-stack browser tests: every action goes through the real API and SQLite database.

async function demo(page, role = 'Học viên') {
  await page.goto('/login');
  await page.getByRole('button', { name: role, exact: true }).click();
  await expect(page).not.toHaveURL(/login/);
}

async function login(page, email) {
  await page.goto('/login');
  await page.getByLabel('Địa chỉ email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Demo@123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).not.toHaveURL(/login/);
}

test('new learner: register → goal → placement → personalised path, persisted on the server', async ({
  page,
}) => {
  const email = `e2e-${Date.now()}@example.com`;
  await page.goto('/register');
  await page.getByLabel('Họ và tên', { exact: true }).fill('Lan Anh');
  await page.getByLabel('Địa chỉ email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Demo@1234');
  await page.getByLabel('Nhập lại mật khẩu', { exact: true }).fill('Demo@1234');
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect(page).toHaveURL(/onboarding\/goal/);

  await page.getByText('Chuẩn bị thi cử', { exact: true }).click();
  await page.getByRole('button', { name: /Lưu và làm kiểm tra đầu vào/ }).click();
  await page.getByRole('link', { name: 'Bắt đầu kiểm tra', exact: true }).click();
  for (let i = 0; i < 20; i++) {
    await page.getByRole('radio').first().check();
    await page.getByRole('button', { name: i === 19 ? 'Nộp bài' : 'Câu tiếp theo', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
  await expect(page).toHaveURL(/placement\/result/);
  await expect(page.getByText(/XẾP LỚP: TRÌNH ĐỘ CEFR/)).toBeVisible();

  await page.getByRole('link', { name: 'Xem lộ trình của tôi', exact: true }).click();
  await expect(page.getByText('Chuẩn bị thi cử').first()).toBeVisible();
  await expect(page.getByText('Nên học tiếp')).toBeVisible();

  // Session survives reload (token) and data comes back from the server.
  await page.reload();
  await expect(page.getByText('Nên học tiếp')).toBeVisible();
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Chào Lan Anh,' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Vì sao gợi ý khóa này/ }).first()).toBeVisible();
});

// allTextContents() does not wait, so first wait until the recommendations request has
// finished and the cards are rendered (each card has its own "why" button).
async function recommendedTitles(page) {
  await page.goto('/dashboard');
  await expect(page.getByRole('button', { name: /Vì sao gợi ý khóa này/ }).first()).toBeVisible();
  return page.locator('.course-grid h3').allTextContents();
}

test('recommendations differ per learner profile and explain themselves', async ({ page }) => {
  await login(page, 'minhanh@example.com');
  const minh = await recommendedTitles(page);
  expect(minh.length).toBeGreaterThan(0);

  await login(page, 'lanpham@example.com');
  const lan = await recommendedTitles(page);
  expect(lan).not.toEqual(minh);
  expect(lan.join(' ')).toMatch(/IELTS|Academic|Exam/);

  await page.getByRole('button', { name: /Vì sao gợi ý khóa này/ }).first().click();
  await expect(page.getByRole('dialog')).toContainText('Đóng góp của từng yếu tố');
  await expect(page.getByRole('dialog')).toContainText('Mục tiêu');
});

test('learner completes a lesson and a server-graded quiz; result survives reload', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await demo(page);
  await page.goto('/learn/foundations/1');
  await expect(page.getByRole('heading', { name: 'Greetings and introductions', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Làm bài kiểm tra', exact: true }).click();
  for (const [index, answer] of [1, 2, 0].entries()) {
    await page.getByRole('radio').nth(answer).check();
    await page.getByRole('button', { name: index === 2 ? 'Nộp bài' : 'Câu tiếp theo', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
  await expect(page.locator('.score-circle strong')).toHaveText('3 / 3');
  await page.getByRole('button', { name: 'Xem lại câu trả lời', exact: true }).click();
  await expect(page.getByText('Name is singular, so use is.')).toBeVisible();
  await page.reload();
  await expect(page.locator('.score-circle strong')).toHaveText('3 / 3');
  await page.goto('/learn/foundations/1');
  await expect(page.getByRole('button', { name: 'Đã hoàn thành', exact: true })).toBeDisabled();
  expect(errors).toEqual([]);
});

test('prerequisites, enrolment and cancellation go through the API', async ({ page }) => {
  await demo(page);
  await page.goto('/courses');
  await page.getByLabel('Tìm kiếm khóa học', { exact: true }).fill('khongtimthay');
  await expect(page.getByRole('heading', { name: 'Chưa tìm thấy khóa học' })).toBeVisible();
  await page.getByRole('button', { name: 'Xóa bộ lọc', exact: true }).last().click();
  await page.goto('/courses/reading');
  await expect(page.getByRole('button', { name: 'Đăng ký học', exact: true })).toBeDisabled();

  await page.goto('/my-courses');
  await page.getByRole('button', { name: 'Hủy đăng ký', exact: true }).first().click();
  await page.getByRole('button', { name: 'Xác nhận hủy', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Đã hủy đăng ký');
  await page.reload();
  const remaining = await page.locator('.course-grid h3').count();
  expect(remaining).toBeLessThan(3);
});

test('instructor grades a submission, learner is notified; admin moderation is audited', async ({
  page,
}) => {
  await demo(page, 'Giảng viên');
  await page.goto('/instructor/submissions');
  await page.getByRole('link', { name: 'Chấm bài', exact: true }).first().click();
  await page.getByLabel('Điểm', { exact: true }).fill('8.5');
  await page.getByLabel('Nhận xét cho học viên', { exact: true }).fill('Good structure, check verb endings.');
  await page.getByRole('button', { name: 'Công bố điểm và gửi phản hồi', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Đã công bố điểm');

  await demo(page, 'Quản trị viên');
  await page.goto('/admin/reports');
  await page.getByLabel('Ghi chú xử lý', { exact: true }).fill('Removed advertising.');
  await page.getByRole('button', { name: 'Đánh dấu đã xử lý', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('báo cáo');
  await page.goto('/admin/logs');
  await expect(page.getByText(/Xử lý báo cáo/).first()).toBeVisible();
});

test('evaluation page compares the proposed model with both baselines', async ({ page }) => {
  await demo(page, 'Quản trị viên');
  await page.goto('/evaluation');
  await expect(page.getByText('Baseline 1: Most Popular').first()).toBeVisible();
  await expect(page.getByText('Baseline 2: Level + goal rule').first()).toBeVisible();
  await expect(page.getByText(/Proposed: multi-factor/).first()).toBeVisible();
});

test('main routes render without runtime errors or horizontal overflow', async ({ page }) => {
  test.setTimeout(180000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const routes = {
    'Học viên': ['/dashboard', '/path', '/courses', '/courses/foundations', '/my-courses',
      '/learn/foundations/4', '/quiz/foundations/4', '/assignments/foundations', '/progress',
      '/profile', '/notifications', '/onboarding/goal', '/placement', '/evaluation'],
    'Giảng viên': ['/instructor/courses', '/instructor/courses/new/edit',
      '/instructor/courses/foundations/edit', '/instructor/courses/foundations/lessons',
      '/instructor/courses/foundations/assessments', '/instructor/submissions',
      '/instructor/discussions', '/instructor/students'],
    'Quản trị viên': ['/admin', '/admin/users', '/admin/courses', '/admin/reports', '/admin/logs'],
  };
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: width === 375 ? 844 : 1000 });
    for (const [role, paths] of Object.entries(routes)) {
      await demo(page, role);
      for (const path of paths) {
        await page.goto(path);
        await expect(page.locator('main')).toBeVisible();
        await expect(page.getByText('Trang chưa thể hiển thị', { exact: true })).toHaveCount(0);
        const overflow = await page.evaluate(() => ({
          content: document.documentElement.scrollWidth,
          viewport: innerWidth,
        }));
        expect(overflow.content, path + ' at ' + width).toBeLessThanOrEqual(overflow.viewport + 1);
      }
    }
  }
  expect(errors).toEqual([]);
});
