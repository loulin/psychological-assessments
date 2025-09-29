import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { PrismaService } from '../../database/prisma.service';
import { OPEN_ID_HASHER_TOKEN } from '@psych-assessments/config';

const createParticipantSchema = z.object({
  openid: z.instanceof(Buffer),
  openidHash: z.string().length(64),
  anonymousCode: z.string().min(2).max(32),
  gender: z.enum(['male', 'female', 'other']),
  age: z.number().int().min(16).max(120),
  educationLevel: z.string().optional(),
  maritalStatus: z.string().optional(),
  contactInfo: z.string().max(128).optional(),
  consentVersion: z.string().min(1),
  consentedAt: z.date(),
});

type CreateParticipantInput = z.infer<typeof createParticipantSchema>;

type ParticipantProfilePayload = Prisma.ParticipantProfileGetPayload<Record<string, never>>;

@Injectable()
export class ParticipantsRepository {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(OPEN_ID_HASHER_TOKEN)
    private readonly hashOpenId: (openid: string) => string
  ) {}

  async createParticipant(input: CreateParticipantInput): Promise<ParticipantProfilePayload> {
    const parsed = createParticipantSchema.parse(input);

    return this.prisma.participantProfile.create({
      data: {
        openid: parsed.openid,
        openidHash: parsed.openidHash,
        anonymousCode: parsed.anonymousCode,
        gender: parsed.gender,
        age: parsed.age,
        educationLevel: parsed.educationLevel,
        maritalStatus: parsed.maritalStatus,
        contactInfo: parsed.contactInfo,
        consentVersion: parsed.consentVersion,
        consentedAt: parsed.consentedAt,
      },
    });
  }

  async findByOpenIdHash(openidHash: string): Promise<ParticipantProfilePayload | null> {
    return this.prisma.participantProfile.findUnique({
      where: { openidHash },
    });
  }

  async updateParticipant(
    id: string,
    data: Partial<Omit<CreateParticipantInput, 'openid' | 'openidHash'>>
  ): Promise<ParticipantProfilePayload> {
    const payload: Prisma.ParticipantProfileUpdateInput = {};

    if (data.anonymousCode !== undefined) {
      payload.anonymousCode = data.anonymousCode;
    }
    if (data.gender !== undefined) {
      payload.gender = data.gender;
    }
    if (data.age !== undefined) {
      payload.age = data.age;
    }
    if (data.educationLevel !== undefined) {
      payload.educationLevel = data.educationLevel;
    }
    if (data.maritalStatus !== undefined) {
      payload.maritalStatus = data.maritalStatus;
    }
    if (data.contactInfo !== undefined) {
      payload.contactInfo = data.contactInfo;
    }
    if (data.consentVersion !== undefined) {
      payload.consentVersion = data.consentVersion;
    }
    if (data.consentedAt !== undefined) {
      payload.consentedAt = data.consentedAt;
    }

    payload.updatedAt = new Date();

    return this.prisma.participantProfile.update({
      where: { id },
      data: payload,
    });
  }

  generateOpenIdHash(openid: string): string {
    return this.hashOpenId(openid);
  }
}
