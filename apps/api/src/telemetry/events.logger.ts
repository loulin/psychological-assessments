import { Injectable, Logger, Optional } from '@nestjs/common';
import {
  SessionPrivacyPolicy,
  type SessionAuditEvent,
  type SanitizedSessionAuditEvent
} from '../modules/wechat-session/policies/session-privacy.policy';

interface ConsentLog {
  openidHash: string;
  consentVersion: string;
}

interface ScoreLog {
  submissionId: string;
  instrumentCode: string;
  severityLevel?: string;
  rawScore: number;
  standardScore?: number;
}

interface RetentionLog {
  deletedSubmissions: number;
  deletedScores: number;
  cutoff: string;
}

@Injectable()
export class EventsLogger {
  private readonly logger = new Logger('telemetry');

  constructor(@Optional() private readonly sessionPolicy?: SessionPrivacyPolicy) {}

  logConsent(payload: ConsentLog): void {
    this.logger.log(JSON.stringify({ type: 'consent', ...payload }));
  }

  logScore(payload: ScoreLog): void {
    this.logger.log(JSON.stringify({ type: 'score', ...payload }));
  }

  logRetention(payload: RetentionLog): void {
    this.logger.log(JSON.stringify({ type: 'retention', ...payload }));
  }

  logWeChatSession(event: SessionAuditEvent): void {
    if (!this.sessionPolicy) {
      this.logger.warn(
        JSON.stringify({
          type: 'wechat-session',
          eventType: event.eventType,
          severity: event.severity ?? 'info',
          reason: 'privacy_policy_not_configured'
        })
      );
      return;
    }

    const sanitized: SanitizedSessionAuditEvent = this.sessionPolicy.sanitize(event);
    const payload: Record<string, unknown> = {
      type: 'wechat-session',
      eventType: sanitized.eventType,
      severity: sanitized.severity
    };

    if (sanitized.openidHash) {
      payload.openidHash = sanitized.openidHash;
    }

    if (sanitized.metadata) {
      payload.metadata = sanitized.metadata;
    }

    this.logger.log(JSON.stringify(payload));
  }
}
