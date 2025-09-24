import { expect, test } from '@playwright/test';

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

test.use({ baseURL: BASE_URL });

test.describe('免密验证 — 链接被转发', () => {
  test.beforeEach(() => {
    if (!process.env.E2E_BASE_URL) {
      test.skip(true, 'E2E_BASE_URL 未配置，跳过端到端用例');
    }
  });

  test('提示链接已失效并引导对方自行发送“测评”', async ({ page }) => {
    const token = 'forwarded-link-token';

    await page.route('**/wechat/session/status*', (route) =>
      route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({}) })
    );

    await page.route('**/wechat/session/consume', (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: '链接无效，请回复“测评”获取新的验证链接。' })
      })
    );

    await page.goto(`/wechat/session?token=${token}`, { waitUntil: 'networkidle' });

    await expect(page.getByText(/链接无效/)).toBeVisible();
    await expect(page.getByText(/回复“测评”获取新的链接/)).toBeVisible();
    await expect(page.getByRole('link', { name: '查看帮助指引' })).toBeVisible();
  });
});
