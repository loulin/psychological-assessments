import { createHash, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { EventsLogger } from '../../../telemetry/events.logger';
import { IdentityCacheRepository } from '../repositories/identity-cache.repository';
import { VerificationAuditRepository } from '../repositories/verification-audit.repository';
import { VerificationTokenRepository } from '../repositories/verification-token.repository';
import { redirectPathSchema } from '../entities/verification-token.entity';

const CACHE_TTL_DAYS = 30;

export interface ConsumeTokenInput {
  token: string;
  deviceFingerprint?: string | null;
}

export type ConsumeTokenOutcome =
  | {
      type: 'success';
      sessionExpiresAt: Date;
      redirectPath: string;
      consentRequired: boolean;
      openid: string;
      openidHash: string;
    }
  | { type: 'expired'; message: string }
  | { type: 'consumed'; message: string }
  | { type: 'locked'; message: string }
  | { type: 'invalid'; message: string };

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class SessionConsumeService {
  constructor(
    private readonly tokens: VerificationTokenRepository,
    private readonly cache: IdentityCacheRepository,
    private readonly audits: VerificationAuditRepository,
    private readonly eventsLogger: EventsLogger
  ) {}

  async consume(input: ConsumeTokenInput): Promise<ConsumeTokenOutcome> {
    const now = new Date();
    const tokenHash = hashToken(input.token);
    const active = await this.tokens.findActiveByTokenHash(tokenHash, now);
    const latest = active ?? (await this.tokens.findLatestByTokenHash(tokenHash));

    if (!active) {
      if (!latest) {
        this.eventsLogger.logWeChatSession({
          eventType: 'session.error',
          severity: 'warn',
          metadata: {
            reason: 'token_not_found',
          },
        });
        return { type: 'invalid', message: '验证链接无效或已被撤销，请重新发送“测评”。' };
      }

      if (latest.consumedAt) {
        this.eventsLogger.logWeChatSession({
          eventType: 'session.error',
          severity: 'warn',
          openid: latest.openid.toString('utf8'),
          metadata: {
            reason: 'token_consumed',
            tokenId: latest.tokenId,
          },
        });
        return { type: 'consumed', message: '该验证链接已被使用，请重新发送“测评”。' };
      }

      if (latest.expiresAt <= now) {
        this.eventsLogger.logWeChatSession({
          eventType: 'token.expired',
          severity: 'warn',
          openid: latest.openid.toString('utf8'),
          metadata: {
            reason: 'token_expired',
            tokenId: latest.tokenId,
          },
        });
        return { type: 'expired', message: '验证链接已过期，请重新发送“测评”。' };
      }

      this.eventsLogger.logWeChatSession({
        eventType: 'session.error',
        severity: 'warn',
        openid: latest.openid.toString('utf8'),
        metadata: {
          reason: 'token_inactive',
          tokenId: latest.tokenId,
        },
      });
      return { type: 'invalid', message: '验证链接当前不可用，请重试。' };
    }

    const openidPlain = active.openid.toString('utf8');
    const existingCache = await this.cache.findByOpenIdHash(active.openidHash);

    if (existingCache && existingCache.revocationReason) {
      await this.audits.record({
        eventId: randomUUID(),
        eventType: 'session.locked',
        severity: 'warn',
        openid: active.openid,
        openidHash: active.openidHash,
        tokenId: active.tokenId,
        metadata: {
          reason: existingCache.revocationReason,
        },
        timestamp: now,
      });

      this.eventsLogger.logWeChatSession({
        eventType: 'session.locked',
        openid: openidPlain,
        metadata: { reason: existingCache.revocationReason },
        severity: 'warn',
      });

      return { type: 'locked', message: '该账号已被锁定，请联系人工处理。' };
    }

    const consumed = await this.tokens.consumeToken(tokenHash, now);
    if (!consumed) {
      this.eventsLogger.logWeChatSession({
        eventType: 'session.error',
        severity: 'warn',
        openid: openidPlain,
        metadata: {
          reason: 'token_race_consumed',
          tokenId: active.tokenId,
        },
      });
      return { type: 'consumed', message: '该验证链接已被使用，请重新发送“测评”。' };
    }

    const sessionExpiresAt = new Date(now.getTime() + CACHE_TTL_DAYS * 24 * 60 * 60 * 1000);
    const consentRequired = !existingCache || existingCache.expiresAt <= now;
    const redirectPath = redirectPathSchema.parse(active.redirectPath);

    await this.cache.upsert({
      openid: active.openid,
      openidHash: active.openidHash,
      verifiedAt: now,
      expiresAt: sessionExpiresAt,
      lastAccessedAt: now,
      revocationReason: null,
    });

    await this.audits.record({
      eventId: randomUUID(),
      eventType: 'token.consumed',
      severity: 'info',
      openid: active.openid,
      openidHash: active.openidHash,
      tokenId: active.tokenId,
      metadata: {
        deviceFingerprint: input.deviceFingerprint ?? undefined,
        redirectPath,
      },
      timestamp: now,
    });

    this.eventsLogger.logWeChatSession({
      eventType: 'token.consumed',
      openid: openidPlain,
      metadata: {
        redirectPath,
        consentRequired,
      },
    });

    return {
      type: 'success',
      sessionExpiresAt,
      redirectPath,
      consentRequired,
      openid: openidPlain,
      openidHash: active.openidHash,
    };
  }
}
