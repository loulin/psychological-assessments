import { cookies } from 'next/headers';
import uiStyles from '../../../components/ui.module.css';
import { fetchSubmissionStatus } from '../submission-status';
import { ResultInterpretationSection } from '../ResultInterpretationSection';
import { ResultTipsSection } from '../ResultTipsSection';
import { ResultActionButtons } from '../ResultActionButtons';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface CompletePageProps {
  searchParams: {
    code?: string;
  };
}

export default async function CompletePage({ searchParams }: CompletePageProps) {
  const token = cookies().get('wx_openid_token')?.value;
  const status = await fetchSubmissionStatus(token);
  const result = status?.result ?? null;
  const hasResult = Boolean(result && Object.keys(result.dimensionInterpretations).length > 0);
  const code = searchParams.code?.toUpperCase();

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-4 pb-16 pt-10">
      <header className={uiStyles.card} aria-labelledby="complete-title">
        <h1 id="complete-title" className="text-2xl font-semibold text-white">
          {hasResult ? '评分完成' : '已收到您的作答'}
        </h1>
        <p className="mt-2 text-sm text-slate-300 leading-relaxed">
          {hasResult
            ? '以下解读基于本次作答实时生成，仅供自我了解与初步筛查。'
            : '感谢您的参与，我们将尽快完成评分并仅用于匿名统计与专业复核。'}
        </p>
      </header>

      <ResultInterpretationSection
        result={result}
        instrumentCode={code ?? result?.instrumentCode}
      />

      {code ? (
        <section className={`${uiStyles.card} text-sm text-slate-300`}>
          <p>当前测评已完成。如需重新作答或更新个人信息，可直接点击下方的重新测评按钮。</p>
        </section>
      ) : null}

      <ResultTipsSection />

      <ResultActionButtons
        instrumentCode={code ?? result?.instrumentCode}
        additionalCodes={
          code && result?.instrumentCode && result.instrumentCode !== code
            ? [result.instrumentCode]
            : undefined
        }
      />
    </main>
  );
}
