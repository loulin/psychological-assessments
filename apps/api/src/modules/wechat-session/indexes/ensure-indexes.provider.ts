import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { CreateIndexesOptions, IndexSpecification, MongoClient } from 'mongodb';
import { PrismaService } from '../../../database/prisma.service';

interface IndexDefinition {
  collection: string;
  spec: IndexSpecification;
  options?: CreateIndexesOptions;
}

@Injectable()
export class EnsureWechatSessionIndexesProvider implements OnModuleInit {
  private readonly logger = new Logger(EnsureWechatSessionIndexesProvider.name);
  private client: MongoClient | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    try {
      this.client = await this.prisma.getEncryptedClient();
      const db = this.client.db();

      const indexes: IndexDefinition[] = [
        {
          collection: 'VerificationToken',
          spec: { expiresAt: 1 },
          options: { expireAfterSeconds: 0, name: 'ttl_verification_token_expires_at' },
        },
        {
          collection: 'IdentityCache',
          spec: { expiresAt: 1 },
          options: { expireAfterSeconds: 0, name: 'ttl_identity_cache_expires_at' },
        },
        {
          collection: 'VerificationAudit',
          spec: { timestamp: -1 },
          options: { name: 'idx_verification_audit_timestamp' },
        },
      ];

      await Promise.all(
        indexes.map(async ({ collection, spec, options }) => {
          await db.collection(collection).createIndex(spec, options);
        })
      );

      this.logger.log('WeChat session TTL indexes ensured');
    } catch (error) {
      this.logger.error(`Failed to ensure WeChat session indexes: ${(error as Error).message}`);
    }
  }
}
