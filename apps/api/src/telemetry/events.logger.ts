import { Injectable, Logger, Optional } from '@nestjs/common';
import { InjectMetric } from '@willsoto/nestjs-prometheus';
import type { Counter } from 'prom-client';
import {
  SessionPrivacyPolicy,
  type SanitizedSessionAuditEvent,
  type SessionAuditEvent,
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

  constructor(
    @Optional() private readonly sessionPolicy?: SessionPrivacyPolicy,
    @Optional()
    @InjectMetric('wechat_session_tokens_generated_total')
    private readonly sessionTokenGeneratedCounter?: Counter<string>,
    @Optional()
    @InjectMetric('wechat_session_consume_outcome_total')
    private readonly sessionConsumeOutcomeCounter?: Counter<string>,
    @Optional()
    @InjectMetric('wechat_session_status_outcome_total')
    private readonly sessionStatusOutcomeCounter?: Counter<string>,
    @Optional()
    @InjectMetric('wechat_session_errors_total')
    private readonly sessionErrorsCounter?: Counter<string>
  ) {}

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
          reason: 'privacy_policy_not_configured',
        })
      );
      return;
    }

    const sanitized = this.sessionPolicy.sanitize(event);
    this.trackSessionMetrics(sanitized);

    const payload: Record<string, unknown> = {
      type: 'wechat-session',
      eventType: sanitized.eventType,
      severity: sanitized.severity,
    };

    if (sanitized.openidHash) {
      payload.openidHash = sanitized.openidHash;
    }

    if (sanitized.metadata) {
      payload.metadata = sanitized.metadata;
    }

    this.logger.log(JSON.stringify(payload));
  }

  private trackSessionMetrics(event: SanitizedSessionAuditEvent): void {
    const metadata = (event.metadata ?? {}) as Record<string, unknown>;

    if (event.eventType === 'token.generated' && this.sessionTokenGeneratedCounter) {
      const channel = typeof metadata.channel === 'string' ? metadata.channel : 'unknown';
      this.sessionTokenGeneratedCounter.inc({ channel });
    }

    if (this.sessionConsumeOutcomeCounter) {
      const outcome = this.mapConsumeOutcome(event, metadata);
      if (outcome) {
        this.sessionConsumeOutcomeCounter.inc({ outcome });
      }
    }

    if (this.sessionStatusOutcomeCounter) {
      const statusOutcome = this.mapStatusOutcome(event, metadata);
      if (statusOutcome) {
        this.sessionStatusOutcomeCounter.inc({ outcome: statusOutcome });
      }
    }

    if (
      this.sessionErrorsCounter &&
      (event.severity === 'warn' || event.severity === 'error')
    ) {
      const reason = typeof metadata.reason === 'string' ? metadata.reason : 'unknown';
      this.sessionErrorsCounter.inc({ reason });
    }
  }

  private mapConsumeOutcome(
    event: SanitizedSessionAuditEvent,
    metadata: Record<string, unknown>
  ): string | null {
    switch (event.eventType) {
      case 'token.consumed':
        return 'success';
      case 'token.expired':
        return 'expired';
      case 'session.locked':
        return 'locked';
      case 'session.error': {
        const reason = typeof metadata.reason === 'string' ? metadata.reason : 'unknown';
        if (reason.includes('consumed')) {
          return 'consumed';
        }
        if (reason === 'token_not_found' || reason === 'token_inactive') {
          return 'invalid';
        }
        if (reason === 'throttled') {
          return 'throttled';
        }
        if (reason === 'token_expired') {
          return 'expired';
        }
        return null;
      }
      default:
        return null;
    }
  }

  private mapStatusOutcome(
    event: SanitizedSessionAuditEvent,
    metadata: Record<string, unknown>
  ): string | null {
    switch (event.eventType) {
      case 'cache.hit':
        return 'hit';
      case 'cache.miss':
        return 'miss';
      case 'cache.revoked':
        return 'revoked';
      case 'token.expired':
        return 'expired';
      case 'session.error': {
        const reason = typeof metadata.reason === 'string' ? metadata.reason : 'unknown';
        return reason;
      }
      default:
        return null;
    }
  }
}
