import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import type { ScoreResult } from '@psych-assessments/scoring';
import { PrismaService } from '../../database/prisma.service';

const createScoreSchema = z.object({
  submissionId: z.string().min(1),
  instrumentCode: z.enum(['SAS', 'SDS', 'SCL90', 'MHC']),
  instrumentVersion: z.string().min(1),
  algorithmVersion: z.string().min(1),
  rawScore: z.number(),
  standardScore: z.number().optional(),
  dimensionScores: z.record(z.string(), z.number()),
  interpretations: z.record(z.string(), z.string()).optional(),
  severityLevel: z.enum(['normal', 'mild', 'moderate', 'severe']).optional(),
  scoredAt: z.date().default(() => new Date()),
  scoredBy: z.string().default('automated-script'),
});

type CreateScoreInput = z.infer<typeof createScoreSchema>;

type ScoreReportPayload = Prisma.ScoreReportGetPayload<Record<string, never>>;

@Injectable()
export class ScoresRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createScoreReport(input: CreateScoreInput): Promise<ScoreReportPayload> {
    const payload = createScoreSchema.parse(input);

    return this.prisma.scoreReport.create({
      data: {
        submissionId: payload.submissionId,
        rawScore: payload.rawScore,
        standardScore: payload.standardScore,
        dimensionScores: payload.dimensionScores,
        interpretations: payload.interpretations,
        severityLevel: payload.severityLevel,
        algorithmCode: payload.instrumentCode,
        algorithmVersion: payload.algorithmVersion,
        scoredAt: payload.scoredAt,
        scoredBy: payload.scoredBy,
      },
    });
  }

  async upsertScoreFromResult(
    submissionId: string,
    result: ScoreResult,
    scoredBy: string = 'automated-script'
  ): Promise<ScoreReportPayload> {
    const data: Prisma.ScoreReportUncheckedCreateInput = {
      submissionId,
      rawScore: result.rawScore,
      standardScore: result.standardScore,
      dimensionScores: result.dimensionScores,
      interpretations: result.dimensionInterpretations,
      severityLevel: result.severityLevel,
      algorithmCode: result.instrumentCode,
      algorithmVersion: result.algorithmVersion,
      scoredAt: new Date(),
      scoredBy,
    };

    return this.prisma.scoreReport.upsert({
      where: { submissionId },
      create: data,
      update: {
        ...data,
        interpretations: result.dimensionInterpretations,
        scoredAt: new Date(),
        scoredBy,
      },
    });
  }

  async findBySubmissionId(submissionId: string): Promise<ScoreReportPayload | null> {
    return this.prisma.scoreReport.findUnique({
      where: { submissionId },
    });
  }
}
