import { z } from 'zod';

export const submissionProfileSchema = z.object({
  anonymousCode: z.string().min(2).max(32),
  gender: z.enum(['male', 'female', 'other']),
  age: z.number().int().min(16).max(120),
  educationLevel: z.string().optional(),
  maritalStatus: z.string().optional(),
  contactInfo: z.string().max(128).optional(),
});

export const submitAssessmentSchema = z.object({
  instrumentVersion: z.string().optional(),
  responses: z.record(z.string(), z.number().int().min(1).max(5)),
  profile: submissionProfileSchema,
});

export type SubmissionProfileDto = z.infer<typeof submissionProfileSchema>;
export type SubmitAssessmentDto = z.infer<typeof submitAssessmentSchema>;

export class SubmissionResultDto {
  instrumentCode!: string;
  instrumentVersion!: string;
  rawScore!: number;
  standardScore?: number;
  severityLevel?: string;
  dimensionScores!: Record<string, number>;
  dimensionInterpretations!: Record<string, string>;
  algorithmVersion!: string;
}

export class SubmissionResponseDto {
  submissionId!: string;
  submittedAt!: Date;
  message!: string;
  result!: SubmissionResultDto;
}
