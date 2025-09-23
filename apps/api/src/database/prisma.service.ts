import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';
import { MongoClient } from 'mongodb';
import { encryptionConfig } from '@psych-assessments/config';
import { FieldLevelEncryptionService } from './field-encryption.service';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private encryptedClient: MongoClient | null = null;

  constructor(
    @Inject(encryptionConfig.KEY)
    private readonly encryption: ConfigType<typeof encryptionConfig>,
    private readonly fieldEncryption: FieldLevelEncryptionService
  ) {
    super({
      datasources: process.env.MONGODB_URI
        ? {
            db: {
              url: process.env.MONGODB_URI,
            },
          }
        : undefined,
      log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    this.logger.log('Prisma 已连接 MongoDB');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    if (this.encryptedClient) {
      await this.encryptedClient.close();
      this.encryptedClient = null;
    }
  }

  async getEncryptedClient(): Promise<MongoClient> {
    if (this.encryptedClient) {
      return this.encryptedClient;
    }

    const uri = process.env.MONGODB_URI;
    if (!uri) {
      throw new Error('缺少 MONGODB_URI 环境变量，无法创建加密客户端');
    }

    if (!this.fieldEncryption.isEnabled) {
      this.logger.warn('字段级加密处于禁用状态，将返回未开启 FLE 的 MongoClient');
      this.encryptedClient = new MongoClient(uri, {
        monitorCommands: false,
      });
    } else {
      const autoEncryption = this.fieldEncryption.buildAutoEncryptionOptions();
      this.encryptedClient = new MongoClient(uri, {
        monitorCommands: false,
        autoEncryption,
      });
    }

    await this.encryptedClient.connect();
    return this.encryptedClient;
  }
}
