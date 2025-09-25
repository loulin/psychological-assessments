'use client';

import { useEffect, useMemo, useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  consumeSessionToken,
  fetchSessionStatus,
  WechatSessionError,
} from '@/lib/api/wechat-session';
import uiStyles from '@/components/ui.module.css';

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? 'support@example.com';

type ViewState =
  | { kind: 'loading'; message: string }
  | { kind: 'redirecting'; message: string }
  | { kind: 'error'; title: string; description: string; hint?: string };

function buildRedirectPath(target: string, sessionFlag: 'cache' | 'verified'): string {
  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'https://placeholder.local';
    const url = new URL(target, base);
    url.searchParams.set('session', sessionFlag);
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return target;
  }
}

function buildErrorState(error: WechatSessionError): ViewState {
  switch (error.statusCode) {
    case 401:
      return {
        kind: 'error',
        title: '验证链接已过期',
        description: error.message || '验证链接已过期，请重新发送“测评”。',
        hint: '请返回公众号回复“测评”，系统会为你生成新的验证链接。',
      };
    case 410:
      return {
        kind: 'error',
        title: '验证链接已失效',
        description: error.message || '该验证链接已被使用或撤销。',
        hint: '如需继续访问，请重新发送“测评”获取新的链接。',
      };
    case 423:
      return {
        kind: 'error',
        title: '账号已暂时锁定',
        description:
          error.message || '账号处于锁定状态，请按照提示联系人工处理后再试。',
        hint: `如需帮助，请发送邮件至 ${supportEmail} 并注明微信昵称。`,
      };
    case 429:
      return {
        kind: 'error',
        title: '请求过于频繁',
        description: error.message || '系统检测到短时间内的重复请求。',
        hint: '请稍后再试，或直接打开最近收到的验证链接。',
      };
    default:
      return {
        kind: 'error',
        title: '验证暂时不可用',
        description: error.message || '验证服务暂时不可用，请稍后再试。',
        hint: `如持续失败，请联系 ${supportEmail} 获取支持。`,
      };
  }
}

function WechatSessionContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams?.get('token') ?? '';
  const [viewState, setViewState] = useState<ViewState>({
    kind: 'loading',
    message: '正在验证您的身份，请稍候…',
  });

  useEffect(() => {
    let cancelled = false;

    async function handleSessionFlow(): Promise<void> {
      console.info('[wechat-session/page] start', {
        tokenPreview: token ? `${token.slice(0, 4)}...` : null,
      });
      if (!token) {
        setViewState({
          kind: 'error',
          title: '缺少验证信息',
          description: '链接中缺少 token 参数，请返回公众号重新获取验证链接。',
          hint: '回复“测评”后会再次收到验证链接，请在 10 分钟内打开。',
        });
        return;
      }

      try {
        setViewState({ kind: 'loading', message: '正在检查验证状态…' });
        const status = await fetchSessionStatus(token);
        console.info('[wechat-session/page] status response', status);

        if (cancelled) return;

        if (status.cacheValid && !status.needsReverify) {
          setViewState({ kind: 'redirecting', message: '验证已生效，正在跳转…' });
          console.info('[wechat-session/page] using cached session', status);
          router.replace(buildRedirectPath(status.redirectPath || '/', 'cache') as any);
          return;
        }

        setViewState({ kind: 'loading', message: '正在完成本次验证…' });
        const response = await consumeSessionToken(token);
        console.info('[wechat-session/page] consume response', response);
        if (cancelled) return;

        setViewState({ kind: 'redirecting', message: '验证成功，正在为你跳转至量表入口…' });
        router.replace(buildRedirectPath(response.redirectPath || '/', 'verified') as any);
      } catch (error) {
        if (cancelled) return;
        if (error instanceof WechatSessionError) {
          console.warn('[wechat-session/page] request failed', {
            operation: error.operation,
            statusCode: error.statusCode,
            message: error.message,
          });
          setViewState(buildErrorState(error));
        } else {
          console.error('[wechat-session/page] unexpected error', error);
          setViewState({
            kind: 'error',
            title: '验证失败',
            description: '系统暂时无法完成验证，请稍后重试。',
            hint: `如多次失败，请联系 ${supportEmail}。`,
          });
        }
      }
    }

    handleSessionFlow().catch((err) => {
      if (cancelled) return;
      console.error('wechat-session: unexpected failure', err);
      setViewState({
        kind: 'error',
        title: '验证失败',
        description: '系统暂时无法完成验证，请稍后重试。',
        hint: `如多次失败，请联系 ${supportEmail}。`,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [router, token]);


  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-12">
      <section className={uiStyles.card} aria-live={viewState.kind === 'error' ? 'assertive' : 'polite'}>
        <div className={uiStyles.cardHeader}>
          <h1 className="text-2xl font-semibold text-white">微信公众号免密验证</h1>
          <p className="mt-2 text-sm text-slate-300">
            为保障账号安全，验证链接仅能使用一次且 10 分钟内有效。请勿转发给他人。
          </p>
        </div>
        <div className={`${uiStyles.cardBody} space-y-4`}>
          {viewState.kind === 'loading' || viewState.kind === 'redirecting' ? (
            <div>
              <p className="text-base text-slate-200">{viewState.message}</p>
              <p className="mt-2 text-sm text-slate-400">
                如果页面长时间未跳转，请返回公众号重新发送"测评"获取新的验证链接。
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <h2 className="text-xl font-semibold text-white">{viewState.title}</h2>
              <p className="text-sm text-slate-200">{viewState.description}</p>
              {viewState.hint ? (
                <p className="text-sm text-slate-400">{viewState.hint}</p>
              ) : null}
              <div className="pt-2 text-sm text-slate-400">
                <p>返回公众号重新发送“测评”可以再次获取验证链接。</p>
                <p>
                  如需人工协助，可发送邮件至{' '}
                  <Link className="underline" href={`mailto:${supportEmail}`}>
                    {supportEmail}
                  </Link>
                  。
                </p>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default function WechatSessionPage() {
  return (
    <Suspense fallback={
      <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-12">
        <div className="text-center">
          <p className="text-base text-slate-200">正在加载验证页面...</p>
        </div>
      </main>
    }>
      <WechatSessionContent />
    </Suspense>
  );
}
