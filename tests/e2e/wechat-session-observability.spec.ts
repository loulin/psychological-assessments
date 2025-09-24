import { expect, test } from '@playwright/test';

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

test.use({ baseURL: BASE_URL });

test.describe('免密验证 — 可观测性链路', () => {
  test.beforeEach(() => {
    if (!process.env.E2E_BASE_URL) {
      test.skip(true, 'E2E_BASE_URL 未配置，跳过端到端用例');
    }
  });

  test('验证流程触发状态查询与消费上报', async ({ page }) => {
    const token = 'observability-token';
    const statusRequests: string[] = [];
    const consumePayloads: Array<Record<string, unknown>> = [];

    await page.route('**/wechat/session/status*', (route) => {
      statusRequests.push(route.request().url());
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          cacheValid: false,
          needsReverify: true,
          redirectPath: '/assessments',
          sessionExpiresAt: null,
        }),
      });
    });

    await page.route('**/wechat/session/consume', async (route) => {
      const request = route.request();
      try {
        consumePayloads.push(JSON.parse(request.postData() ?? '{}'));
      } catch {
        consumePayloads.push({});
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          sessionExpiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          redirectPath: '/assessments',
          consentRequired: false,
        }),
      });
    });

    await page.route('**/api/v1/assessments', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      })
    );

    await page.route('**/api/v1/submissions/me', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ completed: false, instrumentCodes: [] }),
      })
    );

    await page.goto(`/wechat/session?token=${token}`, { waitUntil: 'networkidle' });
    await page.waitForURL('**/assessments**', { timeout: 10_000 });

    expect(statusRequests).toHaveLength(1);
    expect(statusRequests[0]).toContain('token=');

    expect(consumePayloads).toHaveLength(1);
    expect(consumePayloads[0]).toMatchObject({ token });

    expect(page.url()).toContain('session=verified');
  });
});
