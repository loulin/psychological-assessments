import { Buffer } from 'node:buffer';
import { createDecipheriv, createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { wechatSessionConfig } from '../config/wechat-session.config';

export interface SignaturePayload {
  signature: string;
  timestamp: string;
  nonce: string;
  encrypted?: string;
}

export interface DecryptedMessage {
  message: string;
  appId: string;
}

@Injectable()
export class WechatSignatureService {
  private readonly token: string;
  private readonly aesKey: Buffer;
  private readonly iv: Buffer;

  constructor(
    @Inject(wechatSessionConfig.KEY)
    private readonly config: ConfigType<typeof wechatSessionConfig>
  ) {
    this.token = this.config.messageToken;
    this.aesKey = Buffer.from(`${this.config.encodingAesKey}=`, 'base64');

    if (this.aesKey.length !== 32) {
      throw new Error('Invalid WECHAT_ENCODING_AES_KEY: expected decoded key length of 32 bytes');
    }

    this.iv = this.aesKey.subarray(0, 16);
  }

  buildSignature({ timestamp, nonce, encrypted }: Omit<SignaturePayload, 'signature'>): string {
    const parts = [this.token, timestamp, nonce];
    if (encrypted) {
      parts.push(encrypted);
    }

    return createHash('sha1').update(parts.sort().join('')).digest('hex');
  }

  verifySignature({ signature, timestamp, nonce, encrypted }: SignaturePayload): boolean {
    const expected = this.buildSignature({ timestamp, nonce, encrypted });
    return expected === signature;
  }

  decryptMessage(cipherText: string): DecryptedMessage {
    const decipher = createDecipheriv('aes-256-cbc', this.aesKey, this.iv);
    decipher.setAutoPadding(false);
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(cipherText, 'base64')),
      decipher.final(),
    ]);

    const padding = decrypted[decrypted.length - 1];
    const content = decrypted.subarray(0, decrypted.length - padding);
    const msg = content.subarray(16); // remove random bytes
    const msgLength = msg.subarray(0, 4).readUInt32BE(0);
    const xml = msg.subarray(4, 4 + msgLength).toString('utf8');
    const appId = msg.subarray(4 + msgLength).toString('utf8');

    return {
      message: xml,
      appId,
    };
  }
}
