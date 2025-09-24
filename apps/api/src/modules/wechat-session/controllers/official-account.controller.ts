import { Body, Controller, HttpException, HttpStatus, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { XMLParser } from 'fast-xml-parser';
import { OfficialAccountEventsService, type WeChatEventPayload } from '../services/official-account-events.service';
import { WechatSignatureService } from '../services/wechat-signature.service';

function wrapCData(value: string): string {
  return `<![CDATA[${value.replace(/\]\]>/g, '')}]]>`;
}

function buildTextResponse(body: { ToUserName: string; FromUserName: string; CreateTime: number; Content: string }): string {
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
  constructor(
    private readonly eventsService: OfficialAccountEventsService,
    private readonly signatureService: WechatSignatureService
  ) {}

  @Post('events')
  async handleEvent(
    @Query('signature') signature: string,
    @Query('timestamp') timestamp: string,
    @Query('nonce') nonce: string,
    @Body() rawBody: string,
    @Res() res: Response
  ): Promise<void> {
    if (!signature || !timestamp || !nonce) {
      throw new HttpException('缺少签名参数', HttpStatus.BAD_REQUEST);
    }

    if (!this.signatureService.verifySignature({ signature, timestamp, nonce })) {
      throw new HttpException('签名校验失败', HttpStatus.UNAUTHORIZED);
    }

    if (!rawBody) {
      throw new HttpException('请求体为空', HttpStatus.BAD_REQUEST);
    }

    const parsed = xmlParser.parse(rawBody);
    const payload: WeChatEventPayload = parsed?.xml;

    if (!payload || !payload.FromUserName || !payload.ToUserName || !payload.MsgType) {
      throw new HttpException('无法解析 WeChat 消息', HttpStatus.BAD_REQUEST);
    }

    const result = await this.eventsService.handleEvent(payload);
    const xml = buildTextResponse(result.body);

    res.status(result.status).contentType('application/xml').send(xml);
  }
}
