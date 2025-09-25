import Link from 'next/link';
import { cookies } from 'next/headers';
import uiStyles from '../../../components/ui.module.css';

interface CompletePageProps {
  searchParams: {
    code?: string;
  };
}

export default async function CompletePage({ searchParams }: CompletePageProps) {
  const code = searchParams.code?.toUpperCase();
  const token = cookies().get('wx_openid_token')?.value;

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-4 pb-16 pt-10">
      <header className={uiStyles.card} aria-labelledby="complete-title">
        <h1 id="complete-title" className="text-2xl font-semibold">
          已收到您的作答
        </h1>
        <p className="mt-2 text-sm text-slate-300">
          感谢您的参与。我们已将答卷提交至后台评分，后续结果仅用于匿名统计和专业人员复核。
        </p>
      </header>

      {code && (
        <section className={`${uiStyles.card} text-sm text-slate-300`}>
          {code === 'MHC' ? (
            <p>
              您刚刚完成的是 <strong>心理健康综合测评</strong>
              。我们会综合三类量表结果完成专业评估，如需再次提交或更新信息，请在 30
              天后重新发起验证。
            </p>
          ) : (
            <p>
              您刚刚完成的是 <strong>{code}</strong> 量表。如需再次提交或更新信息，请在 30
              天后重新授权进入平台。
            </p>
          )}
        </section>
      )}

      <section className={`${uiStyles.card} text-sm text-slate-300`}>
        <h2 className="text-lg font-semibold">温馨提示</h2>
        <ul className="mt-2 space-y-2 list-disc pl-5">
          <li>若近期情绪困扰明显，请联系危机干预热线或专业机构。</li>
          <li>平台不会展示个人分数，所有数据仅保留 30 天并自动清理。</li>
          <li>如需导出匿名统计结果，请联系管理员使用受控脚本。</li>
        </ul>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <Link
          className={uiStyles.buttonSecondary}
          href={{ pathname: '/', query: { auth: 'refresh' } }}
        >
          返回量表列表
        </Link>
        {token ? (
          <Link className={uiStyles.buttonPrimary} href="/wechat/callback?code=mock">
            重新授权
          </Link>
        ) : null}
      </div>
    </main>
  );
}
