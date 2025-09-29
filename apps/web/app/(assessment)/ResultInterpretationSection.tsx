'use client';

import React, { useEffect, useMemo, useState } from 'react';
import uiStyles from '../../components/ui.module.css';
import { buildInterpretationEntries, getSeverityDescription } from './submission-status';
import type { SubmissionResultSummary } from './types';

interface ResultInterpretationSectionProps {
  result?: SubmissionResultSummary | null;
  instrumentCode?: string | null;
}

export function ResultInterpretationSection({
  result,
  instrumentCode,
}: ResultInterpretationSectionProps) {
  const [displayResult, setDisplayResult] = useState<SubmissionResultSummary | null>(
    result ?? null
  );

  useEffect(() => {
    if (result || !instrumentCode || typeof window === 'undefined') {
      return;
    }

    const normalized = instrumentCode.toUpperCase();
    const stored = window.localStorage.getItem(`assessment-${normalized}:result`);
    if (!stored) {
      return;
    }

    try {
      const parsed = JSON.parse(stored) as SubmissionResultSummary;
      setDisplayResult(parsed);
    } catch (error) {
      console.warn('解析本地缓存的测评结果失败', error);
    }
  }, [instrumentCode, result]);

  const entries = useMemo(() => {
    if (!displayResult) {
      return [];
    }
    return buildInterpretationEntries(displayResult);
  }, [displayResult]);

  const severitySummary = useMemo(() => {
    if (!displayResult) {
      return undefined;
    }
    return getSeverityDescription(displayResult.severityLevel);
  }, [displayResult]);

  if (!displayResult) {
    return null;
  }

  if (entries.length === 0 && !severitySummary) {
    return null;
  }

  return (
    <section className={`${uiStyles.card} text-sm text-slate-300`}>
      <h2 className="text-lg font-semibold text-white">即时结果解读</h2>
      {severitySummary ? <p className="mt-2 text-sm text-slate-200">{severitySummary}</p> : null}
      {entries.length > 0 ? (
        <ul className="mt-4 space-y-3">
          {entries.map((entry) => (
            <li
              key={entry.key}
              className="rounded-md border border-slate-700/60 bg-slate-800/40 px-4 py-3"
            >
              <div className="text-sm font-semibold text-slate-200">{entry.label}</div>
              <p className="mt-1 text-sm leading-relaxed text-slate-300">{entry.text}</p>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-4 text-xs text-slate-400">
        以上内容不可替代临床诊断。如出现持续或加重的不适，请联系心理咨询机构、精神科或危机干预热线。
      </p>
    </section>
  );
}
