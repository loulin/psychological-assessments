import { Body, Controller, HttpException, HttpStatus, Post, Res } from '@nestjs/common';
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
  constructor(private readonly consumeService: SessionConsumeService) {}

  @Post('consume')
  async consume(@Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const parsed = consumeRequestSchema.parse(body);
    const result = await this.consumeService.consume(parsed);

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
        throw new HttpException({ message: result.message }, HttpStatus.UNAUTHORIZED);
      case 'consumed':
        throw new HttpException({ message: result.message }, HttpStatus.GONE);
      case 'locked':
        throw new HttpException({ message: result.message }, HttpStatus.LOCKED);
      case 'invalid':
      default:
        throw new HttpException({ message: result.message }, HttpStatus.UNAUTHORIZED);
    }
  }
}
