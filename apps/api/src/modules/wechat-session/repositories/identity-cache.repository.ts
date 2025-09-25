import { Buffer } from 'node:buffer';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import {
  identityCacheRecordSchema,
  type IdentityCacheRecord,
} from '../entities/identity-cache.entity';

export interface UpsertIdentityCacheInput {
  openid: Buffer;
  openidHash: string;
  verifiedAt: Date;
  expiresAt: Date;
  lastAccessedAt?: Date | null;
  revocationReason?: string | null;
}

function ensureBuffer(value: unknown, field: string): Buffer {
  if (Buffer.isBuffer(value)) {
    return value;
  }

  if (value instanceof Uint8Array) {
    return Buffer.from(value);
  }

  if (typeof value === 'string') {
    try {
      return Buffer.from(value, 'base64');
    } catch {
      throw new Error(`${field} must be encrypted bytes`);
    }
  }

  throw new Error(`${field} must be encrypted bytes`);
}

@Injectable()
export class IdentityCacheRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByOpenIdHash(openidHash: string): Promise<IdentityCacheRecord | null> {
    const doc = await this.prisma.identityCache.findUnique({
      where: { openidHash },
    });

    if (!doc) {
      return null;
    }

    return identityCacheRecordSchema.parse({
      openid: ensureBuffer(doc.openid, 'openid'),
      openidHash: doc.openidHash,
      verifiedAt: doc.verifiedAt,
      expiresAt: doc.expiresAt,
      lastAccessedAt: doc.lastAccessedAt,
      revocationReason: doc.revocationReason,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    });
  }

  async upsert(input: UpsertIdentityCacheInput): Promise<IdentityCacheRecord> {
    const now = new Date();

    const payload: Prisma.IdentityCacheUpsertArgs['create'] = {
      openid: input.openid,
      openidHash: input.openidHash,
      verifiedAt: input.verifiedAt,
      expiresAt: input.expiresAt,
      lastAccessedAt: input.lastAccessedAt ?? input.verifiedAt,
      revocationReason: input.revocationReason ?? null,
      createdAt: now,
      updatedAt: now,
    };

    const doc = await this.prisma.identityCache.upsert({
      where: { openidHash: input.openidHash },
      create: payload,
      update: {
        openid: input.openid,
        verifiedAt: input.verifiedAt,
        expiresAt: input.expiresAt,
        lastAccessedAt: input.lastAccessedAt ?? new Date(),
        revocationReason: input.revocationReason ?? null,
        updatedAt: now,
      },
    });

    return identityCacheRecordSchema.parse({
      openid: ensureBuffer(doc.openid, 'openid'),
      openidHash: doc.openidHash,
      verifiedAt: doc.verifiedAt,
      expiresAt: doc.expiresAt,
      lastAccessedAt: doc.lastAccessedAt,
      revocationReason: doc.revocationReason,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    });
  }

  async touch(openidHash: string, accessedAt: Date = new Date()): Promise<void> {
    await this.prisma.identityCache.updateMany({
      where: { openidHash },
      data: {
        lastAccessedAt: accessedAt,
        updatedAt: accessedAt,
      },
    });
  }

  async revoke(openidHash: string, reason: string, reference: Date = new Date()): Promise<void> {
    await this.prisma.identityCache.updateMany({
      where: { openidHash },
      data: {
        revocationReason: reason,
        updatedAt: reference,
      },
    });
  }

  async deleteExpired(before: Date): Promise<number> {
    const result = await this.prisma.identityCache.deleteMany({
      where: {
        expiresAt: {
          lt: before,
        },
      },
    });

    return result.count;
  }
}
