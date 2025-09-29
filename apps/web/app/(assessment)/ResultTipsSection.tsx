import React from 'react';
import uiStyles from '../../components/ui.module.css';

export function ResultTipsSection() {
  return (
    <section className={`${uiStyles.card} text-sm text-slate-300`}>
      <h2 className="text-lg font-semibold text-white">温馨提示</h2>
      <ul className="mt-2 space-y-2 list-disc pl-5">
        <li>若近期情绪或身体困扰明显，请及时联系专业机构或危机干预热线。</li>
        <li>平台不会公开个人分数，所有数据仅保留 30 天并自动清理。</li>
        <li>如需导出匿名统计结果，请联系管理员使用受控脚本。</li>
      </ul>
    </section>
  );
}
