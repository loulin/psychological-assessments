import { Controller, Get, HttpException, HttpStatus, Logger, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { SessionStatusService } from '../services/session-status.service';

const WX_COOKIE_NAME = 'wx_openid_token';
const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

@Controller('wechat/session')
export class SessionStatusController {
  private readonly logger = new Logger('SessionStatusController');

  constructor(private readonly statusService: SessionStatusService) {}

  @Get('status')
  async getStatus(
    @Query('token') token: string | undefined,
    @Res({ passthrough: true }) res: Response
  ) {
    if (!token) {
      throw new HttpException({ message: 'token 参数必填' }, HttpStatus.BAD_REQUEST);
    }

    const tokenPreview = `${token.slice(0, 4)}...`;
    this.logger.log(`查询 session 状态`, { tokenPreview });

    const result = await this.statusService.query(token);
    this.logger.debug('session 状态查询结果', {
      tokenPreview,
      resultType: result.type,
    });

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
        this.logger.warn('session 需要重新验证', {
          tokenPreview,
          redirectPath: result.redirectPath,
        });
        return {
          cacheValid: false,
          needsReverify: true,
          redirectPath: result.redirectPath,
          message: result.message,
        };
      case 'revoked':
        this.logger.warn('session 已撤销', { tokenPreview });
        throw new HttpException({ message: result.message }, HttpStatus.GONE);
      case 'expired':
        this.logger.warn('session 已过期', { tokenPreview });
        throw new HttpException({ message: result.message }, HttpStatus.UNAUTHORIZED);
      case 'invalid':
      default:
        this.logger.warn('session 无效', { tokenPreview });
        throw new HttpException({ message: result.message }, HttpStatus.UNAUTHORIZED);
    }
  }
}
