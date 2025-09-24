import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

vi.mock('node:crypto', async () => {
  const actual = await vi.importActual<typeof import('node:crypto')>('node:crypto');
  return {
    ...actual,
    randomBytes: vi.fn(),
    randomUUID: vi.fn(),
  };
});

import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { VerificationLinkService } from '../verification-link.service';

describe('VerificationLinkService', () => {
  const verificationTokens = {
    create: vi.fn(),
  };
  const audits = {
    record: vi.fn(),
  };
  const eventsLogger = {
    logWeChatSession: vi.fn(),
  };
  const hashOpenId = vi.fn((value: string) => `hash:${value}`);
  const config = {
    sessionRedirectBase: 'https://www.example.com/wechat/session',
  };

  const mockedRandomBytes = vi.mocked(randomBytes);
  const mockedRandomUUID = vi.mocked(randomUUID);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    mockedRandomBytes.mockReset();
    mockedRandomUUID.mockReset();
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  test('generateLink persists token, records audit, and returns redirect url', async () => {
    mockedRandomBytes.mockImplementation((size: number) => Buffer.alloc(size, 1));

    const service = new VerificationLinkService(
      verificationTokens as never,
      audits as never,
      eventsLogger as never,
      hashOpenId,
      config
    );

    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    let storedPayload: Record<string, any> | null = null;
    const createMock = verificationTokens.create.mockImplementationOnce(async (payload) => {
      storedPayload = payload;
      return {};
    });

    audits.record.mockResolvedValue(undefined);
    eventsLogger.logWeChatSession.mockReturnValue(undefined);

    const result = await service.generateLink({
      openid: 'openid-123',
      channel: 'keyword',
      redirectPath: '/assessments',
    });

    expect(createMock).toHaveBeenCalledTimes(1);
    expect(storedPayload).not.toBeNull();
    expect(storedPayload?.tokenId).toMatch(/[0-9a-f-]{36}/);
    expect(storedPayload?.openid.toString()).toBe('openid-123');
    expect(storedPayload?.openidHash).toBe('hash:openid-123');
    expect(storedPayload?.channel).toBe('keyword');
    expect(storedPayload?.redirectPath).toBe('/assessments');
    if (storedPayload) {
      expect(createHash('sha256').update(result.token).digest('hex')).toBe(storedPayload.tokenHash);
      expect(storedPayload.expiresAt.getTime()).toBeGreaterThan(Date.now());
    }
    expect(audits.record).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: 'token.generated',
      })
    );
    expect(eventsLogger.logWeChatSession).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: 'token.generated',
        metadata: expect.objectContaining({ ttlSeconds: 600 }),
      })
    );

    expect(typeof result.token).toBe('string');
    expect(result.redirectUrl).toBe(
      `${config.sessionRedirectBase}?token=${encodeURIComponent(result.token)}`
    );
    expect(result.redirectPath).toBe('/assessments');
    expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  test('generateLink falls back to default redirect path when not provided', async () => {
    mockedRandomBytes.mockReturnValue(Buffer.from('qrstuvwxyzabcdefghijkl'));

    const service = new VerificationLinkService(
      verificationTokens as never,
      audits as never,
      eventsLogger as never,
      hashOpenId,
      config
    );

    verificationTokens.create.mockResolvedValueOnce({});
    audits.record.mockResolvedValueOnce(undefined);

    const result = await service.generateLink({
      openid: 'openid-abc',
      channel: 'subscribe',
    });

    expect(result.redirectPath).toBe('/assessments');
    expect(verificationTokens.create).toHaveBeenCalledWith(
      expect.objectContaining({
        redirectPath: '/assessments',
        channel: 'subscribe',
      })
    );
  });
});
