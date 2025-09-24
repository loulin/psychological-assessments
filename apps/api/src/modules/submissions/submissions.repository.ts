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
    scoreReport: boolean;
  };
}>;

@Injectable()
export class SubmissionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createSubmission(input: CreateSubmissionInput): Promise<SubmissionPayload> {
    const payload = createSubmissionSchema.parse(input);

    return this.prisma.assessmentSubmission.create({
      data: {
        participantId: payload.participantId,
        instrumentCode: payload.instrumentCode,
        instrumentVersion: payload.instrumentVersion,
        responses: payload.responses,
        startedAt: payload.startedAt ?? new Date(),
        submittedAt: payload.submittedAt,
        deliveryChannel: payload.deliveryChannel ?? 'wechat_h5',
        metadata: payload.metadata,
      },
      include: {
        scoreReport: true,
      },
    });
  }

  async findByParticipantId(participantId: string): Promise<SubmissionPayload | null> {
    return this.prisma.assessmentSubmission.findUnique({
      where: { participantId },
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
