import type { ReactElement } from 'react';

export function ConsentNotice(): ReactElement {
  return (
    <div className="space-y-3">
      <p>欢迎您参加心理健康测评。请在继续前阅读以下条款，确认您已充分理解并同意相关说明。</p>
      <ol className="list-decimal space-y-2 pl-5">
        <li>
          <strong>测评目的</strong>
          ：本测评用于帮助您了解当前的心理健康状况，仅供自助筛查与服务建议，不构成临床诊断。
        </li>
        <li>
          <strong>自愿参与</strong>：测评完全自愿，您可在任意时间结束答题且无需说明理由。
        </li>
        <li>
          <strong>数据使用</strong>
          ：经授权后，我们仅将测评数据用于统计分析和服务优化，并会遵守相关法律法规。
        </li>
        <li>
          <strong>保密与安全</strong>
          ：答卷数据采用加密方式传输与存储，仅限授权人员访问，未经许可不会向第三方披露。
        </li>
        <li>
          <strong>潜在风险</strong>
          ：测评内容可能触及敏感情绪。如感到不适，请及时停止并寻求专业支持。
        </li>
        <li>
          <strong>联系方式</strong>
          ：若有疑问或需要帮助，请使用页面底部提供的联系方式与我们取得联系。
        </li>
      </ol>
      <p>点击“开始测评”即表示您已阅读、理解并同意以上内容。</p>
    </div>
  );
}
