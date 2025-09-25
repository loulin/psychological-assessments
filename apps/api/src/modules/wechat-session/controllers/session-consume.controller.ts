import { Body, Controller, HttpException, HttpStatus, Logger, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import { SessionConsumeService } from '../services/session-consume.service';

const consumeRequestSchema = z.object({
  token: z.string().min(8, 'token is required'),
  deviceFingerprint: z.string().min(3).optional(),
});

const WX_COOKIE_NAME = 'wx_openid_token';
const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

@Controller('wechat/session')
export class SessionConsumeController {
  private readonly logger = new Logger('SessionConsumeController');

  constructor(private readonly consumeService: SessionConsumeService) {}

  @Post('consume')
  async consume(@Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const parsed = consumeRequestSchema.parse(body);
    const tokenPreview = `${parsed.token.slice(0, 4)}...`;
    this.logger.log('处理 session consume 请求', {
      tokenPreview,
      hasFingerprint: Boolean(parsed.deviceFingerprint),
    });
    const result = await this.consumeService.consume(parsed);
    this.logger.debug('session consume 结果', {
      tokenPreview,
      resultType: result.type,
    });

    switch (result.type) {
      case 'success':
        res.cookie(WX_COOKIE_NAME, result.openid, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
          maxAge: THIRTY_DAYS_SECONDS,
        });
        return {
          sessionExpiresAt: result.sessionExpiresAt.toISOString(),
          redirectPath: result.redirectPath,
          consentRequired: result.consentRequired,
        };
      case 'expired':
        this.logger.warn('session consume 失败: 过期', { tokenPreview });
        throw new HttpException({ message: result.message }, HttpStatus.UNAUTHORIZED);
      case 'consumed':
        this.logger.warn('session consume 失败: 已使用', { tokenPreview });
        throw new HttpException({ message: result.message }, HttpStatus.GONE);
      case 'locked':
        this.logger.warn('session consume 失败: 锁定', { tokenPreview });
        throw new HttpException({ message: result.message }, HttpStatus.FORBIDDEN);
      case 'invalid':
      default:
        this.logger.warn('session consume 失败: 无效', { tokenPreview });
        throw new HttpException({ message: result.message }, HttpStatus.UNAUTHORIZED);
    }
  }
}
