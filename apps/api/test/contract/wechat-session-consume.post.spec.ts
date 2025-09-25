import { createHash, randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import pactum from 'pactum';
import { afterAll, afterEach, beforeAll, describe, test } from '@jest/globals';

const BASE_URL = process.env.API_BASE_URL ?? 'http://localhost:4000/api/v1';
const MONGODB_URI =
  process.env.MONGODB_URI ?? 'mongodb://localhost:27017/psych-assessments-contract';

const TOKENS_COLLECTION = 'verification_tokens';
const CACHE_COLLECTION = 'identity_caches';

let mongoClient: MongoClient;
const createdTokens: Array<{ tokenId: string; token: string; openid: string }> = [];
const createdCaches: string[] = [];

function hashOpenId(openid: string): string {
  return createHash('sha256').update(openid).digest('hex');
}

function futureDate(minutesAhead: number): Date {
  return new Date(Date.now() + minutesAhead * 60 * 1000);
}

function pastDate(minutesBehind: number): Date {
  return new Date(Date.now() - minutesBehind * 60 * 1000);
}

function hashToken(token: string): string {
  // Align with service implementation (SHA-256 hex digest)
  return createHash('sha256').update(token).digest('hex');
}

async function insertToken(
  overrides: Partial<Record<string, unknown>> = {}
): Promise<TokenFixture> {
  const token = randomUUID();
  const tokenId = randomUUID();
  const openid = `oContract${Math.random().toString(36).slice(2, 10)}`;

  const doc = {
    tokenId,
    tokenHash: hashToken(token),
    openid: Buffer.from(openid, 'utf8'),
    openidHash: hashOpenId(openid),
    expiresAt: futureDate(10),
    consumedAt: null,
    channel: 'keyword',
    redirectPath: '/',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };

  await mongoClient.db().collection(TOKENS_COLLECTION).insertOne(doc);
  createdTokens.push({ tokenId, token, openid });
  return { tokenId, token, openid };
}

async function upsertCache(openid: string, overrides: Partial<Record<string, unknown>> = {}) {
  await mongoClient
    .db()
    .collection(CACHE_COLLECTION)
    .updateOne(
      { openidHash: hashOpenId(openid) },
      {
        $set: {
          openid: Buffer.from(openid, 'utf8'),
          openidHash: hashOpenId(openid),
          verifiedAt: new Date(),
          expiresAt: futureDate(30 * 24 * 60),
          lastAccessedAt: new Date(),
          revocationReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...overrides,
        },
      },
      { upsert: true }
    );
  createdCaches.push(openid);
}

describe('POST /wechat/session/consume 契约', () => {
  beforeAll(async () => {
    mongoClient = new MongoClient(MONGODB_URI);
    await mongoClient.connect();
    pactum.settings.setBaseUrl(BASE_URL);
  });

  afterEach(async () => {
    if (!mongoClient) return;
    if (createdTokens.length > 0) {
      const ids = createdTokens.map(({ tokenId }) => tokenId);
      await mongoClient
        .db()
        .collection(TOKENS_COLLECTION)
        .deleteMany({ tokenId: { $in: ids } });
      createdTokens.length = 0;
    }
    if (createdCaches.length > 0) {
      await mongoClient
        .db()
        .collection(CACHE_COLLECTION)
        .deleteMany({ openidHash: { $in: createdCaches.map((id) => hashOpenId(id)) } });
      createdCaches.length = 0;
    }
  });

  afterAll(async () => {
    pactum.settings.setBaseUrl('');
    if (mongoClient) {
      await mongoClient.close();
    }
  });

  test('首次消费成功返回会话信息', async () => {
    const { token, openid } = await insertToken();

    await pactum
      .spec()
      .post('/wechat/session/consume')
      .withJson({ token })
      .expectStatus(200)
      .expectJsonLike({
        sessionExpiresAt: expect.any(String),
        redirectPath: '/',
        consentRequired: expect.any(Boolean),
      });

    const cache = await mongoClient
      .db()
      .collection(CACHE_COLLECTION)
      .findOne({ openidHash: hashOpenId(openid) });
    expect(cache).toBeTruthy();
  });

  test('重复消费返回 410', async () => {
    const { token } = await insertToken();

    await pactum.spec().post('/wechat/session/consume').withJson({ token }).expectStatus(200);
    await pactum.spec().post('/wechat/session/consume').withJson({ token }).expectStatus(410);
  });

  test('过期 token 返回 401', async () => {
    const { token } = await insertToken({ expiresAt: pastDate(5) });

    await pactum
      .spec()
      .post('/wechat/session/consume')
      .withJson({ token })
      .expectStatus(401)
      .expectJsonLike({ message: expect.stringContaining('已过期') });
  });

  test('锁定 openid 返回 423', async () => {
    const { token, openid } = await insertToken();
    await upsertCache(openid, { revocationReason: 'locked_by_operator' });

    await pactum
      .spec()
      .post('/wechat/session/consume')
      .withJson({ token })
      .expectStatus(423)
      .expectJsonLike({ message: expect.stringContaining('人工处理') });
  });
});
