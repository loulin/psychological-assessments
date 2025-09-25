import { createHash, randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import pactum from 'pactum';
import { afterAll, afterEach, beforeAll, describe, test } from '@jest/globals';

const BASE_URL = process.env.API_BASE_URL ?? 'http://localhost:4000/api/v1';
const MONGODB_URI =
  process.env.MONGODB_URI ?? 'mongodb://localhost:27017/psych-assessments-contract';

const TOKENS_COLLECTION = 'verification_tokens';
const CACHE_COLLECTION = 'identity_caches';

interface TokenFixture {
  tokenId: string;
  token: string;
  openid: string;
}

let mongoClient: MongoClient;
const createdTokens: TokenFixture[] = [];
const createdCaches: string[] = [];

function hashOpenId(openid: string): string {
  return createHash('sha256').update(openid).digest('hex');
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function futureDate(minutesAhead: number): Date {
  return new Date(Date.now() + minutesAhead * 60 * 1000);
}

function pastDate(minutesBehind: number): Date {
  return new Date(Date.now() - minutesBehind * 60 * 1000);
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
  if (!createdCaches.includes(openid)) {
    createdCaches.push(openid);
  }
}

describe('GET /wechat/session/status 契约', () => {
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

  test('缓存命中返回 cacheValid=true', async () => {
    const { token, openid } = await insertToken();
    await upsertCache(openid);

    await pactum
      .spec()
      .get('/wechat/session/status')
      .withQueryParams({ token })
      .expectStatus(200)
      .expectJsonLike({ cacheValid: true, needsReverify: false });
  });

  test('无缓存时提示重新验证', async () => {
    const { token } = await insertToken();

    await pactum
      .spec()
      .get('/wechat/session/status')
      .withQueryParams({ token })
      .expectStatus(200)
      .expectJsonLike({ cacheValid: false, needsReverify: true });
  });

  test('缓存过期返回 401', async () => {
    const { token, openid } = await insertToken();
    await upsertCache(openid, { expiresAt: pastDate(5) });

    await pactum
      .spec()
      .get('/wechat/session/status')
      .withQueryParams({ token })
      .expectStatus(401)
      .expectJsonLike({ message: expect.stringContaining('已过期') });
  });

  test('缓存被撤销返回 410', async () => {
    const { token, openid } = await insertToken();
    await upsertCache(openid, { revocationReason: 'manual_revoke' });

    await pactum
      .spec()
      .get('/wechat/session/status')
      .withQueryParams({ token })
      .expectStatus(410)
      .expectJsonLike({ message: expect.stringContaining('已被撤销') });
  });
});
