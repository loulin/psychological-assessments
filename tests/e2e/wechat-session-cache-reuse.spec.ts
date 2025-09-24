import { expect, test } from '@playwright/test';

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

test.use({ baseURL: BASE_URL });

test.describe('免密验证 — 缓存复用流程', () => {
  test.beforeEach(() => {
    if (!process.env.E2E_BASE_URL) {
      test.skip(true, 'E2E_BASE_URL 未配置，跳过端到端用例');
    }
  });

  test('缓存仍有效时直接跳转量表首页且跳过 consent 复核', async ({ page }) => {
    const token = 'reuse-session-token';
    let consumeCalls = 0;

    await page.route('**/wechat/session/status*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          cacheValid: true,
          needsReverify: false,
          redirectPath: '/assessments',
          sessionExpiresAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString()
        })
      })
    );

    await page.route('**/wechat/session/consume', (route) => {
      consumeCalls += 1;
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          sessionExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          redirectPath: '/assessments',
          consentRequired: false
        })
      });
    });

    await page.route('**/api/v1/assessments', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            code: 'SDS',
            name: 'SDS 抑郁自评量表',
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
    await page.waitForURL('**/assessments**', { timeout: 10_000 });

    await expect(page.getByText('知情同意与隐私说明')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: '心理量表测评' })).toBeVisible();
    expect(consumeCalls).toBe(0);
  });
});
