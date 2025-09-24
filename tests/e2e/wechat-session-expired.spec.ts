import { expect, test } from '@playwright/test';

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

test.use({ baseURL: BASE_URL });

test.describe('免密验证 — 过期流程', () => {
  test.beforeEach(() => {
    if (!process.env.E2E_BASE_URL) {
      test.skip(true, 'E2E_BASE_URL 未配置，跳过端到端用例');
    }
  });

  test('超出 10 分钟后提示重新发送关键字', async ({ page }) => {
    const token = 'expired-link-token';

    await page.route('**/wechat/session/status*', (route) =>
      route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({}) })
    );

    await page.route('**/wechat/session/consume', (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: '验证链接已过期，请重新发送“测评”。' })
      })
    );

    await page.goto(`/wechat/session?token=${token}`, { waitUntil: 'networkidle' });

    await expect(page.getByText(/验证链接已过期/)).toBeVisible();
    await expect(page.getByRole('button', { name: '重新发送指引' })).toBeVisible();
  });
});
