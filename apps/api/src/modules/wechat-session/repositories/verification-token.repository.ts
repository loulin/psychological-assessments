import { Buffer } from 'node:buffer';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import {
  redirectPathSchema,
  verificationTokenRecordSchema,
  type VerificationTokenRecord,
} from '../entities/verification-token.entity';

export interface CreateVerificationTokenInput {
  tokenId: string;
  tokenHash: string;
  openid: Buffer;
  openidHash: string;
  channel: 'keyword' | 'subscribe';
  redirectPath: string;
  deviceFingerprint?: string | null;
  expiresAt: Date;
  now?: Date;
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
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`${field} must be encrypted bytes (${detail})`);
    }
  }

  throw new Error(`${field} must be encrypted bytes`);
}

@Injectable()
export class VerificationTokenRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateVerificationTokenInput): Promise<VerificationTokenRecord> {
    const now = input.now ?? new Date();
    const redirectPath = redirectPathSchema.parse(input.redirectPath);

    const record: Prisma.VerificationTokenUncheckedCreateInput = {
      tokenId: input.tokenId,
      tokenHash: input.tokenHash,
      openid: input.openid,
      openidHash: input.openidHash,
      channel: input.channel,
      redirectPath,
      deviceFingerprint: input.deviceFingerprint ?? null,
      expiresAt: input.expiresAt,
      consumedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    const parsed = verificationTokenRecordSchema.parse({
      ...record,
      openid: record.openid as Buffer,
    });

    await this.prisma.$transaction(async (tx) => {
      await tx.verificationToken.updateMany({
        where: {
          openidHash: input.openidHash,
          consumedAt: null,
          expiresAt: {
            gt: now,
          },
        },
        data: {
          expiresAt: now,
          updatedAt: now,
        },
      });

      await tx.verificationToken.create({ data: record });
    });

    return parsed;
  }

  async findActiveByTokenHash(
    tokenHash: string,
    reference: Date = new Date()
  ): Promise<VerificationTokenRecord | null> {
    const doc = await this.prisma.verificationToken.findFirst({
      where: {
        tokenHash,
        expiresAt: {
          gt: reference,
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    if (!doc) {
      return null;
    }

    return verificationTokenRecordSchema.parse({
      tokenId: doc.tokenId,
      tokenHash: doc.tokenHash,
      openid: ensureBuffer(doc.openid, 'openid'),
      openidHash: doc.openidHash,
      expiresAt: doc.expiresAt,
      consumedAt: doc.consumedAt,
      channel: doc.channel as 'keyword' | 'subscribe',
      redirectPath: doc.redirectPath,
      deviceFingerprint: doc.deviceFingerprint ?? undefined,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    });
  }

  async findLatestByTokenHash(tokenHash: string): Promise<VerificationTokenRecord | null> {
    const doc = await this.prisma.verificationToken.findFirst({
      where: { tokenHash },
      orderBy: { createdAt: 'desc' },
    });

    if (!doc) {
      return null;
    }

    return verificationTokenRecordSchema.parse({
      tokenId: doc.tokenId,
      tokenHash: doc.tokenHash,
      openid: ensureBuffer(doc.openid, 'openid'),
      openidHash: doc.openidHash,
      expiresAt: doc.expiresAt,
      consumedAt: doc.consumedAt,
      channel: doc.channel as 'keyword' | 'subscribe',
      redirectPath: doc.redirectPath,
      deviceFingerprint: doc.deviceFingerprint ?? undefined,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    });
  }

  async findActiveByOpenIdHash(
    openidHash: string,
    reference: Date = new Date()
  ): Promise<VerificationTokenRecord | null> {
    const doc = await this.prisma.verificationToken.findFirst({
      where: {
        openidHash,
        consumedAt: null,
        expiresAt: {
          gt: reference,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!doc) {
      return null;
    }

    return verificationTokenRecordSchema.parse({
      tokenId: doc.tokenId,
      tokenHash: doc.tokenHash,
      openid: ensureBuffer(doc.openid, 'openid'),
      openidHash: doc.openidHash,
      expiresAt: doc.expiresAt,
      consumedAt: doc.consumedAt,
      channel: doc.channel as 'keyword' | 'subscribe',
      redirectPath: doc.redirectPath,
      deviceFingerprint: doc.deviceFingerprint ?? undefined,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    });
  }

  async consumeToken(
    tokenHash: string,
    reference: Date = new Date()
  ): Promise<VerificationTokenRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const token = await tx.verificationToken.findFirst({
        where: {
          tokenHash,
          expiresAt: {
            gt: reference,
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      if (!token || token.consumedAt) {
        return null;
      }

      const updatedAt = new Date();
      const result = await tx.verificationToken.updateMany({
        where: {
          tokenId: token.tokenId,
          consumedAt: null,
        },
        data: {
          consumedAt: reference,
          updatedAt,
        },
      });

      if (result.count === 0) {
        return null;
      }

      return verificationTokenRecordSchema.parse({
        tokenId: token.tokenId,
        tokenHash: token.tokenHash,
        openid: ensureBuffer(token.openid, 'openid'),
        openidHash: token.openidHash,
        expiresAt: token.expiresAt,
        consumedAt: reference,
        channel: token.channel as 'keyword' | 'subscribe',
        redirectPath: token.redirectPath,
        deviceFingerprint: token.deviceFingerprint ?? undefined,
        createdAt: token.createdAt,
        updatedAt,
      });
    });
  }

  async markExpired(tokenId: string, expiredAt: Date = new Date()): Promise<void> {
    await this.prisma.verificationToken.updateMany({
      where: {
        tokenId,
      },
      data: {
        expiresAt: expiredAt,
        updatedAt: expiredAt,
      },
    });
  }

  async deleteExpired(before: Date): Promise<number> {
    const result = await this.prisma.verificationToken.deleteMany({
      where: {
        expiresAt: {
          lt: before,
        },
      },
    });
    return result.count;
  }
}
