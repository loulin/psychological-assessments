'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  useAccessibilityPrefs,
  useApplyAccessibility,
} from '../app/(assessment)/hooks/useAccessibilityPrefs';

type Question = {
  id: string;
  label: string;
};

type InstrumentDetails = {
  code: string;
  name: string;
  version: string;
  questions: Question[];
};

type ProfileState = {
  anonymousCode: string;
  gender: 'male' | 'female' | 'other';
  age: number;
  educationLevel?: string;
  maritalStatus?: string;
};

type AssessmentFormProps = {
  instrument: InstrumentDetails;
  apiBaseUrl: string;
};

type SubmissionError = {
  message: string;
};

const DEFAULT_PROFILE: ProfileState = {
  anonymousCode: '',
  gender: 'other',
  age: 25,
};

export function AssessmentForm({ instrument, apiBaseUrl }: AssessmentFormProps) {
  const router = useRouter();
  const storageKey = useMemo(() => `assessment-${instrument.code}`, [instrument.code]);
  const [responses, setResponses] = useState<Record<string, number>>({});
  const [profile, setProfile] = useState<ProfileState>(DEFAULT_PROFILE);
  const [prefs, setPrefs] = useAccessibilityPrefs();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<SubmissionError | null>(null);

  useApplyAccessibility(prefs);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = window.localStorage.getItem(storageKey);
    if (!stored) return;

    try {
      const parsed = JSON.parse(stored) as {
        responses: Record<string, number>;
        profile: ProfileState;
      };
      setResponses(parsed.responses ?? {});
      setProfile(parsed.profile ?? DEFAULT_PROFILE);
    } catch (error) {
      console.warn('无法解析本地缓存，已忽略', error);
    }
  }, [storageKey]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(storageKey, JSON.stringify({ responses, profile }));
  }, [storageKey, responses, profile]);

  const answeredCount = instrument.questions.reduce(
    (count, question) => (responses[question.id] ? count + 1 : count),
    0
  );

  const progress = Math.round((answeredCount / instrument.questions.length) * 100);

  const handleResponseChange = (questionId: string, value: number) => {
    setResponses((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleProfileChange = <Key extends keyof ProfileState>(
    key: Key,
    value: ProfileState[Key]
  ) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
  };

  const validateBeforeSubmit = () => {
    const missing = instrument.questions.filter((question) => !responses[question.id]);
    if (missing.length > 0) {
      setSubmissionError({ message: `仍有 ${missing.length} 题未作答，请完成后再提交。` });
      return false;
    }

    if (!profile.anonymousCode.trim()) {
      setSubmissionError({ message: '匿名代号不能为空。' });
      return false;
    }

    if (!profile.age || Number.isNaN(profile.age)) {
      setSubmissionError({ message: '请填写有效的年龄。' });
      return false;
    }

    return true;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!validateBeforeSubmit()) {
      return;
    }

    setIsSubmitting(true);
    setSubmissionError(null);

    try {
      const response = await fetch(`${apiBaseUrl}/assessments/${instrument.code}/submissions`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          instrumentVersion: instrument.version,
          responses,
          profile,
        }),
      });

      if (response.status === 409) {
        setSubmissionError({ message: '您已提交过本次测评，请等待后台处理。' });
        setIsSubmitting(false);
        return;
      }

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data?.message || '提交失败，请稍后再试');
      }

      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(storageKey);
      }

      router.push(`/complete?code=${instrument.code}`);
    } catch (error) {
      setSubmissionError({ message: (error as Error).message });
      setIsSubmitting(false);
    }
  };

  return (
    <form
      className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-4 pb-16 pt-10"
      onSubmit={handleSubmit}
    >
      <header className="card" aria-labelledby="assessment-title">
        <div className="card-header">
          <div>
            <div className="badge">匿名测评</div>
            <h1 id="assessment-title" className="mt-2 text-2xl font-semibold">
              {instrument.name}
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              共有 {instrument.questions.length} 题，请根据最近一周的实际感受作答。
            </p>
            <div className="mt-4 text-sm text-slate-300">
              已完成 {answeredCount}/{instrument.questions.length} 题（{progress}%）
            </div>
          </div>
        </div>
      </header>

      <section className="card">
        <h2 className="text-lg font-semibold">无障碍偏好</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col text-sm">
            <span>文字大小</span>
            <select
              value={prefs.textScale}
              onChange={(event) =>
                setPrefs({ ...prefs, textScale: event.target.value as typeof prefs.textScale })
              }
              className="mt-1 rounded-md border border-slate-600 bg-slate-900 p-2 text-slate-100 focus:border-sky-400 focus:outline-none"
            >
              <option value="normal">标准</option>
              <option value="large">放大</option>
            </select>
          </label>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={prefs.highContrast}
              onChange={(event) => setPrefs({ ...prefs, highContrast: event.target.checked })}
              className="h-4 w-4 accent-sky-400"
            />
            高对比度模式
          </label>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={prefs.crisisShortcut}
              onChange={(event) => setPrefs({ ...prefs, crisisShortcut: event.target.checked })}
              className="h-4 w-4 accent-sky-400"
            />
            首页显示危机资源捷径
          </label>
        </div>
      </section>

      <section className="card">
        <h2 className="text-lg font-semibold">作答人信息</h2>
        <div className="mt-4 flex flex-col gap-4">
          <label className="flex flex-col text-sm">
            <span>匿名代号（用于重复识别）</span>
            <input
              required
              type="text"
              value={profile.anonymousCode}
              onChange={(event) => handleProfileChange('anonymousCode', event.target.value)}
              className="mt-1 rounded-md border border-slate-600 bg-slate-900 p-2 text-slate-100 focus:border-sky-400 focus:outline-none"
            />
          </label>

          <label className="flex flex-col text-sm">
            <span>年龄</span>
            <input
              required
              type="number"
              min={18}
              max={120}
              value={profile.age}
              onChange={(event) => {
                const value = Number(event.target.value);
                handleProfileChange('age', Number.isNaN(value) ? 0 : value);
              }}
              className="mt-1 rounded-md border border-slate-600 bg-slate-900 p-2 text-slate-100 focus:border-sky-400 focus:outline-none"
            />
          </label>

          <label className="flex flex-col text-sm">
            <span>性别</span>
            <select
              value={profile.gender}
              onChange={(event) =>
                handleProfileChange('gender', event.target.value as ProfileState['gender'])
              }
              className="mt-1 rounded-md border border-slate-600 bg-slate-900 p-2 text-slate-100 focus:border-sky-400 focus:outline-none"
            >
              <option value="male">男性</option>
              <option value="female">女性</option>
              <option value="other">其他 / 不愿透露</option>
            </select>
          </label>

          <label className="flex flex-col text-sm">
            <span>教育程度（选填）</span>
            <input
              type="text"
              value={profile.educationLevel ?? ''}
              onChange={(event) =>
                handleProfileChange('educationLevel', event.target.value || undefined)
              }
              className="mt-1 rounded-md border border-slate-600 bg-slate-900 p-2 text-slate-100 focus:border-sky-400 focus:outline-none"
            />
          </label>

          <label className="flex flex-col text-sm">
            <span>婚姻状况（选填）</span>
            <input
              type="text"
              value={profile.maritalStatus ?? ''}
              onChange={(event) =>
                handleProfileChange('maritalStatus', event.target.value || undefined)
              }
              className="mt-1 rounded-md border border-slate-600 bg-slate-900 p-2 text-slate-100 focus:border-sky-400 focus:outline-none"
            />
          </label>
        </div>
      </section>

      <section className="flex flex-col gap-4" aria-live="polite">
        {instrument.questions.map((question) => (
          <fieldset key={question.id} className="card">
            <legend className="mb-3 font-semibold">{question.label}</legend>
            <div className="flex justify-between gap-2 text-sm text-slate-200">
              {[1, 2, 3, 4, 5].map((score) => (
                <label key={score} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-xs">{score}</span>
                  <input
                    type="radio"
                    name={question.id}
                    value={score}
                    checked={responses[question.id] === score}
                    onChange={() => handleResponseChange(question.id, score)}
                    className="h-5 w-5 accent-sky-400"
                    aria-checked={responses[question.id] === score}
                  />
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </section>

      {submissionError && (
        <div
          className="card border border-rose-500 bg-rose-950/40 text-sm text-rose-200"
          role="alert"
        >
          {submissionError.message}
        </div>
      )}

      <div className="sticky bottom-6 flex justify-end">
        <button
          type="submit"
          className="button-primary"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
        >
          {isSubmitting ? '提交中...' : '提交量表'}
        </button>
      </div>
    </form>
  );
}
