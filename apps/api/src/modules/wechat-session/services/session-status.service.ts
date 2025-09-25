import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { EventsLogger } from '../../../telemetry/events.logger';
import { IdentityCacheRepository } from '../repositories/identity-cache.repository';
import { VerificationAuditRepository } from '../repositories/verification-audit.repository';
import { VerificationTokenRepository } from '../repositories/verification-token.repository';
import { redirectPathSchema } from '../entities/verification-token.entity';

export type SessionStatusOutcome =
  | {
      type: 'cache-valid';
      sessionExpiresAt: Date;
      redirectPath: string;
      needsReverify: false;
      openid: string;
    }
  | {
      type: 'needs-reverify';
      redirectPath: string;
      message: string;
    }
  | { type: 'revoked'; message: string }
  | { type: 'expired'; message: string }
  | { type: 'invalid'; message: string };

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class SessionStatusService {
  constructor(
    private readonly tokens: VerificationTokenRepository,
    private readonly cache: IdentityCacheRepository,
    private readonly audits: VerificationAuditRepository,
    private readonly eventsLogger: EventsLogger
  ) {}

  async query(token: string): Promise<SessionStatusOutcome> {
    const now = new Date();
    const tokenHash = hashToken(token);
    const tokenDoc = await this.tokens.findLatestByTokenHash(tokenHash);

    if (!tokenDoc) {
      this.eventsLogger.logWeChatSession({
        eventType: 'session.error',
        severity: 'warn',
        metadata: {
          reason: 'token_not_found',
        },
      });
      return { type: 'invalid', message: '未找到对应的验证记录，请重新发送“测评”。' };
    }

    const openidPlain = tokenDoc.openid.toString('utf8');
    const redirectPath = redirectPathSchema.parse(tokenDoc.redirectPath);
    const cacheDoc = await this.cache.findByOpenIdHash(tokenDoc.openidHash);

    if (cacheDoc?.revocationReason) {
      await this.audits.record({
        eventId: randomUUID(),
        eventType: 'cache.revoked',
        severity: 'warn',
        openid: tokenDoc.openid,
        openidHash: tokenDoc.openidHash,
        tokenId: tokenDoc.tokenId,
        metadata: {
          reason: cacheDoc.revocationReason,
        },
        timestamp: now,
      });

      this.eventsLogger.logWeChatSession({
        eventType: 'cache.revoked',
        openid: openidPlain,
        metadata: { reason: cacheDoc.revocationReason },
        severity: 'warn',
      });

      return { type: 'revoked', message: '该验证已被撤销，请联系人工处理。' };
    }

    if (cacheDoc && cacheDoc.expiresAt > now) {
      await this.cache.touch(tokenDoc.openidHash, now);

      await this.audits.record({
        eventId: randomUUID(),
        eventType: 'cache.hit',
        severity: 'info',
        openid: tokenDoc.openid,
        openidHash: tokenDoc.openidHash,
        tokenId: tokenDoc.tokenId,
        metadata: {
          redirectPath,
        },
        timestamp: now,
      });

      this.eventsLogger.logWeChatSession({
        eventType: 'cache.hit',
        openid: openidPlain,
        metadata: {
          redirectPath,
          sessionExpiresAt: cacheDoc.expiresAt.toISOString(),
        },
      });

      return {
        type: 'cache-valid',
        sessionExpiresAt: cacheDoc.expiresAt,
        redirectPath,
        needsReverify: false,
        openid: openidPlain,
      };
    }

    if (tokenDoc.expiresAt <= now) {
      this.eventsLogger.logWeChatSession({
        eventType: 'token.expired',
        severity: 'warn',
        openid: openidPlain,
        metadata: {
          reason: 'token_expired',
          tokenId: tokenDoc.tokenId,
        },
      });
      return { type: 'expired', message: '验证链接已过期，请重新发送“测评”。' };
    }

    await this.audits.record({
      eventId: randomUUID(),
      eventType: 'cache.miss',
      severity: 'info',
      openid: tokenDoc.openid,
      openidHash: tokenDoc.openidHash,
      tokenId: tokenDoc.tokenId,
      metadata: {
        redirectPath,
      },
      timestamp: now,
    });

    this.eventsLogger.logWeChatSession({
      eventType: 'cache.miss',
      openid: openidPlain,
      metadata: {
        redirectPath,
      },
    });

    return {
      type: 'needs-reverify',
      redirectPath,
      message: '验证状态已失效，请继续完成验证。',
    };
  }
}
