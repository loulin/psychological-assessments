export interface ScoreRequest {
  instrumentVersion: string;
  responses: Record<string, number>;
}

export type SeverityLevel = 'normal' | 'mild' | 'moderate' | 'severe';

import type { InstrumentCode } from './config-loader';

export interface ScoreResult {
  instrumentCode: InstrumentCode;
  instrumentVersion: string;
  rawScore: number;
  standardScore?: number;
  dimensionScores: Record<string, number>;
  severityLevel?: SeverityLevel;
  algorithmVersion: string;
  dimensionInterpretations: Record<string, string>;
}
