import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import pactum from 'pactum';
import { afterAll, beforeAll, describe, test } from '@jest/globals';

const BASE_URL = process.env.API_BASE_URL ?? 'http://localhost:4000/api/v1';
const MESSAGE_TOKEN = process.env.WECHAT_MESSAGE_TOKEN ?? 'test-wechat-token';

const fixturesRoot = path.join(__dirname, '..', 'fixtures');

function loadFixture(file: string): string {
  return readFileSync(path.join(fixturesRoot, file), 'utf8');
}

function buildSignature(timestamp: string, nonce: string): string {
  const payload = [MESSAGE_TOKEN, timestamp, nonce].sort().join('');
  return createHash('sha1').update(payload).digest('hex');
}

describe('POST /wechat/official-account/events 契约', () => {
  beforeAll(() => {
    pactum.settings.setBaseUrl(BASE_URL);
  });

  afterAll(() => {
    pactum.settings.setBaseUrl('');
  });

  test('关注事件返回获取链接指引', async () => {
    const timestamp = '1727097600';
    const nonce = 'nonce-001';
    const signature = buildSignature(timestamp, nonce);

    await pactum
      .spec()
      .post('/wechat/official-account/events')
      .withQueryParams({ signature, timestamp, nonce })
      .withHeaders('content-type', 'application/xml')
      .withBody(loadFixture('wechat-subscribe-event.xml'))
      .expectStatus(200)
      .expectBodyContains('回复“测评”');
  });

  test('关键字触发返回一次性链接', async () => {
    const timestamp = '1727097605';
    const nonce = 'nonce-002';
    const signature = buildSignature(timestamp, nonce);

    await pactum
      .spec()
      .post('/wechat/official-account/events')
      .withQueryParams({ signature, timestamp, nonce })
      .withHeaders('content-type', 'application/xml')
      .withBody(loadFixture('wechat-keyword-event.xml'))
      .expectStatus(200)
      .expectBodyContains('http')
      .expectBodyContains('链接有效期');
  });

  test('短时间重复请求会返回频率提示', async () => {
    const timestamp = '1727097606';
    const nonce = 'nonce-003';
    const signature = buildSignature(timestamp, nonce);

    await pactum
      .spec()
      .post('/wechat/official-account/events')
      .withQueryParams({ signature, timestamp, nonce })
      .withHeaders('content-type', 'application/xml')
      .withBody(loadFixture('wechat-keyword-event.xml'))
      .expectStatus(429)
      .expectBodyContains('请求过于频繁');
  });

  test('未知关键字返回纠正指引', async () => {
    const timestamp = '1727097607';
    const nonce = 'nonce-004';
    const signature = buildSignature(timestamp, nonce);
    const payload = loadFixture('wechat-keyword-event.xml').replace('测评', '帮助我');

    await pactum
      .spec()
      .post('/wechat/official-account/events')
      .withQueryParams({ signature, timestamp, nonce })
      .withHeaders('content-type', 'application/xml')
      .withBody(payload)
      .expectStatus(200)
      .expectBodyContains('回复“测评”');
  });
});
