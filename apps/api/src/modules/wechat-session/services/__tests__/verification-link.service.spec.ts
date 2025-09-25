import { beforeEach, describe, expect, test, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { VerificationLinkService } from '../verification-link.service';
import type { CreateVerificationTokenInput } from '../../repositories/verification-token.repository';
import type { CreateVerificationAuditInput } from '../../repositories/verification-audit.repository';
import type { EventsLogger } from '../../../../telemetry/events.logger';

describe('VerificationLinkService', () => {
  const verificationTokens = {
    create: vi.fn<(input: CreateVerificationTokenInput) => Promise<unknown>>(),
  };
  const audits = {
    record: vi.fn<(input: CreateVerificationAuditInput) => Promise<void>>(),
  };
  const eventsLogger = {
    logWeChatSession: vi.fn<
      (event: Parameters<EventsLogger['logWeChatSession']>[0]) => void
    >(),
  };
  const hashOpenId = vi.fn((value: string) => `hash:${value}`);
  const config = {
    messageToken: 'testing-token',
    encodingAesKey: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef1234567890Z',
    sessionRedirectBase: 'https://www.example.com/wechat/session',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('generateLink persists token, records audit, and returns redirect url', async () => {
    const service = new VerificationLinkService(
      verificationTokens as never,
      audits as never,
      eventsLogger as never,
      hashOpenId,
      config
    );

    let storedPayload: CreateVerificationTokenInput | null = null;
    const createMock = verificationTokens.create.mockImplementationOnce(async (payload) => {
      storedPayload = payload;
      return {};
    });

    audits.record.mockResolvedValue(undefined);
    eventsLogger.logWeChatSession.mockReturnValue(undefined);

    const result = await service.generateLink({
      openid: 'openid-123',
      channel: 'keyword',
      redirectPath: '/MHC',
    });

    expect(createMock).toHaveBeenCalledTimes(1);
    expect(storedPayload).not.toBeNull();
    const payload = storedPayload!;
    expect(payload.tokenId).toMatch(/[0-9a-f-]{36}/);
    expect(payload.openid.toString()).toBe('openid-123');
    expect(payload.openidHash).toBe('hash:openid-123');
    expect(payload.channel).toBe('keyword');
    expect(payload.redirectPath).toBe('/MHC');
    expect(createHash('sha256').update(result.token).digest('hex')).toBe(payload.tokenHash);
    expect(payload.expiresAt.getTime()).toBeGreaterThan(Date.now());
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
    expect(result.redirectPath).toBe('/MHC');
    expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  test('generateLink falls back to default redirect path when not provided', async () => {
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

    expect(result.redirectPath).toBe('/');
    expect(verificationTokens.create).toHaveBeenCalledWith(
      expect.objectContaining({
        redirectPath: '/',
        channel: 'subscribe',
      })
    );
  });
});
