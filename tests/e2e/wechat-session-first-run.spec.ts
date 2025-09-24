import { expect, test } from '@playwright/test';

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

test.use({ baseURL: BASE_URL });

test.describe('免密验证 — 首次验证流程', () => {
  test.beforeEach(() => {
    if (!process.env.E2E_BASE_URL) {
      test.skip(true, 'E2E_BASE_URL 未配置，跳过端到端用例');
    }
  });

  test('关键字触发后首次打开链接可完成验证并进入量表首页', async ({ page }) => {
    const token = 'mock-session-token';

    await page.route('**/wechat/session/status*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          cacheValid: false,
          needsReverify: true,
          redirectPath: '/assessments',
          sessionExpiresAt: null
        })
      })
    );

    await page.route('**/wechat/session/consume', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          sessionExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          redirectPath: '/assessments',
          consentRequired: true
        })
      })
    );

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

    await page.goto(`/wechat/session?token=${token}`, { waitUntil: 'networkidle' });
    await expect(page.getByText(/正在验证您的身份/)).toBeVisible();

    await page.waitForURL('**/assessments**', { timeout: 10_000 });
    await expect(page.getByText('知情同意与隐私说明')).toBeVisible();
    await expect(page.getByRole('button', { name: '继续测评' })).toBeVisible();
  });
});
