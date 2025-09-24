export interface VerificationLinkTemplateOptions {
  link: string;
  expiresInMinutes: number;
}

export interface RetryNoticeTemplateOptions {
  retryInMinutes: number;
}

function formatMinutes(minutes: number): string {
  if (minutes <= 1) {
    return '1 分钟';
  }
  return `${minutes} 分钟`;
}

export const messageTemplates = {
  subscribeGreeting(): string {
    return [
      '感谢关注心理测评服务号。',
      '回复“测评”即可获取一次性验证链接，进入近期开放的量表。'
    ].join('\n');
  },
  keywordLinkIssued({ link, expiresInMinutes }: VerificationLinkTemplateOptions): string {
    return [
      '已生成一次性验证链接，请在指定时间内使用：',
      link,
      `链接有效期 ${formatMinutes(expiresInMinutes)}，请勿转发。`
    ].join('\n');
  },
  keywordThrottled({ retryInMinutes }: RetryNoticeTemplateOptions): string {
    return [
      '请求过于频繁，系统正在为你保留先前的验证链接。',
      `请 ${formatMinutes(retryInMinutes)} 后再试，或直接打开最近收到的链接。`
    ].join('\n');
  },
  keywordUnknown(): string {
    return [
      '暂未识别该指令。',
      '如需参与测评，请回复“测评”。如有疑问，可回复“帮助”获取联系方式。'
    ].join('\n');
  },
  serviceUnavailable(): string {
    return [
      '抱歉，当前服务繁忙或升级中。',
      '请稍后重新发送“测评”获取新的验证链接。'
    ].join('\n');
  }
};

export type MessageTemplates = typeof messageTemplates;
