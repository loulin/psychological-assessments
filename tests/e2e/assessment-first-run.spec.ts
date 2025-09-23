import { expect, test } from '@playwright/test';

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

test.use({ baseURL: BASE_URL });

test.describe('首次作答流程', () => {
  test.beforeEach(({ browserName }) => {
    if (!process.env.E2E_BASE_URL) {
      test.skip(true, 'E2E_BASE_URL 未配置，跳过端到端用例');
    }
  });

  test('展示知情同意，并在提交后提示后台处理', async ({ page }) => {
    await page.route('**/api/v1/assessments', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            code: 'SAS',
            name: 'SAS 自评焦虑量表',
            type: 'self_report',
            version: 'CN-2020',
            itemCount: 20,
            estimatedMinutes: 5
          }
        ])
      })
    );

    await page.route('**/api/v1/submissions/me', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ completed: false, instrumentCodes: [] })
      })
    );

    await page.goto('/', { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { name: '微信心理量表测评平台' })).toBeVisible();
    await expect(page.locator('section', { hasText: '知情同意与隐私说明' })).toBeVisible();

    await page.getByRole('button', { name: '继续测评' }).click();
    await expect(page.getByRole('button', { name: 'SAS 自评焦虑量表' })).toBeVisible();

    await page.route('**/api/v1/assessments/SAS/submissions', (route) =>
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          submissionId: 'mock-id',
          submittedAt: new Date().toISOString(),
          message: '已收到，正在后台评分'
        })
      })
    );

    await page.getByRole('button', { name: 'SAS 自评焦虑量表' }).click();
    await expect(page.getByText(/已收到，正在后台评分/)).toBeVisible();
    await expect(page.locator('text=/分数|得分/')).toHaveCount(0);
  });
});
