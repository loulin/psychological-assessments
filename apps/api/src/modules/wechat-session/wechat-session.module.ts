import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from '../../database/database.module';
import { EventsLogger } from '../../telemetry/events.logger';
import { wechatSessionConfig } from './config/wechat-session.config';
import { SessionPrivacyPolicy } from './policies/session-privacy.policy';
import { IdentityCacheRepository } from './repositories/identity-cache.repository';
import { VerificationAuditRepository } from './repositories/verification-audit.repository';
import { VerificationTokenRepository } from './repositories/verification-token.repository';
import { OfficialAccountController } from './controllers/official-account.controller';
import { SessionConsumeController } from './controllers/session-consume.controller';
import { SessionStatusController } from './controllers/session-status.controller';
import { WechatSignatureService } from './services/wechat-signature.service';
import { VerificationLinkService } from './services/verification-link.service';
import { SessionConsumeService } from './services/session-consume.service';
import { SessionStatusService } from './services/session-status.service';
import { OfficialAccountEventsService } from './services/official-account-events.service';
import { OPEN_ID_HASHER_TOKEN } from '@psych-assessments/config';
import { EnsureWechatSessionIndexesProvider } from './indexes/ensure-indexes.provider';

@Module({
  imports: [ConfigModule.forFeature(wechatSessionConfig), DatabaseModule],
  controllers: [OfficialAccountController, SessionConsumeController, SessionStatusController],
  providers: [
    VerificationTokenRepository,
    IdentityCacheRepository,
    VerificationAuditRepository,
    VerificationLinkService,
    SessionConsumeService,
    SessionStatusService,
    OfficialAccountEventsService,
    WechatSignatureService,
    EventsLogger,
    EnsureWechatSessionIndexesProvider,
    {
      provide: SessionPrivacyPolicy,
      useFactory: (hashOpenId: (openid: string) => string) => new SessionPrivacyPolicy(hashOpenId),
      inject: [OPEN_ID_HASHER_TOKEN],
    },
  ],
})
export class WechatSessionModule {}
