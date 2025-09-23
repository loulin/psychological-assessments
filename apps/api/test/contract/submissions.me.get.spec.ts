import pactum from 'pactum';
import { afterAll, beforeAll, describe, test } from '@jest/globals';

const BASE_URL = process.env.API_BASE_URL ?? 'http://localhost:4000/api/v1';

describe('GET /submissions/me 契约', () => {
  beforeAll(() => {
    pactum.settings.setBaseUrl(BASE_URL);
  });

  afterAll(() => {
    pactum.settings.setBaseUrl('');
  });

  test('应返回当前用户的完成状态', async () => {
    await pactum
      .spec()
      .get('/submissions/me')
      .withCookies('wx_openid_token', 'stub-openid-token')
      .expectStatus(200)
      .expectJsonLike({
        completed: expect.any(Boolean),
        completedAt: expect.anything(),
      });
  });

  test('未授权用户应返回 401', async () => {
    await pactum.spec().get('/submissions/me').expectStatus(401);
  });
});
