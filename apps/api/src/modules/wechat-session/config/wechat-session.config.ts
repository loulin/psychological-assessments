import { registerAs } from '@nestjs/config';
import { z } from 'zod';

const wechatSessionConfigSchema = z.object({
  messageToken: z.string().min(3, 'WECHAT_MESSAGE_TOKEN is required'),
  encodingAesKey: z
    .string()
    .length(43, 'WECHAT_ENCODING_AES_KEY must be a 43 character Base64 string'),
  sessionRedirectBase: z
    .string()
    .url('WECHAT_SESSION_REDIRECT_BASE must be a valid URL without trailing slash'),
});

export type WechatSessionConfig = z.infer<typeof wechatSessionConfigSchema>;

function normalizeBase(url: string): string {
  return url.endsWith('/') ? url.slice(0, -1) : url;
}

export const wechatSessionConfig = registerAs('wechatSession', () => {
  const parsed = wechatSessionConfigSchema.parse({
    messageToken: process.env.WECHAT_MESSAGE_TOKEN,
    encodingAesKey: process.env.WECHAT_ENCODING_AES_KEY,
    sessionRedirectBase: normalizeBase(process.env.WECHAT_SESSION_REDIRECT_BASE ?? ''),
  });

  return parsed;
});
