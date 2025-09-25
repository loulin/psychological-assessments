import { Buffer } from 'node:buffer';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { OPEN_ID_HASHER_TOKEN } from '@psych-assessments/config';
import { EventsLogger } from '../../../telemetry/events.logger';
import { wechatSessionConfig } from '../config/wechat-session.config';
import { redirectPathSchema } from '../entities/verification-token.entity';
import { VerificationAuditRepository } from '../repositories/verification-audit.repository';
import { VerificationTokenRepository } from '../repositories/verification-token.repository';

export interface VerificationLinkResult {
  token: string;
  tokenId: string;
  expiresAt: Date;
  redirectUrl: string;
  redirectPath: string;
}

export interface GenerateVerificationLinkOptions {
  openid: string;
  channel: 'keyword' | 'subscribe';
  redirectPath?: string;
  deviceFingerprint?: string | null;
}

const TOKEN_TTL_MINUTES = 10;

@Injectable()
export class VerificationLinkService {
  constructor(
    private readonly verificationTokens: VerificationTokenRepository,
    private readonly audits: VerificationAuditRepository,
    private readonly eventsLogger: EventsLogger,
    @Inject(OPEN_ID_HASHER_TOKEN)
    private readonly hashOpenId: (openid: string) => string,
    @Inject(wechatSessionConfig.KEY)
    private readonly config: ConfigType<typeof wechatSessionConfig>
  ) {}

  async generateLink(options: GenerateVerificationLinkOptions): Promise<VerificationLinkResult> {
    const now = new Date();
    const token = this.generateTokenValue();
    const tokenId = randomUUID();
    const tokenHash = this.hashToken(token);
    const openidHash = this.hashOpenId(options.openid);
    const openidBuffer = Buffer.from(options.openid, 'utf8');
    const redirectPath = redirectPathSchema.parse(options.redirectPath ?? '/');
    const expiresAt = new Date(now.getTime() + TOKEN_TTL_MINUTES * 60 * 1000);

    await this.verificationTokens.create({
      tokenId,
      tokenHash,
      openid: openidBuffer,
      openidHash,
      channel: options.channel,
      redirectPath,
      deviceFingerprint: options.deviceFingerprint,
      expiresAt,
      now,
    });

    await this.audits.record({
      eventId: randomUUID(),
      eventType: 'token.generated',
      severity: 'info',
      openid: openidBuffer,
      openidHash,
      tokenId,
      metadata: {
        channel: options.channel,
        ttlSeconds: TOKEN_TTL_MINUTES * 60,
        redirectPath,
      },
      timestamp: now,
    });

    this.eventsLogger.logWeChatSession({
      eventType: 'token.generated',
      openid: options.openid,
      metadata: {
        channel: options.channel,
        ttlSeconds: TOKEN_TTL_MINUTES * 60,
        redirectPath,
      },
    });

    const redirectUrl = `${this.config.sessionRedirectBase}?token=${encodeURIComponent(token)}`;

    return {
      token,
      tokenId,
      expiresAt,
      redirectUrl,
      redirectPath,
    };
  }

  private generateTokenValue(): string {
    return randomBytes(24).toString('base64url');
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
