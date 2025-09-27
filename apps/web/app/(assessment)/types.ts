export interface SubmissionResultSummary {
  instrumentCode: string;
  instrumentVersion: string;
  rawScore: number;
  standardScore?: number;
  severityLevel?: string;
  dimensionScores: Record<string, number>;
  dimensionInterpretations: Record<string, string>;
  algorithmVersion: string;
}

export interface SubmissionResponsePayload {
  submissionId: string;
  submittedAt: string;
  message: string;
  result?: SubmissionResultSummary;
}
