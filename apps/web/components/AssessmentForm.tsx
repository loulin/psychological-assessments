'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  useAccessibilityPrefs,
  useApplyAccessibility,
} from '../app/(assessment)/hooks/useAccessibilityPrefs';
import uiStyles from './ui.module.css';
import assessmentStyles from './AssessmentForm.module.css';

type Question = {
  id: string;
  label: string;
  options?: number[];
};

type InstrumentDetails = {
  code: string;
  name: string;
  version: string;
  questions: Question[];
  responseRange?: {
    min: number;
    max: number;
  };
};

type ProfileState = {
  anonymousCode: string;
  gender: 'male' | 'female' | 'other';
  age: number | null;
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
  age: null,
};

const normalizeBase = (value: string) => (value.endsWith('/') ? value.slice(0, -1) : value);
const BROWSER_BASE_OVERRIDE = process.env.NEXT_PUBLIC_API_BROWSER_BASE_URL;
const GLOBAL_PROFILE_STORAGE_KEY = 'assessment-profile';

const extractErrorMessages = (input: unknown): string[] => {
  const messages: string[] = [];
  const seen = new Set<string>();

  const addMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    messages.push(trimmed);
  };

  const visit = (value: unknown): void => {
    if (value == null) return;

    if (typeof value === 'string') {
      addMessage(value);
      return;
    }

    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }

    if (typeof value === 'object') {
      const record = value as Record<string, unknown>;
      if ('message' in record) {
        visit(record.message);
      }
      if ('messages' in record) {
        visit(record.messages);
      }
      if ('error' in record) {
        visit(record.error);
      }
      if ('errors' in record) {
        visit(record.errors);
      }
    }
  };

  visit(input);

  return messages;
};

export function AssessmentForm({ instrument, apiBaseUrl }: AssessmentFormProps) {
  const router = useRouter();
  const storageKey = useMemo(() => `assessment-${instrument.code}`, [instrument.code]);
  const [currentStep, setCurrentStep] = useState<'profile' | 'questions' | 'review'>('profile');
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [responses, setResponses] = useState<Record<string, number>>({});
  const [profile, setProfile] = useState<ProfileState>({ ...DEFAULT_PROFILE });
  const [prefs, setPrefs] = useAccessibilityPrefs();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<SubmissionError | null>(null);
  const [ageInputValue, setAgeInputValue] = useState('');
  const [ageFieldError, setAgeFieldError] = useState<string | null>(null);

  useApplyAccessibility(prefs);

  const defaultOptions = useMemo(() => {
    const { min = 1, max = 5 } = instrument.responseRange ?? {};
    if (Number.isFinite(min) && Number.isFinite(max) && max >= min) {
      return Array.from({ length: max - min + 1 }, (_, index) => min + index);
    }
    return [1, 2, 3, 4, 5];
  }, [instrument.responseRange]);

  const defaultOptionSet = useMemo(() => new Set(defaultOptions), [defaultOptions]);

  const questionOptionMap = useMemo(() => {
    let longest = defaultOptions.length;
    const map = new Map<string, { options: number[]; set: Set<number> }>();

    instrument.questions.forEach((question) => {
      const sourceOptions =
        question.options && question.options.length > 0 ? question.options : defaultOptions;
      const unique = Array.from(new Set(sourceOptions)).sort((a, b) => a - b);
      map.set(question.id, { options: unique, set: new Set(unique) });
      if (unique.length > longest) {
        longest = unique.length;
      }
    });

    return { map, longest };
  }, [instrument.questions, defaultOptions]);

  const { map: questionOptions } = questionOptionMap;

  const effectiveApiBase = useMemo(() => {
    if (BROWSER_BASE_OVERRIDE && BROWSER_BASE_OVERRIDE.trim().length > 0) {
      return normalizeBase(BROWSER_BASE_OVERRIDE.trim());
    }

    const normalized = normalizeBase(apiBaseUrl);

    if (typeof window === 'undefined') {
      return normalized;
    }

    try {
      const parsed = new URL(normalized);
      if (parsed.hostname === 'api') {
        parsed.hostname = window.location.hostname;

        if (parsed.port === '4000') {
          const fallbackPort = process.env.NEXT_PUBLIC_API_FALLBACK_PORT?.trim();
          if (fallbackPort) {
            parsed.port = fallbackPort;
          } else if (window.location.port === '3000') {
            parsed.port = '4000';
          }
        }

        return normalizeBase(parsed.toString());
      }

      return normalizeBase(parsed.toString());
    } catch {
      return normalized;
    }
  }, [apiBaseUrl]);

  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const nextProfile: ProfileState = { ...DEFAULT_PROFILE };

    const applyProfile = (source: unknown) => {
      if (!source || typeof source !== 'object') return;
      const profileCandidate = source as Record<string, unknown>;

      const anonymousCode = profileCandidate.anonymousCode;
      if (typeof anonymousCode === 'string') {
        nextProfile.anonymousCode = anonymousCode;
      }

      const gender = profileCandidate.gender;
      if (gender === 'male' || gender === 'female' || gender === 'other') {
        nextProfile.gender = gender;
      }

      const educationLevel = profileCandidate.educationLevel;
      if (typeof educationLevel === 'string' && educationLevel.trim().length > 0) {
        nextProfile.educationLevel = educationLevel;
      }

      const maritalStatus = profileCandidate.maritalStatus;
      if (typeof maritalStatus === 'string' && maritalStatus.trim().length > 0) {
        nextProfile.maritalStatus = maritalStatus;
      }

      const rawAge = profileCandidate.age;
      if (rawAge === null || rawAge === undefined) {
        nextProfile.age = null;
      } else if (typeof rawAge === 'number') {
        nextProfile.age = Number.isFinite(rawAge) ? rawAge : null;
      } else if (typeof rawAge === 'string') {
        const trimmed = rawAge.trim();
        if (trimmed === '') {
          nextProfile.age = null;
        } else {
          const numericAge = Number(trimmed);
          nextProfile.age = Number.isFinite(numericAge) ? numericAge : null;
        }
      }
    };

    const globalProfileRaw = window.localStorage.getItem(GLOBAL_PROFILE_STORAGE_KEY);
    if (globalProfileRaw) {
      try {
        const parsedGlobal = JSON.parse(globalProfileRaw) as Partial<ProfileState>;
        applyProfile(parsedGlobal);
      } catch (error) {
        console.warn('无法解析全局基本信息缓存，已忽略', error);
      }
    }

    const stored = window.localStorage.getItem(storageKey);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as {
          responses?: Record<string, number>;
          profile?: ProfileState;
          currentStep?: string;
          currentQuestionIndex?: number;
        };

        if (parsed.responses && typeof parsed.responses === 'object') {
          const sanitized: Record<string, number> = {};
          Object.entries(parsed.responses).forEach(([key, value]) => {
            const numericValue = typeof value === 'number' ? value : Number(value);
            if (!Number.isNaN(numericValue)) {
              sanitized[key] = numericValue;
            }
          });
          setResponses(sanitized);
        }

        if (parsed.profile) {
          applyProfile(parsed.profile);
        }

        if (parsed.currentStep === 'questions' || parsed.currentStep === 'review') {
          setCurrentStep(parsed.currentStep);
        }

        if (typeof parsed.currentQuestionIndex === 'number' && parsed.currentQuestionIndex >= 0) {
          setCurrentQuestionIndex(
            Math.min(parsed.currentQuestionIndex, instrument.questions.length - 1)
          );
        }
      } catch (error) {
        console.warn('无法解析本地缓存，已忽略', error);
      }
    }

    setProfile(nextProfile);
    setAgeInputValue(
      nextProfile.age !== null && !Number.isNaN(nextProfile.age) ? String(nextProfile.age) : ''
    );

    setHydrated(true);
  }, [storageKey, instrument.questions.length]);

  const persistState = useCallback(
    (
      nextResponses: Record<string, number>,
      nextProfile: ProfileState,
      nextStep: typeof currentStep,
      nextQuestionIndex?: number
    ) => {
      if (!hydrated || typeof window === 'undefined') return;
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({
          responses: nextResponses,
          profile: nextProfile,
          currentStep: nextStep,
          currentQuestionIndex: nextQuestionIndex ?? currentQuestionIndex,
        })
      );
      window.localStorage.setItem(GLOBAL_PROFILE_STORAGE_KEY, JSON.stringify(nextProfile));
    },
    [hydrated, storageKey, currentQuestionIndex]
  );

  useEffect(() => {
    persistState(responses, profile, currentStep);
  }, [hydrated, storageKey, responses, profile, currentStep, currentQuestionIndex, persistState]);

  const currentQuestion = instrument.questions[currentQuestionIndex];
  const isCurrentQuestionAnswered = currentQuestion
    ? Boolean(responses[currentQuestion.id])
    : false;

  const nextQuestion = () => {
    if (!isCurrentQuestionAnswered) return;
    if (currentQuestionIndex < instrument.questions.length - 1) {
      const nextIndex = currentQuestionIndex + 1;
      setCurrentQuestionIndex(nextIndex);
      persistState(responses, profile, currentStep, nextIndex);
    }
  };

  const prevQuestion = () => {
    if (currentQuestionIndex > 0) {
      const prevIndex = currentQuestionIndex - 1;
      setCurrentQuestionIndex(prevIndex);
      persistState(responses, profile, currentStep, prevIndex);
    }
  };

  const answeredCount = instrument.questions.reduce(
    (count, question) => (responses[question.id] ? count + 1 : count),
    0
  );

  const progress = Math.round((answeredCount / instrument.questions.length) * 100);

  const firstUnansweredIndex = useMemo(() => {
    return instrument.questions.findIndex((question) => !responses[question.id]);
  }, [instrument.questions, responses]);

  const lastAnsweredIndex = useMemo(() => {
    for (let index = instrument.questions.length - 1; index >= 0; index -= 1) {
      if (responses[instrument.questions[index].id]) {
        return index;
      }
    }
    return -1;
  }, [instrument.questions, responses]);

  const resumeQuestionIndex = useMemo(() => {
    if (instrument.questions.length === 0) {
      return 0;
    }
    if (firstUnansweredIndex >= 0) {
      return firstUnansweredIndex;
    }
    if (lastAnsweredIndex >= 0) {
      return lastAnsweredIndex;
    }
    return 0;
  }, [firstUnansweredIndex, lastAnsweredIndex, instrument.questions.length]);

  const validateProfile = () => {
    if (!profile.anonymousCode.trim()) {
      setSubmissionError({ message: '请填写姓名或编号' });
      return false;
    }
    if (profile.age === null || Number.isNaN(profile.age)) {
      setSubmissionError({ message: '请填写有效的年龄（16-120岁）' });
      return false;
    }
    return true;
  };

  const isProfileFilled =
    Boolean(profile.anonymousCode.trim()) && profile.age !== null && !Number.isNaN(profile.age);

  // 判断是否是返回修改信息（即之前已经填写过且有答题进度）
  const isReturningToEdit = isProfileFilled && Object.keys(responses).length > 0;

  const stepOrder = ['profile', 'questions', 'review'] as const;
  const currentStepIndex = stepOrder.indexOf(currentStep);

  const nextStep = () => {
    if (currentStep === 'profile') {
      if (!validateProfile()) {
        return;
      }

      const hasQuestions = instrument.questions.length > 0;
      const allAnswered = hasQuestions && answeredCount === instrument.questions.length;

      if (!hasQuestions || allAnswered) {
        setCurrentStep('review');
        persistState(responses, profile, 'review', currentQuestionIndex);
        setSubmissionError(null);
        return;
      }

      const targetIndex = Math.min(resumeQuestionIndex, instrument.questions.length - 1);
      setCurrentStep('questions');
      setCurrentQuestionIndex(targetIndex);
      persistState(responses, profile, 'questions', targetIndex);
      setSubmissionError(null);
      return;
    }

    const nextIndex = currentStepIndex + 1;
    if (nextIndex < stepOrder.length) {
      const nextStepValue = stepOrder[nextIndex];
      setCurrentStep(nextStepValue);
      persistState(responses, profile, nextStepValue, currentQuestionIndex);
      setSubmissionError(null);
    }
  };

  const prevStep = () => {
    const prevIndex = currentStepIndex - 1;
    if (prevIndex >= 0) {
      const prevStepValue = stepOrder[prevIndex];
      setCurrentStep(prevStepValue);
      persistState(responses, profile, prevStepValue, currentQuestionIndex);
      setSubmissionError(null);
    }
  };

  const handleResponseChange = (questionId: string, value: number) => {
    const optionSet = questionOptions.get(questionId)?.set ?? defaultOptionSet;
    if (!optionSet.has(value)) {
      return;
    }
    setResponses((prev) => {
      const updated = { ...prev, [questionId]: value };
      persistState(updated, profile, currentStep, currentQuestionIndex);

      // 如果回答了当前题目，自动跳转到下一题（延迟一下给用户看到选择反馈）
      if (
        questionId === currentQuestion?.id &&
        currentQuestionIndex < instrument.questions.length - 1
      ) {
        setTimeout(() => {
          const nextIndex = currentQuestionIndex + 1;
          setCurrentQuestionIndex(nextIndex);
          persistState(updated, profile, currentStep, nextIndex);
        }, 300);
      }

      return updated;
    });
  };

  const handleProfileChange = <Key extends keyof ProfileState>(
    key: Key,
    value: ProfileState[Key]
  ) => {
    setProfile((prev) => {
      const updated = { ...prev, [key]: value };
      persistState(responses, updated, currentStep, currentQuestionIndex);
      return updated;
    });
  };

  const validateBeforeSubmit = () => {
    const missing = instrument.questions.filter((question) => !responses[question.id]);
    if (missing.length > 0) {
      setSubmissionError({ message: `仍有 ${missing.length} 题未作答，请完成后再提交。` });
      return false;
    }

    const outOfRange = instrument.questions.filter((question) => {
      const optionSet = questionOptions.get(question.id)?.set ?? defaultOptionSet;
      const value = responses[question.id];
      return typeof value === 'number' && !optionSet.has(value);
    });

    if (outOfRange.length > 0) {
      setSubmissionError({ message: '部分题目选项无效，请重新选择。' });
      return false;
    }

    if (!profile.anonymousCode.trim()) {
      setSubmissionError({ message: '姓名或编号不能为空。' });
      return false;
    }

    if (profile.age === null || Number.isNaN(profile.age)) {
      setSubmissionError({ message: '请填写有效的年龄（16-120岁）。' });
      return false;
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!validateBeforeSubmit()) {
      return;
    }

    setIsSubmitting(true);
    setSubmissionError(null);

    try {
      const response = await fetch(
        `${effectiveApiBase}/assessments/${instrument.code}/submissions`,
        {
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
        }
      );

      if (response.status === 409) {
        setSubmissionError({ message: '您已提交过本次测评，请等待后台处理。' });
        return;
      }

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        const extractedMessages = extractErrorMessages(data?.message ?? data);
        const message =
          extractedMessages.length > 0 ? extractedMessages.join('；') : '提交失败，请稍后再试';
        throw new Error(message);
      }

      await response.json().catch(() => null);

      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(storageKey);
      }

      router.push(`/complete?code=${instrument.code}`);
    } catch (error) {
      setSubmissionError({
        message: error instanceof Error && error.message ? error.message : '提交失败，请稍后再试',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderTopNavigation = () => (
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
          onClick={() => {
            setCurrentStep('profile');
            persistState(responses, profile, 'profile', currentQuestionIndex);
          }}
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

  const renderProgressHeader = () => (
    <div className={uiStyles.card}>
      {currentStep === 'questions' ? (
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <h1 className="text-lg font-medium text-white">{instrument.name}</h1>
            <div className="text-sm text-slate-400">
              已答{answeredCount}题 · {progress}%完成
            </div>
          </div>
          <div className={assessmentStyles.progressContainer}>
            <div
              className={assessmentStyles.progressBar}
              style={{ width: `${progress}%` }}
              data-progress={progress >= 100 ? '100' : progress >= 75 ? '75' : undefined}
            />
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col gap-4 px-4 pb-16 pt-2">
      {renderTopNavigation()}
      {currentStep === 'questions' && renderProgressHeader()}

      {currentStep === 'profile' && (
        <section className={uiStyles.card}>
          <h2 className="text-lg font-semibold text-white mb-4">基本信息</h2>
          <div className="space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-slate-300 mb-2 block">
                姓名或编号 <span className="text-red-400">*</span>
              </span>
              <input
                required
                type="text"
                value={profile.anonymousCode}
                onChange={(event) => handleProfileChange('anonymousCode', event.target.value)}
                placeholder="用于识别重复提交"
                className={uiStyles.input}
              />
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-300 mb-2 block">
                年龄 <span className="text-red-400">*</span>
              </span>
              <input
                required
                type="number"
                inputMode="numeric"
                pattern="[0-9]*"
                min={16}
                max={120}
                value={ageInputValue}
                onChange={(event) => {
                  const nextValue = event.target.value;
                  setAgeInputValue(nextValue);
                  setSubmissionError(null);

                  if (nextValue.trim() === '') {
                    handleProfileChange('age', null);
                    setAgeFieldError(null);
                    return;
                  }

                  const numericValue = Number(nextValue);

                  if (Number.isNaN(numericValue)) {
                    handleProfileChange('age', null);
                    setAgeFieldError('请输入数字');
                    return;
                  }

                  if (numericValue < 16 || numericValue > 120) {
                    handleProfileChange('age', null);
                    setAgeFieldError('年龄需在16至120岁之间');
                    return;
                  }

                  handleProfileChange('age', numericValue);
                  setAgeFieldError(null);
                }}
                onBlur={() => {
                  if (ageInputValue.trim() === '') {
                    setAgeFieldError('请填写年龄');
                    handleProfileChange('age', null);
                    return;
                  }

                  if (profile.age === null) {
                    setAgeFieldError('年龄需在16至120岁之间');
                  }
                }}
                aria-invalid={ageFieldError ? 'true' : undefined}
                aria-describedby={ageFieldError ? 'age-field-error' : undefined}
                placeholder="请输入您的年龄 (16-120岁)"
                className={`${uiStyles.input} ${ageFieldError ? 'border-rose-500 focus:ring-rose-400' : ''}`}
              />
              {ageFieldError ? (
                <p id="age-field-error" className="mt-2 text-sm text-rose-300">
                  {ageFieldError}
                </p>
              ) : null}
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-300 mb-2 block">
                性别 <span className="text-red-400">*</span>
              </span>
              <select
                value={profile.gender}
                onChange={(event) =>
                  handleProfileChange('gender', event.target.value as ProfileState['gender'])
                }
                className={uiStyles.select}
              >
                <option value="male">男性</option>
                <option value="female">女性</option>
                <option value="other">其他 / 不愿透露</option>
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-300 mb-2 block">
                教育程度（选填）
              </span>
              <select
                value={profile.educationLevel ?? ''}
                onChange={(event) =>
                  handleProfileChange('educationLevel', event.target.value || undefined)
                }
                className={uiStyles.select}
              >
                <option value="">请选择教育程度</option>
                <option value="初中及以下">初中及以下</option>
                <option value="高中/中专">高中/中专</option>
                <option value="大专">大专</option>
                <option value="本科">本科</option>
                <option value="硕士">硕士</option>
                <option value="博士">博士</option>
              </select>
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-300 mb-2 block">
                婚姻状况（选填）
              </span>
              <select
                value={profile.maritalStatus ?? ''}
                onChange={(event) =>
                  handleProfileChange('maritalStatus', event.target.value || undefined)
                }
                className={uiStyles.select}
              >
                <option value="">请选择婚姻状况</option>
                <option value="单身">单身</option>
                <option value="恋爱中">恋爱中</option>
                <option value="已婚">已婚</option>
                <option value="离婚">离婚</option>
                <option value="丧偶">丧偶</option>
              </select>
            </label>

            <div className="border-t border-slate-600 pt-6 mt-6">
              <h3 className="text-lg font-semibold text-white mb-4">无障碍设置</h3>
              <div className="space-y-4">
                <label className="block">
                  <span className="text-sm font-medium text-slate-300 mb-2 block">文字大小</span>
                  <select
                    value={prefs.textScale}
                    onChange={(event) =>
                      setPrefs({
                        ...prefs,
                        textScale: event.target.value as typeof prefs.textScale,
                      })
                    }
                    className={uiStyles.select}
                  >
                    <option value="normal">标准大小</option>
                    <option value="large">大字体</option>
                  </select>
                </label>
              </div>
            </div>
          </div>
        </section>
      )}

      {currentStep === 'questions' && currentQuestion && (
        <section className="space-y-4">
          <div className={uiStyles.card}>
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="flex-1">
                <div className="text-sm text-slate-400 mb-2">
                  问题 {currentQuestionIndex + 1} / {instrument.questions.length}
                </div>
                <h3 className="text-base font-medium text-white leading-relaxed">
                  {currentQuestion.label}
                </h3>
              </div>
              {responses[currentQuestion.id] && (
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-green-500/20 flex items-center justify-center">
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="text-green-400"
                  >
                    <polyline points="20,6 9,17 4,12" />
                  </svg>
                </div>
              )}
            </div>

            {(() => {
              const optionEntry = questionOptions.get(currentQuestion.id);
              const options = optionEntry?.options ?? defaultOptions;

              // 根据题目ID判断所属量表，确定正确的分数标签
              const getScoreLabels = (questionId: string, optionsLength: number) => {
                if (questionId.startsWith('SAS_')) {
                  // SAS焦虑自评量表：4点量表
                  return ['没有或很少时间有', '有时有', '大部分时间有', '绝大部分或全部时间都有'];
                } else if (questionId.startsWith('SDS_')) {
                  // SDS抑郁自评量表：4点量表
                  return ['从无或偶尔', '有时', '经常', '总是如此'];
                } else if (questionId.startsWith('SCL90_')) {
                  // SCL-90症状自评量表：5点量表
                  return ['没有', '很轻', '中度', '偏重', '严重'];
                } else {
                  // 默认通用标签
                  if (optionsLength === 4) {
                    return ['从无或偶尔', '有时', '经常', '总是如此'];
                  } else {
                    return ['没有', '很轻', '中度', '偏重', '严重'];
                  }
                }
              };

              const scoreLabels = getScoreLabels(currentQuestion.id, options.length);

              return (
                <div className="space-y-3">
                  {options.map((score) => (
                    <label key={score} className="block cursor-pointer">
                      <input
                        type="radio"
                        name={currentQuestion.id}
                        value={score}
                        checked={responses[currentQuestion.id] === score}
                        onChange={() => handleResponseChange(currentQuestion.id, score)}
                        className="sr-only"
                        aria-label={`${scoreLabels[score - 1] || `选项${score}`} - 分数${score}`}
                      />
                      <div
                        className={`
                      flex items-center justify-between rounded-xl border-2 p-4 text-sm font-medium transition-all
                      ${
                        responses[currentQuestion.id] === score
                          ? `border-blue-400 bg-blue-900/40 text-white ring-1 ring-blue-400/50 ${assessmentStyles.answeredOption}`
                          : 'border-slate-600 text-slate-400 hover:border-slate-500 hover:bg-slate-600/30'
                      }
                    `}
                      >
                        <span className="flex-1">{scoreLabels[score - 1] || `选项${score}`}</span>
                        <span className="text-lg font-semibold">{score}</span>
                      </div>
                    </label>
                  ))}
                </div>
              );
            })()}
          </div>

          {/* 导航按钮 */}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={prevQuestion}
              disabled={currentQuestionIndex === 0}
              className={`${uiStyles.buttonSecondary} flex-1 ${
                currentQuestionIndex === 0 ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              上一题
            </button>

            {currentQuestionIndex < instrument.questions.length - 1 ? (
              <button
                type="button"
                onClick={nextQuestion}
                disabled={!isCurrentQuestionAnswered}
                className={`${uiStyles.buttonPrimary} flex-1 ${
                  !isCurrentQuestionAnswered ? 'opacity-50 cursor-not-allowed' : ''
                }`}
              >
                下一题
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const nextIndex = currentStepIndex + 1;
                  if (nextIndex < stepOrder.length) {
                    const nextStepValue = stepOrder[nextIndex];
                    setCurrentStep(nextStepValue);
                    persistState(responses, profile, nextStepValue, currentQuestionIndex);
                    setSubmissionError(null);
                  }
                }}
                disabled={answeredCount < instrument.questions.length}
                className={`${uiStyles.buttonPrimary} flex-1 ${
                  answeredCount < instrument.questions.length ? 'opacity-50 cursor-not-allowed' : ''
                }`}
              >
                完成答题
              </button>
            )}
          </div>
        </section>
      )}

      {currentStep === 'review' && (
        <section className={uiStyles.card}>
          <h2 className="text-lg font-semibold text-white mb-4">确认提交</h2>
          <div className="space-y-4">
            <div className="bg-slate-700/50 rounded-lg p-4">
              <h3 className="font-medium text-white mb-2">基本信息</h3>
              <div className="text-sm text-slate-300 space-y-1">
                <p>匿名代号：{profile.anonymousCode}</p>
                <p>年龄：{profile.age !== null ? `${profile.age} 岁` : '未填写'}</p>
                <p>
                  性别：
                  {profile.gender === 'male'
                    ? '男性'
                    : profile.gender === 'female'
                      ? '女性'
                      : '其他'}
                </p>
                {profile.educationLevel && <p>教育程度：{profile.educationLevel}</p>}
                {profile.maritalStatus && <p>婚姻状况：{profile.maritalStatus}</p>}
              </div>
            </div>

            <div className="bg-slate-700/50 rounded-lg p-4">
              <h3 className="font-medium text-white mb-2">测评进度</h3>
              <div className="text-sm text-slate-300">
                已完成 {answeredCount} / {instrument.questions.length} 题 ({progress}%)
              </div>
            </div>

            {answeredCount < instrument.questions.length && (
              <div className="bg-amber-900/20 border border-amber-500/50 rounded-lg p-4">
                <div className="flex items-center gap-2 text-amber-300">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                  <span className="text-sm font-medium">
                    还有 {instrument.questions.length - answeredCount} 题未完成
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {submissionError && (
        <div className="card border border-rose-500/50 bg-rose-950/40" role="alert">
          <div className="flex items-center gap-3">
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-rose-500/20 flex items-center justify-center">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="text-rose-400"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="15" y1="9" x2="9" y2="15" />
                <line x1="9" y1="9" x2="15" y2="15" />
              </svg>
            </div>
            <div className="flex-1">
              <p className="text-sm text-rose-200">{submissionError.message}</p>
            </div>
          </div>
        </div>
      )}

      {currentStep !== 'questions' && (
        <div className="sticky bottom-6 bg-gradient-to-t from-slate-900 via-slate-900/80 to-transparent pt-6">
          <div className="flex gap-3">
            {currentStepIndex > 0 && (
              <button
                type="button"
                onClick={prevStep}
                className={`${uiStyles.buttonSecondary} flex-1`}
                disabled={isSubmitting}
              >
                上一步
              </button>
            )}

            {currentStep === 'review' ? (
              <button
                type="button"
                onClick={handleSubmit}
                className={`${uiStyles.buttonPrimary} flex-1`}
                disabled={isSubmitting || answeredCount < instrument.questions.length}
                aria-busy={isSubmitting}
              >
                {isSubmitting ? (
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>提交中...</span>
                  </div>
                ) : (
                  '确认提交'
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={nextStep}
                className={`${uiStyles.buttonPrimary} flex-1`}
                disabled={currentStep === 'profile' && !isProfileFilled}
              >
                {currentStep === 'profile' && isReturningToEdit ? '继续填写' : '下一步'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
