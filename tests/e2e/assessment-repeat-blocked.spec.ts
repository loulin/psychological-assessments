import { expect, test } from '@playwright/test';

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

test.use({ baseURL: BASE_URL });

test.describe('重复访问阻止流程', () => {
  test.beforeEach(() => {
    if (!process.env.E2E_BASE_URL) {
      test.skip(true, 'E2E_BASE_URL 未配置，跳过端到端用例');
    }
  });

  test('已完成用户应看到危机提示与求助引导', async ({ page }) => {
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
        body: JSON.stringify({
          completed: true,
          completedAt: '2025-09-20T09:12:00Z',
          instrumentCodes: ['SAS']
        })
      })
    );

    await page.goto('/', { waitUntil: 'networkidle' });

    await expect(page.getByText(/您似乎已经完成过本次测评/)).toBeVisible();
    await expect(page.locator('aside', { hasText: '危机干预资源' })).toBeVisible();
    await expect(page.getByRole('link', { name: /热线/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /访问/ })).toBeVisible();
  });
});
