import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import path from 'node:path';
import { registerAs } from '@nestjs/config';
import { validateEnv, type AppEnvironment } from './env.schema';

export const OPEN_ID_HASHER_TOKEN = 'OPEN_ID_HASHER';

export interface EncryptionConfig {
  enabled: boolean;
  keyVaultNamespace: string;
  masterKeyPath: string;
  openIdHmacSecret: string;
  kmsProviders?: {
    local: {
      key: Buffer;
    };
  };
}

const LOCAL_MASTER_KEY_BYTES = 96;
const HMAC_ALGORITHM = 'sha256';

function resolveKeyPath(masterKeyPath: string): string {
  return path.isAbsolute(masterKeyPath) ? masterKeyPath : path.join(process.cwd(), masterKeyPath);
}

export function loadMasterKey(masterKeyPath: string): Buffer {
  const resolved = resolveKeyPath(masterKeyPath);
  const file = readFileSync(resolved);

  if (file.length !== LOCAL_MASTER_KEY_BYTES) {
    throw new Error(
      `Mongo FLE 本地密钥长度必须为 ${LOCAL_MASTER_KEY_BYTES} 字节，当前文件为 ${file.length} 字节`
    );
  }

  return file;
}

export function createOpenIdHasher(secret: string) {
  if (!secret || secret.length < 32) {
    throw new Error('OPENID_HMAC_SECRET 长度不足，建议使用不少于 32 个字符的随机字符串');
  }

  return (openId: string) =>
    createHmac(HMAC_ALGORITHM, secret).update(openId, 'utf8').digest('hex');
}

export function createKmsProviders(masterKeyPath: string) {
  return {
    local: {
      key: loadMasterKey(masterKeyPath),
    },
  };
}

export const encryptionConfig = registerAs<EncryptionConfig>('encryption', () => {
  const env = validateEnvFromProcess();
  const disabled = env.MONGODB_FLE_DISABLED;

  if (disabled) {
    return {
      enabled: false,
      keyVaultNamespace: env.MONGODB_KEY_VAULT_NAMESPACE,
      masterKeyPath: env.ENCRYPTION_KEY_PATH,
      openIdHmacSecret: env.OPENID_HMAC_SECRET,
    };
  }

  return {
    enabled: true,
    keyVaultNamespace: env.MONGODB_KEY_VAULT_NAMESPACE,
    masterKeyPath: env.ENCRYPTION_KEY_PATH,
    openIdHmacSecret: env.OPENID_HMAC_SECRET,
    kmsProviders: createKmsProviders(env.ENCRYPTION_KEY_PATH),
  };
});

function validateEnvFromProcess(env: NodeJS.ProcessEnv = process.env): AppEnvironment {
  return validateEnv(env);
}

export function registerEncryptionProviders() {
  return {
    provide: OPEN_ID_HASHER_TOKEN,
    useFactory: ({ openIdHmacSecret }: EncryptionConfig) => createOpenIdHasher(openIdHmacSecret),
    inject: [encryptionConfig.KEY],
  };
}
