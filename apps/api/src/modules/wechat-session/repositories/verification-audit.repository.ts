import { Buffer } from 'node:buffer';
import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import {
  verificationAuditRecordSchema,
  type VerificationAuditRecord,
} from '../entities/verification-audit.entity';

export interface CreateVerificationAuditInput {
  eventId: string;
  eventType: VerificationAuditRecord['eventType'];
  severity?: VerificationAuditRecord['severity'];
  openid?: Buffer;
  openidHash?: string;
  tokenId?: string;
  metadata?: Record<string, unknown>;
  timestamp?: Date;
}

@Injectable()
export class VerificationAuditRepository {
  private readonly logger = new Logger(VerificationAuditRepository.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(input: CreateVerificationAuditInput): Promise<void> {
    const payload: Prisma.VerificationAuditUncheckedCreateInput = {
      eventId: input.eventId,
      eventType: input.eventType,
      severity: input.severity ?? 'info',
      openid: input.openid ?? null,
      openidHash: input.openidHash ?? null,
      tokenId: input.tokenId ?? null,
      metadata: input.metadata ? (input.metadata as Prisma.InputJsonValue) : null,
      timestamp: input.timestamp ?? new Date(),
      createdAt: new Date(),
    };

    const parsed = verificationAuditRecordSchema.parse({
      eventId: payload.eventId,
      eventType: payload.eventType as VerificationAuditRecord['eventType'],
      severity: payload.severity as VerificationAuditRecord['severity'],
      openid: payload.openid ?? undefined,
      openidHash: payload.openidHash ?? undefined,
      tokenId: payload.tokenId ?? undefined,
      metadata: payload.metadata ?? undefined,
      timestamp: payload.timestamp,
      createdAt: payload.createdAt,
    });

    try {
      await this.prisma.verificationAudit.create({ data: payload });
    } catch (error) {
      this.logger.warn(`Failed to record verification audit ${parsed.eventType}: ${String(error)}`);
    }
  }

  async findRecentByOpenIdHash(
    openidHash: string,
    limit = 20
  ): Promise<VerificationAuditRecord[]> {
    const docs = await this.prisma.verificationAudit.findMany({
      where: { openidHash },
      orderBy: { timestamp: 'desc' },
      take: limit,
    });

    return docs.map((doc) =>
      verificationAuditRecordSchema.parse({
        eventId: doc.eventId,
        eventType: doc.eventType as VerificationAuditRecord['eventType'],
        severity: doc.severity as VerificationAuditRecord['severity'],
        openid: doc.openid ? (doc.openid as Buffer) : undefined,
        openidHash: doc.openidHash ?? undefined,
        tokenId: doc.tokenId ?? undefined,
        metadata: doc.metadata ?? undefined,
        timestamp: doc.timestamp,
        createdAt: doc.createdAt,
      })
    );
  }
}
