import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { PrismaService } from '../../database/prisma.service';

const createAuditSchema = z.object({
  executedAt: z.date().default(() => new Date()),
  executedBy: z.string().min(1),
  rangeStart: z.date(),
  rangeEnd: z.date(),
  recordCount: z.number().int().nonnegative(),
  outputPaths: z.array(z.string().min(1)).nonempty(),
  checksum: z.string().min(1),
  notes: z.string().optional(),
});

type CreateAuditInput = z.infer<typeof createAuditSchema>;

type ExportAuditPayload = Prisma.ExportAuditLogGetPayload<Record<string, never>>;

@Injectable()
export class ExportAuditRepository {
  constructor(private readonly prisma: PrismaService) {}

  async logExport(input: CreateAuditInput): Promise<ExportAuditPayload> {
    const payload = createAuditSchema.parse(input);

    return this.prisma.exportAuditLog.create({
      data: {
        executedAt: payload.executedAt,
        executedBy: payload.executedBy,
        rangeStart: payload.rangeStart,
        rangeEnd: payload.rangeEnd,
        recordCount: payload.recordCount,
        outputPaths: payload.outputPaths,
        checksum: payload.checksum,
        notes: payload.notes,
      },
    });
  }

  async findRecent(limit = 10): Promise<ExportAuditPayload[]> {
    return this.prisma.exportAuditLog.findMany({
      orderBy: { executedAt: 'desc' },
      take: limit,
    });
  }
}
