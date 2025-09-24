import { z } from 'zod';

export const envSchema = z.object({
  WECHAT_APP_ID: z.string().min(1, 'WECHAT_APP_ID is required'),
  WECHAT_APP_SECRET: z.string().min(1, 'WECHAT_APP_SECRET is required'),
  WECHAT_OAUTH_REDIRECT_URI: z.string().url('WECHAT_OAUTH_REDIRECT_URI must be a valid URL'),
  WECHAT_MESSAGE_TOKEN: z.string().min(3, 'WECHAT_MESSAGE_TOKEN is required'),
  WECHAT_ENCODING_AES_KEY: z
    .string()
    .length(43, 'WECHAT_ENCODING_AES_KEY must be a 43-character Base64 string'),
  WECHAT_SESSION_REDIRECT_BASE: z
    .string()
    .url('WECHAT_SESSION_REDIRECT_BASE must be a valid URL'),
  MONGODB_URI: z.string().url('MONGODB_URI must be a valid connection string'),
  ENCRYPTION_KEY_PATH: z.string().min(1, 'ENCRYPTION_KEY_PATH is required'),
  MONGODB_KEY_VAULT_NAMESPACE: z.string().min(1, 'MONGODB_KEY_VAULT_NAMESPACE is required'),
  OPENID_HMAC_SECRET: z.string().min(32, 'OPENID_HMAC_SECRET must be at least 32 characters'),
  MONGODB_FLE_DISABLED: z
    .string()
    .optional()
    .transform((value) => {
      if (!value) {
        return false;
      }
      return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
    }),
  EXPORT_OPERATOR: z.string().min(1, 'EXPORT_OPERATOR is required'),
  API_PORT: z
    .string()
    .transform((val) => Number(val))
    .pipe(z.number().int().min(1).max(65535)),
  WEB_PORT: z
    .string()
    .transform((val) => Number(val))
    .pipe(z.number().int().min(1).max(65535)),
  NODE_ENV: z.enum(['development', 'test', 'production'] as const),
  SESSION_COOKIE_SECRET: z.string().min(32, 'SESSION_COOKIE_SECRET must be at least 32 characters'),
  NEXT_PUBLIC_API_BASE_URL: z.string().url('NEXT_PUBLIC_API_BASE_URL must be a valid URL'),
  NEXT_PUBLIC_SUPPORT_EMAIL: z.string().email('NEXT_PUBLIC_SUPPORT_EMAIL must be a valid email'),
  NEXT_PUBLIC_CRISIS_HOTLINE: z.string().url('NEXT_PUBLIC_CRISIS_HOTLINE must be a valid URL'),
});

export type AppEnvironment = z.infer<typeof envSchema>;

const pickEnv = (env: NodeJS.ProcessEnv) => ({
  WECHAT_APP_ID: env.WECHAT_APP_ID ?? '',
  WECHAT_APP_SECRET: env.WECHAT_APP_SECRET ?? '',
  WECHAT_OAUTH_REDIRECT_URI: env.WECHAT_OAUTH_REDIRECT_URI ?? '',
  WECHAT_MESSAGE_TOKEN: env.WECHAT_MESSAGE_TOKEN ?? '',
  WECHAT_ENCODING_AES_KEY: env.WECHAT_ENCODING_AES_KEY ?? '',
  WECHAT_SESSION_REDIRECT_BASE: env.WECHAT_SESSION_REDIRECT_BASE ?? '',
  MONGODB_URI: env.MONGODB_URI ?? '',
  ENCRYPTION_KEY_PATH: env.ENCRYPTION_KEY_PATH ?? '',
  MONGODB_KEY_VAULT_NAMESPACE: env.MONGODB_KEY_VAULT_NAMESPACE ?? '',
  OPENID_HMAC_SECRET: env.OPENID_HMAC_SECRET ?? '',
  MONGODB_FLE_DISABLED: env.MONGODB_FLE_DISABLED,
  EXPORT_OPERATOR: env.EXPORT_OPERATOR ?? '',
  API_PORT: env.API_PORT ?? '4000',
  WEB_PORT: env.WEB_PORT ?? '3000',
  NODE_ENV: env.NODE_ENV ?? 'development',
  SESSION_COOKIE_SECRET: env.SESSION_COOKIE_SECRET ?? '',
  NEXT_PUBLIC_API_BASE_URL: env.NEXT_PUBLIC_API_BASE_URL ?? '',
  NEXT_PUBLIC_SUPPORT_EMAIL: env.NEXT_PUBLIC_SUPPORT_EMAIL ?? 'support@example.com',
  NEXT_PUBLIC_CRISIS_HOTLINE: env.NEXT_PUBLIC_CRISIS_HOTLINE ?? 'https://www.example.org/crisis',
});

export function validateEnv(env: NodeJS.ProcessEnv = process.env): AppEnvironment {
  const parsed = envSchema.safeParse(pickEnv(env));

  if (!parsed.success) {
    const details = parsed.error.errors
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return parsed.data;
}
