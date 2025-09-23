import pactum from 'pactum';
import { afterAll, beforeAll, describe, test } from '@jest/globals';

const BASE_URL = process.env.API_BASE_URL ?? 'http://localhost:4000/api/v1';

describe('GET /assessments 契约', () => {
  beforeAll(() => {
    pactum.settings.setBaseUrl(BASE_URL);
  });

  afterAll(() => {
    pactum.settings.setBaseUrl('');
  });

  test('应返回量表列表及元数据', async () => {
    await pactum
      .spec()
      .get('/assessments')
      .withCookies('wx_openid_token', 'stub-openid-token')
      .expectStatus(200)
      .expectJsonLike([
        {
          code: 'SAS',
          type: 'self_report',
          version: expect.any(String),
          itemCount: expect.any(Number),
        },
      ]);
  });

  test('缺失静默登录 Cookie 时返回 401', async () => {
    await pactum.spec().get('/assessments').expectStatus(401);
  });
});
