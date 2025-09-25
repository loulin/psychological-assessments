import { Buffer } from 'node:buffer';
import type { Prisma, VerificationAudit } from '@prisma/client';
import { z } from 'zod';

export const verificationAuditEventSchema = z.enum([
  'token.generated',
  'token.expired',
  'token.consumed',
  'cache.hit',
  'cache.miss',
  'cache.revoked',
  'session.locked',
  'session.error',
]);

export const verificationAuditSeveritySchema = z.enum(['info', 'warn', 'error']);

export const verificationAuditRecordSchema = z.object({
  eventId: z.string().uuid({ message: 'eventId must be a UUID' }),
  eventType: verificationAuditEventSchema,
  severity: verificationAuditSeveritySchema.default('info'),
  openid: z.instanceof(Buffer).optional(),
  openidHash: z.string().min(16).optional(),
  tokenId: z.string().uuid().optional(),
  metadata: z.record(z.any()).optional(),
  timestamp: z.date().default(() => new Date()),
  createdAt: z.date().default(() => new Date()),
});

export type VerificationAuditRecord = z.infer<typeof verificationAuditRecordSchema>;

export const verificationAuditDocumentSchema = verificationAuditRecordSchema.extend({
  id: z.string().min(1),
});

export type VerificationAuditDocument = z.infer<typeof verificationAuditDocumentSchema>;

type VerificationAuditInput = VerificationAudit | Prisma.VerificationAuditUncheckedCreateInput;

export function parseVerificationAudit(input: VerificationAuditInput): VerificationAuditRecord {
  return verificationAuditRecordSchema.parse({
    eventId: input.eventId,
    eventType: input.eventType as z.infer<typeof verificationAuditEventSchema>,
    severity: (input as VerificationAudit).severity ?? 'info',
    openid: input.openid ? (input.openid as unknown as Buffer) : undefined,
    openidHash: input.openidHash ?? undefined,
    tokenId: input.tokenId ?? undefined,
    metadata: input.metadata ?? undefined,
    timestamp: input.timestamp ?? new Date(),
    createdAt: 'createdAt' in input ? (input as VerificationAudit).createdAt : new Date(),
  });
}
