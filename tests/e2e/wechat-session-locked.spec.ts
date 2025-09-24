import { expect, test } from '@playwright/test';

const BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';

test.use({ baseURL: BASE_URL });

test.describe('免密验证 — 风控锁定', () => {
  test.beforeEach(() => {
    if (!process.env.E2E_BASE_URL) {
      test.skip(true, 'E2E_BASE_URL 未配置，跳过端到端用例');
    }
  });

  test('账号被锁定时提示人工处理联系方式', async ({ page }) => {
    const token = 'locked-link-token';

    await page.route('**/wechat/session/status*', (route) =>
      route.fulfill({
        status: 423,
        contentType: 'application/json',
        body: JSON.stringify({ message: '该 openid 已被锁定，请联系人工处理。' })
      })
    );

    await page.goto(`/wechat/session?token=${token}`, { waitUntil: 'networkidle' });

    await expect(page.getByText(/账号已暂时锁定/)).toBeVisible();
    await expect(page.getByText(/请联系人工客服/)).toBeVisible();
    await expect(page.getByRole('link', { name: '联系客服' })).toBeVisible();
  });
});
