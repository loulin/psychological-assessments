import { Buffer } from 'node:buffer';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { OfficialAccountEventsService } from '../official-account-events.service';

const verificationLinks = {
  generateLink: vi.fn(),
};
const verificationTokens = {
  findActiveByOpenIdHash: vi.fn(),
};
const audits = {
  record: vi.fn(),
};
const eventsLogger = {
  logWeChatSession: vi.fn(),
};
const hashOpenId = vi.fn((openid: string) => `hash:${openid}`);

function createService() {
  return new OfficialAccountEventsService(
    verificationLinks as never,
    verificationTokens as never,
    audits as never,
    eventsLogger as never,
    hashOpenId
  );
}

describe('OfficialAccountEventsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('handles subscribe event by returning greeting', async () => {
    const service = createService();
    const response = await service.handleEvent({
      ToUserName: 'gh_official',
      FromUserName: 'openid-user',
      MsgType: 'event',
      Event: 'subscribe',
      CreateTime: Date.now(),
    });

    expect(response.status).toBe(200);
    expect(response.body.Content).toContain('回复“测评”');
    expect(verificationLinks.generateLink).not.toHaveBeenCalled();
  });

  test('returns throttled message when active token exists', async () => {
    const service = createService();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    verificationTokens.findActiveByOpenIdHash.mockResolvedValueOnce({
      expiresAt,
      openid: Buffer.from('openid-user'),
      openidHash: 'hash:openid-user',
      tokenId: 'token-1',
    });

    const response = await service.handleEvent({
      ToUserName: 'gh_official',
      FromUserName: 'openid-user',
      MsgType: 'text',
      Content: '测评',
      CreateTime: Date.now(),
    });

    expect(response.status).toBe(429);
    expect(response.body.Content).toContain('请求过于频繁');
    expect(audits.record).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({ retryInMinutes: expect.any(Number) }),
      })
    );
  });

  test('generates new link when keyword matches and no active token', async () => {
    const service = createService();
    verificationTokens.findActiveByOpenIdHash.mockResolvedValueOnce(null);
    verificationLinks.generateLink.mockResolvedValueOnce({
      token: 'abc',
      tokenId: 'token-123',
      redirectUrl: 'https://example.com/wechat/session?token=abc',
      redirectPath: '/',
      expiresAt: new Date(),
    });

    const response = await service.handleEvent({
      ToUserName: 'gh_official',
      FromUserName: 'openid-user',
      MsgType: 'text',
      Content: '测评',
      CreateTime: Date.now(),
    });

    expect(verificationLinks.generateLink).toHaveBeenCalledWith(
      expect.objectContaining({
        openid: 'openid-user',
        channel: 'keyword',
        redirectPath: '/',
      })
    );
    expect(response.status).toBe(200);
    expect(response.body.Content).toContain('http');
    expect(response.body.Content).toContain('链接有效期');
  });

  test('unknown keyword returns guidance', async () => {
    const service = createService();
    const response = await service.handleEvent({
      ToUserName: 'gh_official',
      FromUserName: 'openid-user',
      MsgType: 'text',
      Content: '帮助我',
      CreateTime: Date.now(),
    });

    expect(response.status).toBe(200);
    expect(response.body.Content).toContain('回复“测评”');
    expect(audits.record).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({ keyword: '帮助我' }),
      })
    );
  });
});
