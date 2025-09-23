import pactum from 'pactum';
import { afterAll, beforeAll, describe, test } from '@jest/globals';

const BASE_URL = process.env.API_BASE_URL ?? 'http://localhost:4000/api/v1';

const sampleSubmission = {
  instrumentCode: 'SAS',
  instrumentVersion: 'CN-2020',
  responses: Object.fromEntries(Array.from({ length: 20 }, (_, index) => [`Q${index + 1}`, 2])),
  profile: {
    anonymousCode: '匿名123',
    gender: 'female',
    age: 26,
    educationLevel: 'college',
    maritalStatus: 'single',
  },
};

describe('POST /assessments/{code}/submissions 契约', () => {
  beforeAll(() => {
    pactum.settings.setBaseUrl(BASE_URL);
  });

  afterAll(() => {
    pactum.settings.setBaseUrl('');
  });

  test('提交成功返回 201 与提交信息', async () => {
    await pactum
      .spec()
      .post('/assessments/SAS/submissions')
      .withCookies('wx_openid_token', 'stub-openid-token')
      .withJson(sampleSubmission)
      .expectStatus(201)
      .expectJsonLike({
        submissionId: expect.any(String),
        submittedAt: expect.anything(),
        message: expect.stringContaining('已收到'),
      });
  });

  test('重复提交应返回 409', async () => {
    await pactum
      .spec()
      .post('/assessments/SAS/submissions')
      .withCookies('wx_openid_token', 'stub-openid-token')
      .withJson(sampleSubmission)
      .expectStatus(409);
  });

  test('答案缺失或非法时返回 422', async () => {
    const invalid = {
      ...sampleSubmission,
      responses: { Q1: 5 },
    };

    await pactum
      .spec()
      .post('/assessments/SAS/submissions')
      .withCookies('wx_openid_token', 'stub-openid-token')
      .withJson(invalid)
      .expectStatus(422);
  });
});
