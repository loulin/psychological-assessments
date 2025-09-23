import { Inject, Injectable } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import type { AutoEncryptionOptions, MongoClient } from 'mongodb';
import { ClientEncryption } from 'mongodb-client-encryption';
import { encryptionConfig, type EncryptionConfig } from '@psych-assessments/config';

@Injectable()
export class FieldLevelEncryptionService {
  constructor(
    @Inject(encryptionConfig.KEY)
    private readonly config: ConfigType<typeof encryptionConfig>
  ) {}

  get keyVaultNamespace(): string {
    return this.config.keyVaultNamespace;
  }

  get kmsProviders(): EncryptionConfig['kmsProviders'] {
    return this.config.kmsProviders;
  }

  buildAutoEncryptionOptions(
    overrides: Partial<AutoEncryptionOptions> = {}
  ): AutoEncryptionOptions {
    return {
      keyVaultNamespace: this.config.keyVaultNamespace,
      kmsProviders: this.config.kmsProviders,
      ...overrides,
    };
  }

  createClientEncryption(client: MongoClient): ClientEncryption {
    return new ClientEncryption(client, {
      keyVaultNamespace: this.config.keyVaultNamespace,
      kmsProviders: this.config.kmsProviders,
    });
  }
}
