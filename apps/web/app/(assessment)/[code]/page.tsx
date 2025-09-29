import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import {
  loadInstrumentConfig,
  listInstrumentMetadata,
  type InstrumentCode,
} from '@psych-assessments/scoring';
import { AssessmentForm } from '../../../components/AssessmentForm';
import uiStyles from '../../../components/ui.module.css';
import { fetchSubmissionStatus } from '../submission-status';
import { ResultInterpretationSection } from '../ResultInterpretationSection';
import { ResultTipsSection } from '../ResultTipsSection';
import { ResultActionButtons } from '../ResultActionButtons';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const normalizeBase = (url: string) => (url.endsWith('/') ? url.slice(0, -1) : url);
const CLIENT_API_BASE = normalizeBase(
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1'
);

const SUPPORTED_CODES = ['MHC', 'SAS', 'SDS', 'SCL90'] as const;

type SupportedCode = (typeof SUPPORTED_CODES)[number];

function isSupportedCode(value: string): value is SupportedCode {
  return SUPPORTED_CODES.includes(value.toUpperCase() as SupportedCode);
}

export default async function AssessmentPage({ params }: { params: { code: string } }) {
  const rawCode = params.code.toUpperCase();

  if (!isSupportedCode(rawCode)) {
    notFound();
  }

  const metadata = listInstrumentMetadata().find((item) => item.code === rawCode);
  if (!metadata) {
    notFound();
  }

  const token = cookies().get('wx_openid_token')?.value;
  if (!token) {
    redirect('/?auth=required');
  }

  const status = await fetchSubmissionStatus(token);
  const completedCodes = new Set((status?.instrumentCodes ?? []).map((code) => code.toUpperCase()));
  const result = status?.result ?? null;
  const resultMatches = Boolean(result?.instrumentCode?.toUpperCase() === rawCode);
  const hasResult = Boolean(
    resultMatches && result && Object.keys(result.dimensionInterpretations).length > 0
  );
  const isCompleted = completedCodes.has(rawCode) || resultMatches;

  if (isCompleted) {
    return (
      <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-4 pb-16 pt-10">
        <header className={uiStyles.card} aria-labelledby="assessment-complete-title">
          <h1 id="assessment-complete-title" className="text-2xl font-semibold text-white">
            {hasResult ? `${metadata.name} 评分完成` : `${metadata.name} 作答已提交`}
          </h1>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed">
            {hasResult
              ? '以下解读基于本次作答实时生成，仅供自我了解与初步筛查。'
              : '感谢您的参与，我们将尽快完成评分并仅用于匿名统计与专业复核。'}
          </p>
        </header>

        <ResultInterpretationSection
          result={resultMatches ? result : undefined}
          instrumentCode={metadata.code}
        />

        <section className={`${uiStyles.card} text-sm text-slate-300`}>
          <p>
            当前测评（{metadata.name}
            ）已完成。如需更新资料或重新测评，可直接使用下方的重新测评按钮，我们会覆盖上一份结果。
          </p>
        </section>

        <ResultTipsSection />

        <ResultActionButtons instrumentCode={metadata.code} />
      </main>
    );
  }

  const config = loadInstrumentConfig(rawCode as InstrumentCode);
  const questionRanges = (config.metadata?.questionRanges ?? {}) as Record<
    string,
    { min: number; max: number }
  >;

  const buildOptions = (min: number, max: number) => {
    if (!Number.isFinite(min) || !Number.isFinite(max) || max < min) {
      return [1, 2, 3, 4, 5];
    }
    return Array.from({ length: max - min + 1 }, (_, index) => min + index);
  };

  const questions = config.items.map((id, index) => {
    const range = questionRanges[id] ?? config.responseRange;
    return {
      id,
      label: config.questions[id] || `题目 ${index + 1}`,
      options: buildOptions(range?.min ?? 1, range?.max ?? 5),
    };
  });

  return (
    <AssessmentForm
      instrument={{
        code: metadata.code,
        name: metadata.name,
        version: metadata.version,
        questions,
        responseRange: {
          min: config.responseRange.min,
          max: config.responseRange.max,
        },
      }}
      apiBaseUrl={CLIENT_API_BASE}
    />
  );
}
