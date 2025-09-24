import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { AutoEncryptionOptions, MongoClient } from 'mongodb';
import { encryptionConfig, type EncryptionConfig } from '@psych-assessments/config';

type ClientEncryptionCtor = new (
  client: MongoClient,
  options: {
    keyVaultNamespace: string;
    kmsProviders: EncryptionConfig['kmsProviders'];
  }
) => unknown;

function resolveClientEncryption(): ClientEncryptionCtor | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires, @typescript-eslint/no-require-imports
    const module = require('mongodb-client-encryption') as {
      ClientEncryption: ClientEncryptionCtor;
    };
    return module.ClientEncryption;
  } catch {
    return null;
  }
}

@Injectable()
export class FieldLevelEncryptionService {
  private readonly logger = new Logger(FieldLevelEncryptionService.name);
  private readonly clientEncryptionCtor: ClientEncryptionCtor | null;

  constructor(
    @Inject(encryptionConfig.KEY)
    private readonly config: ConfigType<typeof encryptionConfig>
  ) {
    this.clientEncryptionCtor = this.config.enabled ? resolveClientEncryption() : null;

    if (this.config.enabled && !this.clientEncryptionCtor) {
      this.logger.warn(
        '检测到 MONGODB 字段级加密已启用，但缺少 mongodb-client-encryption 模块，将自动降级为关闭状态。'
      );
    }
  }

  get isEnabled(): boolean {
    return Boolean(this.config.enabled && this.clientEncryptionCtor && this.config.kmsProviders);
  }

  get keyVaultNamespace(): string {
    return this.config.keyVaultNamespace;
  }

  get kmsProviders(): EncryptionConfig['kmsProviders'] {
    return this.config.kmsProviders;
  }

  buildAutoEncryptionOptions(
    overrides: Partial<AutoEncryptionOptions> = {}
  ): AutoEncryptionOptions {
    if (!this.isEnabled) {
      return {
        bypassAutoEncryption: true,
        ...overrides,
      } as AutoEncryptionOptions;
    }

    return {
      keyVaultNamespace: this.config.keyVaultNamespace,
      kmsProviders: this.config.kmsProviders!,
      ...overrides,
    };
  }

  createClientEncryption(client: MongoClient) {
    if (!this.isEnabled || !this.clientEncryptionCtor) {
      this.logger.debug('字段级加密处于禁用或降级状态，跳过 ClientEncryption 初始化');
      return null;
    }

    return new this.clientEncryptionCtor(client, {
      keyVaultNamespace: this.config.keyVaultNamespace,
      kmsProviders: this.config.kmsProviders!,
    });
  }
}
