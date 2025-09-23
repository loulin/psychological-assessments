import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import {
  OPEN_ID_HASHER_TOKEN,
  encryptionConfig,
  registerEncryptionProviders,
} from '@psych-assessments/config';
import { FieldLevelEncryptionService } from './field-encryption.service';
import { PrismaService } from './prisma.service';

@Module({
  imports: [ConfigModule.forFeature(encryptionConfig)],
  providers: [PrismaService, FieldLevelEncryptionService, registerEncryptionProviders()],
  exports: [PrismaService, FieldLevelEncryptionService, OPEN_ID_HASHER_TOKEN],
})
export class DatabaseModule {}
