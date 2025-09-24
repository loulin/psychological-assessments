import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import {
  loadInstrumentConfig,
  listInstrumentMetadata,
  type InstrumentCode,
} from '@psych-assessments/scoring';
import { AssessmentForm } from '../../../components/AssessmentForm';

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
