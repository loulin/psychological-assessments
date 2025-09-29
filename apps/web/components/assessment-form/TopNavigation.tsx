import React from 'react';
import Link from 'next/link';
import type { StepKey } from './types';

interface TopNavigationProps {
  currentStep: StepKey;
  onEditProfile(): void;
}

export function TopNavigation({ currentStep, onEditProfile }: TopNavigationProps) {
  return (
    <div className="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-3 border-b border-slate-700/60 bg-slate-900/95 px-4 py-2 backdrop-blur-sm">
      <Link
        href="/"
        className="flex items-center gap-2 rounded-md px-2 py-1 text-sm font-medium text-slate-200 transition-colors hover:text-white"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
        >
          <path d="M19 12H5" />
          <path d="M12 19l-7-7 7-7" />
        </svg>
        <span>返回首页</span>
      </Link>

      {(currentStep === 'questions' || currentStep === 'review') && (
        <button
          type="button"
          onClick={onEditProfile}
          className="flex items-center gap-2 rounded-md bg-transparent px-2 py-1 text-sm font-medium text-slate-200 transition-colors hover:text-white"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
          </svg>
          <span>修改信息</span>
        </button>
      )}
    </div>
  );
}
