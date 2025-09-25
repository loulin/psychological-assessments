import { Buffer } from 'node:buffer';
import type { IdentityCache, Prisma } from '@prisma/client';
import { z } from 'zod';

export const identityCacheRecordSchema = z.object({
  openid: z.instanceof(Buffer, { message: 'openid must be encrypted bytes' }),
  openidHash: z.string().min(32, 'openidHash is required'),
  verifiedAt: z.date(),
  expiresAt: z.date(),
  lastAccessedAt: z.date().nullable().default(null),
  revocationReason: z.string().min(1).nullable().default(null),
  createdAt: z.date().default(() => new Date()),
  updatedAt: z.date().default(() => new Date()),
});

export type IdentityCacheRecord = z.infer<typeof identityCacheRecordSchema>;

export const identityCacheDocumentSchema = identityCacheRecordSchema.extend({
  id: z.string().min(1),
});

export type IdentityCacheDocument = z.infer<typeof identityCacheDocumentSchema>;

type IdentityCacheInput = IdentityCache | Prisma.IdentityCacheUncheckedCreateInput;

export function parseIdentityCache(input: IdentityCacheInput): IdentityCacheRecord {
  return identityCacheRecordSchema.parse({
    openid: input.openid as unknown as Buffer,
    openidHash: input.openidHash,
    verifiedAt: input.verifiedAt,
    expiresAt: input.expiresAt,
    lastAccessedAt: 'lastAccessedAt' in input ? (input.lastAccessedAt ?? null) : null,
    revocationReason: 'revocationReason' in input ? (input.revocationReason ?? null) : null,
    createdAt: 'createdAt' in input ? (input as IdentityCache).createdAt : new Date(),
    updatedAt: 'updatedAt' in input ? (input as IdentityCache).updatedAt : new Date(),
  });
}
