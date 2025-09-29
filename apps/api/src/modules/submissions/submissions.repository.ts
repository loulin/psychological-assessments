import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { PrismaService } from '../../database/prisma.service';
const responsesSchema = z.record(z.string(), z.number().int().min(1).max(5));

const createSubmissionSchema = z.object({
  participantId: z.string().min(1),
  instrumentCode: z.enum(['SAS', 'SDS', 'SCL90', 'MHC']),
  instrumentVersion: z.string().min(1),
  responses: responsesSchema,
  startedAt: z.date().optional(),
  submittedAt: z.date(),
  deliveryChannel: z.string().default('wechat_h5'),
  metadata: z.record(z.any()).optional(),
});

type CreateSubmissionInput = z.infer<typeof createSubmissionSchema>;

type SubmissionPayload = Prisma.AssessmentSubmissionGetPayload<{
  include: {
    participant: false;
    scoreReport: true;
  };
}>;

@Injectable()
export class SubmissionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createSubmission(input: CreateSubmissionInput): Promise<SubmissionPayload> {
    const payload = createSubmissionSchema.parse(input);

    const jsonResponses: Prisma.InputJsonValue = payload.responses as Prisma.InputJsonValue;
    const jsonMetadata: Prisma.InputJsonValue | undefined = payload.metadata
      ? (payload.metadata as Prisma.InputJsonValue)
      : undefined;

    return this.prisma.assessmentSubmission.create({
      data: {
        participantId: payload.participantId,
        instrumentCode: payload.instrumentCode,
        instrumentVersion: payload.instrumentVersion,
        responses: jsonResponses,
        startedAt: payload.startedAt ?? new Date(),
        submittedAt: payload.submittedAt,
        deliveryChannel: payload.deliveryChannel ?? 'wechat_h5',
        metadata: jsonMetadata,
      },
      include: {
        scoreReport: true,
      },
    });
  }

  async findByParticipantAndInstrument(
    participantId: string,
    instrumentCode: string
  ): Promise<SubmissionPayload | null> {
    return this.prisma.assessmentSubmission.findUnique({
      where: {
        participantId_instrumentCode: {
          participantId,
          instrumentCode,
        },
      },
      include: {
        scoreReport: true,
      },
    });
  }

  async findActiveByParticipant(participantId: string): Promise<SubmissionPayload[]> {
    return this.prisma.assessmentSubmission.findMany({
      where: {
        participantId,
        deletedAt: null,
      },
      include: {
        scoreReport: true,
      },
    });
  }

  async updateSubmission(
    id: string,
    data: {
      instrumentVersion: string;
      responses: Record<string, number>;
      metadata?: Record<string, unknown>;
    }
  ): Promise<SubmissionPayload> {
    const jsonResponses: Prisma.InputJsonValue = data.responses as Prisma.InputJsonValue;
    const jsonMetadata: Prisma.InputJsonValue | undefined = data.metadata
      ? (data.metadata as Prisma.InputJsonValue)
      : undefined;

    return this.prisma.assessmentSubmission.update({
      where: { id },
      data: {
        instrumentVersion: data.instrumentVersion,
        responses: jsonResponses,
        metadata: jsonMetadata,
        submittedAt: new Date(),
        deletedAt: null,
      },
      include: {
        scoreReport: true,
      },
    });
  }

  async markDeleted(id: string, deletedAt: Date = new Date()): Promise<void> {
    await this.prisma.assessmentSubmission.update({
      where: { id },
      data: {
        deletedAt,
      },
    });
  }
}
