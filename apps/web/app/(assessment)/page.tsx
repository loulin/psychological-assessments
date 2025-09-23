import { cookies } from 'next/headers';
import Image from 'next/image';
import Link from 'next/link';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CrisisShortcut } from './CrisisShortcut';

interface AssessmentSummary {
  code: string;
  name: string;
  type: 'self_report';
  version: string;
  itemCount: number;
  estimatedMinutes: number;
  references: string[];
}

interface SubmissionStatus {
  completed: boolean;
  completedAt?: string;
  instrumentCodes: string[];
}

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1';

async function loadConsentMarkdown(): Promise<string> {
  const filePath = path.join(process.cwd(), 'apps/web/content/consent.md');
  return fs.readFile(filePath, 'utf-8');
}

async function fetchAssessments(token: string | undefined): Promise<AssessmentSummary[]> {
  if (!token) {
    return [];
  }

  try {
    const response = await fetch(`${API_BASE}/assessments`, {
      headers: {
        Cookie: `wx_openid_token=${token}`,
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      return [];
    }

    return (await response.json()) as AssessmentSummary[];
  } catch (error) {
    console.error('获取量表列表失败', error);
    return [];
  }
}

async function fetchSubmissionStatus(token: string | undefined): Promise<SubmissionStatus | null> {
  if (!token) {
    return null;
  }

  try {
    const response = await fetch(`${API_BASE}/submissions/me`, {
      headers: {
        Cookie: `wx_openid_token=${token}`,
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      return null;
    }

    return (await response.json()) as SubmissionStatus;
  } catch (error) {
    console.error('获取作答状态失败', error);
    return null;
  }
}

export default async function AssessmentHomePage({
  searchParams,
}: {
  searchParams?: { auth?: string };
}) {
  const consentMarkdown = await loadConsentMarkdown();
  const cookieStore = cookies();
  const token = cookieStore.get('wx_openid_token')?.value;

  const [assessments, status] = await Promise.all([
    fetchAssessments(token),
    fetchSubmissionStatus(token),
  ]);

  const completed = status?.completed ?? false;

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-4 pb-16 pt-10">
      <header className="card" aria-labelledby="hero-title">
        <div className="card-header">
          <div>
            <div className="badge">匿名测评</div>
            <h1 id="hero-title" className="mt-2 text-2xl font-semibold">
              微信心理量表测评平台
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              通过 SAS、SDS、SCL-90 量表快速了解当前情绪状态，所有数据仅保留 30 天。
            </p>
          </div>
          <Image
            src="https://cdn.jsdelivr.net/gh/tabler/tabler-icons@3.7.0/icons-outline/brain.svg"
            alt="心理健康图标"
            width={56}
            height={56}
            priority
          />
        </div>
        <div className="card-actions">
          {token ? (
            <a href="#available" className="button-primary" aria-label="跳转到量表列表">
              查看量表
            </a>
          ) : (
            <Link
              href="/api/wechat/callback?code=mock"
              className="button-primary"
              aria-label="继续测评"
            >
              继续测评
            </Link>
          )}
          <a href="#crisis-resources" className="button-secondary" aria-label="查看危机资源">
            危机资源
          </a>
        </div>
      </header>

      <CrisisShortcut />

      {completed && (
        <section className="card" aria-live="polite">
          <h2 className="text-xl font-semibold">您似乎已经完成过本次测评</h2>
          <p className="mt-2 text-sm text-slate-300">
            如果您仍感到焦虑或抑郁，建议尽快联系专业机构或咨询热线，必要时寻求线下帮助。
          </p>
        </section>
      )}

      {searchParams?.auth === 'required' && (
        <section
          className="card border border-amber-500 bg-amber-900/30 text-sm text-amber-100"
          role="alert"
        >
          为了保护数据安全，请先通过微信授权后再访问量表列表。
        </section>
      )}

      <section className="card" aria-labelledby="consent-heading">
        <h2 id="consent-heading" className="text-xl font-semibold">
          知情同意与隐私说明
        </h2>
        <div className="markdown-body">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{consentMarkdown}</ReactMarkdown>
        </div>
      </section>

      {token ? (
        <section id="available" className="flex flex-col gap-4" aria-live="polite">
          <h2 className="text-xl font-semibold">可参与的量表</h2>
          {assessments.length === 0 ? (
            <div className="card text-sm text-slate-300">当前无法获取量表列表，请稍后重试。</div>
          ) : (
            assessments.map((assessment) => (
              <article key={assessment.code} className="card">
                <div className="flex flex-col gap-2">
                  <header>
                    <div className="badge">
                      {assessment.type === 'self_report' ? '自评' : '量表'}
                    </div>
                    <h3 className="mt-2 text-lg font-semibold">{assessment.name}</h3>
                    <p className="text-sm text-slate-300">
                      共 {assessment.itemCount} 题，预计 {assessment.estimatedMinutes} 分钟。
                    </p>
                  </header>
                  <div className="text-xs text-slate-400">
                    参考文献：{assessment.references.join('；') || '内部资料'}
                  </div>
                  <div className="card-actions">
                    <Link
                      href={`/${assessment.code}`}
                      className="button-primary"
                      aria-label={`开始 ${assessment.name}`}
                    >
                      开始测评
                    </Link>
                  </div>
                </div>
              </article>
            ))
          )}
        </section>
      ) : (
        <section className="card text-sm text-slate-300">
          点击“继续测评”将跳转到微信授权页面，授权后即可查看量表列表并开始作答。
        </section>
      )}
    </main>
  );
}
