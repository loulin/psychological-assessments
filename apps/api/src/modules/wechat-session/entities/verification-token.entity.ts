import { Buffer } from 'node:buffer';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';

export const verificationChannelSchema = z.enum(['keyword', 'subscribe']);

export const redirectPathSchema = z
  .string()
  .min(1, 'redirectPath is required')
  .refine((value) => value.startsWith('/'), 'redirectPath must start with "/"');

export const verificationTokenRecordSchema = z.object({
  tokenId: z.string().uuid({ message: 'tokenId must be a UUID' }),
  tokenHash: z.string().min(32, 'tokenHash must be a SHA-256 hex digest'),
  openid: z.instanceof(Buffer, { message: 'openid must be encrypted bytes' }),
  openidHash: z.string().min(32, 'openidHash must be present'),
  expiresAt: z.date(),
  consumedAt: z.date().nullable().default(null),
  channel: verificationChannelSchema,
  redirectPath: redirectPathSchema,
  deviceFingerprint: z.string().min(1).nullable().optional(),
  createdAt: z.date().default(() => new Date()),
  updatedAt: z.date().default(() => new Date()),
});

export type VerificationTokenRecord = z.infer<typeof verificationTokenRecordSchema>;

export const verificationTokenDocumentSchema = verificationTokenRecordSchema.extend({
  id: z.string().min(1),
});

export type VerificationTokenDocument = z.infer<typeof verificationTokenDocumentSchema>;

export function parseVerificationToken(
  input: Prisma.VerificationToken | Prisma.VerificationTokenUncheckedCreateInput
): VerificationTokenRecord {
  return verificationTokenRecordSchema.parse({
    tokenId: input.tokenId,
    tokenHash: input.tokenHash,
    openid: input.openid as unknown as Buffer,
    openidHash: input.openidHash,
    expiresAt: input.expiresAt,
    consumedAt: 'consumedAt' in input ? input.consumedAt ?? null : null,
    channel: input.channel as z.infer<typeof verificationChannelSchema>,
    redirectPath: input.redirectPath,
    deviceFingerprint: input.deviceFingerprint ?? undefined,
    createdAt: 'createdAt' in input ? (input as Prisma.VerificationToken).createdAt : new Date(),
    updatedAt: 'updatedAt' in input ? (input as Prisma.VerificationToken).updatedAt : new Date(),
  });
}
