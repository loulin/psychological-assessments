import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { loadInstrumentConfig } from '@psych-assessments/scoring/src/config-loader';
import { listInstrumentMetadata, type InstrumentCode } from '@psych-assessments/scoring';
import { AssessmentForm } from '../../../components/AssessmentForm';

const SUPPORTED_CODES = ['SAS', 'SDS', 'SCL90'] as const;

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
  const questions = config.items.map((id, index) => ({
    id,
    label: `题目 ${index + 1}`,
  }));

  return (
    <AssessmentForm
      instrument={{
        code: metadata.code,
        name: metadata.name,
        version: metadata.version,
        questions,
      }}
      apiBaseUrl={process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1'}
    />
  );
}
