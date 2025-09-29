import { afterAll, beforeAll, describe, test } from '@jest/globals';
import pactum from 'pactum';

const BASE_URL = process.env.API_BASE_URL ?? 'http://localhost:4000/api/v1';

describe('DELETE /assessments/:code/submissions/me 契约', () => {
  beforeAll(() => {
    pactum.settings.setBaseUrl(BASE_URL);
  });

  afterAll(() => {
    pactum.settings.setBaseUrl('');
  });

  test('应允许已授权用户清理当前量表的历史作答', async () => {
    await pactum
      .spec()
      .delete('/assessments/SAS/submissions/me')
      .withCookies('wx_openid_token', 'stub-openid-token')
      .expectStatus(204);
  });

  test('未授权用户应返回 401', async () => {
    await pactum.spec().delete('/assessments/SAS/submissions/me').expectStatus(401);
  });
});
