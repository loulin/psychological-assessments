import { cookies } from 'next/headers';
import Link from 'next/link';
import { CrisisShortcut } from './CrisisShortcut';
import uiStyles from '../../components/ui.module.css';
import { ConsentNotice } from '../../components/ConsentNotice';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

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

const normalizeBase = (url: string) => (url.endsWith('/') ? url.slice(0, -1) : url);

const rawServerApiBase =
  process.env.INTERNAL_API_BASE_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  'http://localhost:4000/api/v1';

const SERVER_API_BASE = normalizeBase(rawServerApiBase);
const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? 'support@example.com';

// 开发环境测试数据
const DEVELOPMENT_ASSESSMENTS: AssessmentSummary[] = [
  {
    code: 'SAS',
    name: '焦虑自评量表 (SAS)',
    type: 'self_report',
    version: '1.0',
    itemCount: 20,
    estimatedMinutes: 5,
    references: ['Zung, W.W.K. (1971)'],
  },
  {
    code: 'SDS',
    name: '抑郁自评量表 (SDS)',
    type: 'self_report',
    version: '1.0',
    itemCount: 20,
    estimatedMinutes: 5,
    references: ['Zung, W.W.K. (1965)'],
  },
  {
    code: 'SCL90',
    name: '症状自评量表-90 (SCL-90)',
    type: 'self_report',
    version: '1.0',
    itemCount: 90,
    estimatedMinutes: 15,
    references: ['Derogatis, L.R. (1977)'],
  },
];

async function fetchAssessments(token: string | undefined): Promise<AssessmentSummary[]> {
  // 在开发环境中返回测试数据
  if (process.env.NODE_ENV === 'development') {
    return DEVELOPMENT_ASSESSMENTS;
  }

  if (!token) {
    return [];
  }

  try {
    const response = await fetch(`${SERVER_API_BASE}/assessments`, {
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
  // 在开发环境中返回空状态，显示所有量表都可以开始测试
  if (process.env.NODE_ENV === 'development') {
    return {
      completed: false,
      instrumentCodes: [],
    };
  }

  if (!token) {
    return null;
  }

  try {
    const response = await fetch(`${SERVER_API_BASE}/submissions/me`, {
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
  searchParams?: { auth?: string; session?: string };
}) {
  const cookieStore = cookies();
  let token = cookieStore.get('wx_openid_token')?.value;

  // 在开发环境中模拟一个token
  if (process.env.NODE_ENV === 'development' && !token) {
    token = 'dev-mock-token';
  }

  const [assessments, status] = await Promise.all([
    fetchAssessments(token),
    fetchSubmissionStatus(token),
  ]);

  const completedCodes = new Set(status?.instrumentCodes ?? []);
  const skipConsentHero = Boolean(
    token && (searchParams?.session === 'cache' || searchParams?.session === 'verified')
  );

  const combinedAssessmentPath = '/MHC';
  const isDevelopment = process.env.NODE_ENV === 'development';
  const showLegacyList = isDevelopment || false;

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-4 pb-16 pt-8">
      {!skipConsentHero ? (
        <header className={uiStyles.card} aria-labelledby="hero-title">
          <div className={uiStyles.cardHeader}>
            <div className="flex-1">
              <div className={uiStyles.badge}>匿名测评</div>
              <h1 id="hero-title" className="mt-3 text-2xl font-semibold text-white">
                心理健康测评
              </h1>
              <p className="mt-3 text-base text-slate-300 leading-relaxed">
                综合评估焦虑、抑郁与身心症状，一次完成多维心理健康筛查
              </p>
              <div className="mt-4 flex items-center gap-2 text-sm text-slate-400">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 6v6l4 2" />
                </svg>
                <span>约 5-15 分钟</span>
                <span className="mx-2">•</span>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <circle cx="12" cy="16" r="1" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <span>数据加密保护</span>
              </div>
            </div>
            <div className="flex-shrink-0">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 border border-blue-500/30 flex items-center justify-center backdrop-blur-sm">
                <svg
                  width="32"
                  height="32"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  className="text-blue-400"
                >
                  <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                  <circle cx="12" cy="19" r="3" />
                </svg>
              </div>
            </div>
          </div>
          <div className={uiStyles.cardActions}>
            {token ? (
              <Link
                href={combinedAssessmentPath}
                className={`${uiStyles.buttonPrimary} w-full`}
                aria-label="开始心理健康测评"
              >
                开始测评
              </Link>
            ) : (
              <Link
                href="/wechat/callback?code=mock"
                className={`${uiStyles.buttonPrimary} w-full`}
                aria-label="微信授权后开始测评"
              >
                微信授权开始
              </Link>
            )}
          </div>
        </header>
      ) : (
        <section className={`${uiStyles.card} bg-emerald-500/10 border border-emerald-400/30`}>
          <div className={uiStyles.cardHeader}>
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="text-emerald-300"
                >
                  <path d="M9 12l2 2 4-4" />
                  <circle cx="12" cy="12" r="10" />
                </svg>
              </div>
              <div className="flex-1">
                <p className="text-sm text-emerald-200">已为你自动完成身份验证</p>
                <h1 className="mt-1 text-2xl font-semibold text-white">欢迎回来</h1>
                <p className="mt-2 text-sm text-emerald-100">
                  你可以直接继续心理健康综合测评，相关隐私说明与危机提示仍可随时查看。
                </p>
              </div>
            </div>
          </div>
          <div className={uiStyles.cardActions}>
            <Link
              href={combinedAssessmentPath}
              className={`${uiStyles.buttonPrimary} w-full`}
              aria-label="继续心理健康测评"
            >
              继续测评
            </Link>
          </div>
        </section>
      )}

      <CrisisShortcut />

      {searchParams?.auth === 'required' && (
        <section
          className={`${uiStyles.card} border border-amber-500/50 bg-amber-900/20`}
          role="alert"
        >
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center mt-1">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="text-amber-400"
              >
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-amber-300">需要授权</h3>
              <p className="mt-1 text-sm text-amber-100">
                为了数据安全，请先通过微信授权后再开始测评
              </p>
            </div>
          </div>
        </section>
      )}

      {token && showLegacyList && (
        <section id="available" className="flex flex-col gap-4" aria-live="polite">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-white">测评量表</h2>
            <div className="text-sm text-slate-400">{assessments.length} 个量表可用</div>
          </div>

          {assessments.length === 0 ? (
            <div className={`${uiStyles.card} text-center py-8`}>
              <div className="w-12 h-12 rounded-full bg-slate-500/20 flex items-center justify-center mx-auto mb-3">
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="text-slate-400"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              </div>
              <p className="text-sm text-slate-300">当前无法获取量表列表，请稍后重试</p>
            </div>
          ) : (
            <div className="grid gap-4">
              {assessments.map((assessment) => {
                const isCompleted = completedCodes.has(assessment.code);

                return (
                  <article
                    key={assessment.code}
                    className={`${uiStyles.card} group cursor-pointer hover:border-blue-500/50 transition-all duration-300`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <div className={`${uiStyles.badge} text-xs`}>
                            {assessment.type === 'self_report' ? '自评量表' : '量表'}
                          </div>
                          {isCompleted && (
                            <span
                              className={`${uiStyles.badge} text-xs bg-emerald-500/15 text-emerald-300 border-emerald-400/20`}
                            >
                              已完成
                            </span>
                          )}
                          <div className="text-xs text-slate-400">{assessment.itemCount} 题</div>
                        </div>
                        <h3 className="text-lg font-semibold text-white mb-2 group-hover:text-blue-300 transition-colors">
                          {assessment.name}
                        </h3>
                        <p className="text-sm text-slate-300 mb-3 leading-relaxed">
                          预计完成时间 {assessment.estimatedMinutes}{' '}
                          分钟，请根据最近一周的实际感受作答
                        </p>
                        {assessment.references.length > 0 && (
                          <div className="text-xs text-slate-400 mb-4">
                            参考：{assessment.references.join('、')}
                          </div>
                        )}
                      </div>
                      <div className="flex-shrink-0">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 border border-blue-500/30 flex items-center justify-center group-hover:scale-105 transition-transform">
                          <svg
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            className="text-blue-400"
                          >
                            <path d="M9 12l2 2 4-4" />
                            <path d="M21 12c.552 0 1-.448 1-1V5c0-.552-.448-1-1-1H3c-.552 0-1 .448-1 1v6c0 .552.448 1 1 1h18zM21 12v7c0 .552-.448 1-1 1H3c-.552 0-1-.448-1-1v-7" />
                          </svg>
                        </div>
                      </div>
                    </div>
                    <div className={`${uiStyles.cardActions} mt-4`}>
                      {isCompleted ? (
                        <Link
                          href={`/complete?code=${assessment.code}`}
                          className={`${uiStyles.buttonSecondary} w-full`}
                          aria-label={`查看 ${assessment.name} 已完成的测评提示`}
                        >
                          查看完成提示
                        </Link>
                      ) : (
                        <Link
                          href={`/${assessment.code}`}
                          className={`${uiStyles.buttonPrimary} w-full`}
                          aria-label={`开始 ${assessment.name} 测评`}
                        >
                          开始测评
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <section className={uiStyles.card} aria-labelledby="consent-heading">
        <details className="group">
          <summary className="flex items-center justify-between cursor-pointer list-none">
            <h2 id="consent-heading" className="text-lg font-semibold text-white">
              隐私协议与使用说明
            </h2>
            <div className="w-6 h-6 rounded-full bg-slate-500/20 flex items-center justify-center group-open:rotate-180 transition-transform">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="text-slate-400"
              >
                <polyline points="6,9 12,15 18,9" />
              </svg>
            </div>
          </summary>
          <div className="mt-4 text-sm text-slate-300 leading-relaxed">
            <ConsentNotice />
          </div>
        </details>
      </section>

      {!token && (
        <section className={`${uiStyles.card} text-center`}>
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 border border-blue-500/30 flex items-center justify-center mx-auto mb-4">
            <svg
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="text-blue-400"
            >
              <path d="M8 21l4-7 4 7" />
              <path d="M12 21v-7" />
              <path d="M12 14V3" />
              <path d="M8 7l4-4 4 4" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-white mb-2">微信授权登录</h3>
          <p className="text-sm text-slate-300 mb-4 leading-relaxed">
            为了保护您的隐私和数据安全，请先完成微信授权，然后即可开始心理量表测评
          </p>
          <div className="text-sm text-slate-300 text-left bg-slate-900/40 border border-slate-700/40 rounded-xl px-4 py-3 mb-4">
            <p className="font-medium text-slate-200">首次使用须知</p>
            <ul className="mt-2 list-disc space-y-2 pl-5">
              <li>在微信中关注官方账号「心理测评中心」</li>
              <li>向公众号发送关键词 “测评” 获取免密验证链接</li>
              <li>点击链接完成授权后返回本页面开始测评</li>
            </ul>
          </div>
          <Link
            href="/wechat/callback?code=mock"
            className={`${uiStyles.buttonPrimary} w-full`}
            aria-label="前往微信授权页面"
          >
            立即授权
          </Link>
        </section>
      )}

      <footer className={`${uiStyles.card} text-sm text-slate-300`} aria-label="支持联系信息">
        <p>
          如需人工协助，请发送邮件至{' '}
          <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>
            {SUPPORT_EMAIL}
          </a>
          ，我们会尽快回复。
        </p>
      </footer>
    </main>
  );
}
