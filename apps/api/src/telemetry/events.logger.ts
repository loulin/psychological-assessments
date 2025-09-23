import { Injectable, Logger } from '@nestjs/common';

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

  logConsent(payload: ConsentLog): void {
    this.logger.log(JSON.stringify({ type: 'consent', ...payload }));
  }

  logScore(payload: ScoreLog): void {
    this.logger.log(JSON.stringify({ type: 'score', ...payload }));
  }

  logRetention(payload: RetentionLog): void {
    this.logger.log(JSON.stringify({ type: 'retention', ...payload }));
  }
}
