import { Controller, Get, HttpException, HttpStatus, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { SessionStatusService } from '../services/session-status.service';

const WX_COOKIE_NAME = 'wx_openid_token';
const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

@Controller('wechat/session')
export class SessionStatusController {
  constructor(private readonly statusService: SessionStatusService) {}

  @Get('status')
  async getStatus(@Query('token') token: string | undefined, @Res({ passthrough: true }) res: Response) {
    if (!token) {
      throw new HttpException({ message: 'token 参数必填' }, HttpStatus.BAD_REQUEST);
    }

    const result = await this.statusService.query(token);

    switch (result.type) {
      case 'cache-valid':
        res.cookie(WX_COOKIE_NAME, result.openid, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
          maxAge: THIRTY_DAYS_SECONDS,
        });
        return {
          cacheValid: true,
          needsReverify: false,
          redirectPath: result.redirectPath,
          sessionExpiresAt: result.sessionExpiresAt.toISOString(),
        };
      case 'needs-reverify':
        return {
          cacheValid: false,
          needsReverify: true,
          redirectPath: result.redirectPath,
          message: result.message,
        };
      case 'revoked':
        throw new HttpException({ message: result.message }, HttpStatus.GONE);
      case 'expired':
        throw new HttpException({ message: result.message }, HttpStatus.UNAUTHORIZED);
      case 'invalid':
      default:
        throw new HttpException({ message: result.message }, HttpStatus.UNAUTHORIZED);
    }
  }
}
