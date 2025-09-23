export interface ScoreRequest {
  instrumentVersion: string;
  responses: Record<string, number>;
}

export type SeverityLevel = 'normal' | 'mild' | 'moderate' | 'severe';

export interface ScoreResult {
  instrumentCode: 'SAS' | 'SDS' | 'SCL90';
  instrumentVersion: string;
  rawScore: number;
  standardScore?: number;
  dimensionScores: Record<string, number>;
  severityLevel?: SeverityLevel;
  algorithmVersion: string;
}
