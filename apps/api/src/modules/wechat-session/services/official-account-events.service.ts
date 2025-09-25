import { Buffer } from 'node:buffer';
import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { OPEN_ID_HASHER_TOKEN } from '@psych-assessments/config';
import { EventsLogger } from '../../../telemetry/events.logger';
import { messageTemplates } from '../templates/message-templates';
import { VerificationAuditRepository } from '../repositories/verification-audit.repository';
import { VerificationLinkService } from './verification-link.service';
import { VerificationTokenRepository } from '../repositories/verification-token.repository';

export interface WeChatEventPayload {
  ToUserName: string;
  FromUserName: string;
  MsgType: 'text' | 'event';
  Event?: 'subscribe';
  Content?: string | null;
  CreateTime: number;
}

export interface WeChatTextResponse {
  ToUserName: string;
  FromUserName: string;
  CreateTime: number;
  MsgType: 'text';
  Content: string;
}

export type OfficialAccountResponse = {
  status: 200 | 429;
  body: WeChatTextResponse;
};

@Injectable()
export class OfficialAccountEventsService {
  constructor(
    private readonly verificationLinks: VerificationLinkService,
    private readonly verificationTokens: VerificationTokenRepository,
    private readonly audits: VerificationAuditRepository,
    private readonly eventsLogger: EventsLogger,
    @Inject(OPEN_ID_HASHER_TOKEN)
    private readonly hashOpenId: (openid: string) => string
  ) {}

  async handleEvent(payload: WeChatEventPayload): Promise<OfficialAccountResponse> {
    if (payload.MsgType === 'event' && payload.Event === 'subscribe') {
      return this.respond(payload, messageTemplates.subscribeGreeting());
    }

    if (payload.MsgType === 'text') {
      const keyword = (payload.Content ?? '').trim();
      if (keyword === '测评') {
        return this.handleKeywordRequest(payload);
      }

      await this.recordUnknownKeyword(payload, keyword);
      return this.respond(payload, messageTemplates.keywordUnknown());
    }

    return this.respond(payload, messageTemplates.serviceUnavailable());
  }

  private async handleKeywordRequest(
    payload: WeChatEventPayload
  ): Promise<OfficialAccountResponse> {
    const now = new Date();
    const openid = payload.FromUserName;
    const openidHash = this.hashOpenId(openid);
    const activeToken = await this.verificationTokens.findActiveByOpenIdHash(openidHash, now);

    if (activeToken) {
      const retryInMinutes = Math.max(
        1,
        Math.ceil((activeToken.expiresAt.getTime() - now.getTime()) / 60000)
      );

      await this.audits.record({
        eventId: randomUUID(),
        eventType: 'session.error',
        severity: 'info',
        openid: activeToken.openid,
        openidHash,
        tokenId: activeToken.tokenId,
        metadata: {
          reason: 'throttled',
          retryInMinutes,
        },
        timestamp: now,
      });

      this.eventsLogger.logWeChatSession({
        eventType: 'session.error',
        openid,
        severity: 'info',
        metadata: {
          reason: 'throttled',
          retryInMinutes,
        },
      });

      return this.respond(payload, messageTemplates.keywordThrottled({ retryInMinutes }), 429);
    }

    const link = await this.verificationLinks.generateLink({
      openid,
      channel: 'keyword',
      redirectPath: '/',
    });

    const content = messageTemplates.keywordLinkIssued({
      link: link.redirectUrl,
      expiresInMinutes: 10,
    });

    return this.respond(payload, content);
  }

  private respond(
    payload: WeChatEventPayload,
    content: string,
    status: 200 | 429 = 200
  ): OfficialAccountResponse {
    return {
      status,
      body: {
        ToUserName: payload.FromUserName,
        FromUserName: payload.ToUserName,
        CreateTime: Math.floor(Date.now() / 1000),
        MsgType: 'text',
        Content: content,
      },
    };
  }

  private async recordUnknownKeyword(payload: WeChatEventPayload, keyword: string): Promise<void> {
    const now = new Date();
    await this.audits.record({
      eventId: randomUUID(),
      eventType: 'session.error',
      severity: 'info',
      openid: Buffer.from(payload.FromUserName, 'utf8'),
      openidHash: this.hashOpenId(payload.FromUserName),
      metadata: {
        reason: 'unknown_keyword',
        keyword,
      },
      timestamp: now,
    });

    this.eventsLogger.logWeChatSession({
      eventType: 'session.error',
      openid: payload.FromUserName,
      metadata: {
        reason: 'unknown_keyword',
        keyword,
      },
    });
  }
}
