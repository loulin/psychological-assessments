'use client';

import React, { useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import uiStyles from '../../components/ui.module.css';

interface ResultActionButtonsProps {
  instrumentCode?: string | null;
  additionalCodes?: string[];
}

const normalizeCode = (code: string) => code.toUpperCase();
const normalizeBase = (value: string) => (value.endsWith('/') ? value.slice(0, -1) : value);

const API_BASE = normalizeBase(
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1'
);

export function ResultActionButtons({ instrumentCode, additionalCodes }: ResultActionButtonsProps) {
  const router = useRouter();

  const handleRetake = useCallback(async () => {
    if (!instrumentCode) return;

    const codes = new Set<string>();
    codes.add(normalizeCode(instrumentCode));
    additionalCodes?.forEach((code) => {
      if (code) {
        codes.add(normalizeCode(code));
      }
    });

    try {
      await Promise.allSettled(
        Array.from(codes, (code) =>
          fetch(`${API_BASE}/assessments/${code}/submissions/me`, {
            method: 'DELETE',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
            },
          })
        )
      );
    } catch (error) {
      console.warn('清理历史测评记录失败', error);
    }

    if (typeof window !== 'undefined') {
      codes.forEach((code) => {
        window.localStorage.removeItem(`assessment-${code}`);
        window.localStorage.removeItem(`assessment-${code}:result`);
      });
    }

    const [primary] = codes;
    router.push(`/${primary}`);
    router.refresh();
  }, [instrumentCode, additionalCodes, router]);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
      <Link
        className={uiStyles.buttonSecondary}
        href={{ pathname: '/', query: { auth: 'refresh' } }}
      >
        返回量表列表
      </Link>
      {instrumentCode ? (
        <button type="button" className={uiStyles.buttonPrimary} onClick={handleRetake}>
          重新测评
        </button>
      ) : null}
    </div>
  );
}
