import {
  Body,
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Logger,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { XMLParser } from 'fast-xml-parser';
import {
  OfficialAccountEventsService,
  type WeChatEventPayload,
} from '../services/official-account-events.service';
import { WechatSignatureService } from '../services/wechat-signature.service';

function wrapCData(value: string): string {
  return `<![CDATA[${value.replace(/\]\]>/g, '')}]]>`;
}

function buildTextResponse(body: {
  ToUserName: string;
  FromUserName: string;
  CreateTime: number;
  Content: string;
}): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<xml>
  <ToUserName>${wrapCData(body.ToUserName)}</ToUserName>
  <FromUserName>${wrapCData(body.FromUserName)}</FromUserName>
  <CreateTime>${body.CreateTime}</CreateTime>
  <MsgType>${wrapCData('text')}</MsgType>
  <Content>${wrapCData(body.Content)}</Content>
</xml>`;
}

const xmlParser = new XMLParser({ ignoreAttributes: false, trimValues: true });

@Controller('wechat/official-account')
export class OfficialAccountController {
  private readonly logger = new Logger('OfficialAccountController');

  constructor(
    private readonly eventsService: OfficialAccountEventsService,
    private readonly signatureService: WechatSignatureService
  ) {}

  @Get('events')
  verifyEventEndpoint(
    @Query('signature') signature: string,
    @Query('timestamp') timestamp: string,
    @Query('nonce') nonce: string,
    @Query('echostr') echostr: string,
    @Res() res: Response
  ): void {
    if (!signature || !timestamp || !nonce || !echostr) {
      this.logger.warn('GET 验证缺少参数', { signature, timestamp, nonce, echostr });
      throw new HttpException('缺少签名参数', HttpStatus.BAD_REQUEST);
    }

    if (!this.signatureService.verifySignature({ signature, timestamp, nonce })) {
      this.logger.warn('GET 验证签名失败', { signature, timestamp, nonce });
      throw new HttpException('签名校验失败', HttpStatus.UNAUTHORIZED);
    }

    res.status(HttpStatus.OK).contentType('text/plain').send(echostr);
  }

  @Post('events')
  async handleEvent(
    @Query('signature') signature: string,
    @Query('msg_signature') msgSignature: string,
    @Query('timestamp') timestamp: string,
    @Query('nonce') nonce: string,
    @Query('encrypt_type') encryptType: 'aes' | undefined,
    @Body() rawBody: string,
    @Res() res: Response
  ): Promise<void> {
    if (!timestamp || !nonce) {
      this.logger.warn('POST 事件缺少签名参数', {
        timestamp,
        nonce,
        signature,
        msgSignature,
        encryptType,
      });
      throw new HttpException('缺少签名参数', HttpStatus.BAD_REQUEST);
    }

    if (!rawBody) {
      this.logger.warn('POST 事件请求体为空', {
        timestamp,
        nonce,
        signature,
        msgSignature,
        encryptType,
      });
      throw new HttpException('请求体为空', HttpStatus.BAD_REQUEST);
    }

    let parsed = xmlParser.parse(rawBody)?.xml as WeChatEventPayload & { Encrypt?: string };

    if (!parsed) {
      this.logger.warn('POST 事件解析失败', { body: rawBody.slice(0, 200) });
      throw new HttpException('无法解析 WeChat 消息', HttpStatus.BAD_REQUEST);
    }

    const isEncrypted = encryptType === 'aes';
    const signatureToCheck = isEncrypted ? msgSignature : signature;

    if (!signatureToCheck) {
      this.logger.warn('POST 事件缺少签名字段', { isEncrypted, signature, msgSignature });
      throw new HttpException('缺少签名参数', HttpStatus.BAD_REQUEST);
    }

    if (isEncrypted) {
      const encrypted = parsed.Encrypt;
      if (!encrypted) {
        this.logger.warn('POST 事件缺少密文', { timestamp, nonce, signatureToCheck });
        throw new HttpException('缺少密文参数', HttpStatus.BAD_REQUEST);
      }
      if (
        !this.signatureService.verifySignature({
          signature: signatureToCheck,
          timestamp,
          nonce,
          encrypted,
        })
      ) {
        this.logger.warn('POST 事件加密签名校验失败', {
          timestamp,
          nonce,
          signatureToCheck,
          encryptedPreview: encrypted.slice(0, 20),
        });
        throw new HttpException('签名校验失败', HttpStatus.UNAUTHORIZED);
      }

      const { message } = this.signatureService.decryptMessage(encrypted);
      parsed = xmlParser.parse(message)?.xml;
    } else if (
      !this.signatureService.verifySignature({ signature: signatureToCheck, timestamp, nonce })
    ) {
      this.logger.warn('POST 事件明文签名校验失败', { timestamp, nonce, signatureToCheck });
      throw new HttpException('签名校验失败', HttpStatus.UNAUTHORIZED);
    }

    const payload: WeChatEventPayload = parsed;

    if (!payload || !payload.FromUserName || !payload.ToUserName || !payload.MsgType) {
      this.logger.warn('POST 事件字段缺失', { payload });
      throw new HttpException('无法解析 WeChat 消息', HttpStatus.BAD_REQUEST);
    }

    this.logger.debug('POST 事件解析成功', {
      msgType: payload.MsgType,
      event: payload.Event,
      from: payload.FromUserName,
    });

    const result = await this.eventsService.handleEvent(payload);
    const xml = buildTextResponse(result.body);

    res.status(result.status).contentType('application/xml').send(xml);
  }
}
