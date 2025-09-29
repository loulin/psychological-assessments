'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Route } from 'next';
import {
  useAccessibilityPrefs,
  useApplyAccessibility,
} from '../app/(assessment)/hooks/useAccessibilityPrefs';
import { ProfileStep } from './assessment-form/ProfileStep';
import { QuestionStep } from './assessment-form/QuestionStep';
import { ReviewStep } from './assessment-form/ReviewStep';
import { TopNavigation } from './assessment-form/TopNavigation';
import { ProgressHeader } from './assessment-form/ProgressHeader';
import { SubmissionErrorAlert } from './assessment-form/SubmissionErrorAlert';
import { FormFooter } from './assessment-form/FormFooter';
import type {
  AccessibilityPrefs,
  InstrumentDetails,
  ProfileState,
  Question,
  QuestionOptionInfo,
  QuestionOptionMap,
  StepKey,
  SubmissionError,
} from './assessment-form/types';
import type { SubmissionResponsePayload, SubmissionResultSummary } from '../app/(assessment)/types';

const DEFAULT_PROFILE: ProfileState = {
  anonymousCode: '',
  gender: 'other',
  age: null,
  contactInfo: '',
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

interface AssessmentFormProps {
  instrument: InstrumentDetails;
  apiBaseUrl: string;
}

interface SubmissionStatusClientPayload {
  completed?: boolean;
  instrumentCodes?: string[];
  result?: SubmissionResultSummary;
}

export function AssessmentForm({ instrument, apiBaseUrl }: AssessmentFormProps) {
  const router = useRouter();
  const storageKey = useMemo(() => `assessment-${instrument.code}`, [instrument.code]);
  const resultStorageKey = useMemo(() => `${storageKey}:result`, [storageKey]);
  const [currentStep, setCurrentStep] = useState<StepKey>('profile');
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [responses, setResponses] = useState<Record<string, number>>({});
  const [profile, setProfile] = useState<ProfileState>({ ...DEFAULT_PROFILE });
  const [prefs, setPrefs] = useAccessibilityPrefs();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState<SubmissionError | null>(null);
  const [ageInputValue, setAgeInputValue] = useState('');
  const [ageFieldError, setAgeFieldError] = useState<string | null>(null);
  const initialRedirectHandledRef = useRef(false);

  useApplyAccessibility(prefs);

  const defaultOptions = useMemo(() => {
    const { min = 1, max = 5 } = instrument.responseRange ?? {};
    if (Number.isFinite(min) && Number.isFinite(max) && max >= min) {
      return Array.from({ length: max - min + 1 }, (_, index) => min + index);
    }
    return [1, 2, 3, 4, 5];
  }, [instrument.responseRange]);

  const defaultOptionSet = useMemo(() => new Set(defaultOptions), [defaultOptions]);

  const questionOptionMap = useMemo<QuestionOptionMap>(() => {
    let longest = defaultOptions.length;
    const map = new Map<string, QuestionOptionInfo>();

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

  const storeResultLocally = useCallback(
    (result?: SubmissionResultSummary | null) => {
      if (typeof window === 'undefined' || !result) {
        return;
      }

      try {
        window.localStorage.setItem(resultStorageKey, JSON.stringify(result));
      } catch (error) {
        console.warn('缓存测评结果失败', error);
      }
    },
    [resultStorageKey]
  );

  const fetchAndCacheLatestResult = useCallback(async () => {
    if (typeof window === 'undefined') {
      return false;
    }

    try {
      const response = await fetch(`${effectiveApiBase}/submissions/me`, {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        return false;
      }

      const statusPayload = (await response.json()) as SubmissionStatusClientPayload;
      const latestResult = statusPayload?.result;
      if (
        latestResult &&
        latestResult.instrumentCode?.toUpperCase() === instrument.code.toUpperCase()
      ) {
        storeResultLocally(latestResult);
        return true;
      }
    } catch (error) {
      console.warn('获取已存在的测评结果失败', error);
    }

    return false;
  }, [effectiveApiBase, instrument.code, storeResultLocally]);

  const clearLocalProgress = useCallback(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(storageKey);
  }, [storageKey]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    if (initialRedirectHandledRef.current) {
      return;
    }

    initialRedirectHandledRef.current = true;

    const currentUrl = new URL(window.location.href);
    const shouldReset = currentUrl.searchParams.get('reset') === '1';

    if (shouldReset) {
      window.localStorage.removeItem(storageKey);
      window.localStorage.removeItem(resultStorageKey);
      currentUrl.searchParams.delete('reset');

      const nextQuery = currentUrl.searchParams.toString();
      const nextUrl = `${currentUrl.pathname}${nextQuery ? `?${nextQuery}` : ''}${currentUrl.hash}`;
      const targetRoute = (
        nextUrl && nextUrl.length > 0 ? nextUrl : `/${instrument.code}`
      ) as Route;
      router.replace(targetRoute);
      return;
    }

    const storedResult = window.localStorage.getItem(resultStorageKey);
    if (storedResult) {
      router.replace(`/complete?code=${instrument.code}&session=cache`);
    }
  }, [instrument.code, resultStorageKey, router, storageKey]);

  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (window.localStorage.getItem(resultStorageKey)) {
      setHydrated(true);
      return;
    }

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

      const contactInfo = profileCandidate.contactInfo;
      if (typeof contactInfo === 'string' && contactInfo.trim().length > 0) {
        nextProfile.contactInfo = contactInfo;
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
          currentStep?: StepKey;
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
  }, [storageKey, instrument.questions.length, resultStorageKey]);

  const persistState = useCallback(
    (
      nextResponses: Record<string, number>,
      nextProfile: ProfileState,
      nextStep: StepKey,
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
  }, [persistState, responses, profile, currentStep]);

  const currentQuestion: Question | undefined = instrument.questions[currentQuestionIndex];
  const isCurrentQuestionAnswered = currentQuestion
    ? Boolean(responses[currentQuestion.id])
    : false;

  const nextQuestion = () => {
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

  const progress = instrument.questions.length
    ? Math.round((answeredCount / instrument.questions.length) * 100)
    : 0;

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

  const isReturningToEdit = isProfileFilled && Object.keys(responses).length > 0;

  const stepOrder: StepKey[] = ['profile', 'questions', 'review'];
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

  const handleAgeInputChange = (nextValue: string) => {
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
  };

  const handleAgeBlur = () => {
    if (ageInputValue.trim() === '') {
      setAgeFieldError('请填写年龄');
      handleProfileChange('age', null);
      return;
    }

    if (profile.age === null) {
      setAgeFieldError('年龄需在16至120岁之间');
    }
  };

  const handleAnonymousCodeChange = (value: string) => {
    handleProfileChange('anonymousCode', value);
  };

  const handleGenderChange = (value: ProfileState['gender']) => {
    handleProfileChange('gender', value);
  };

  const handleEducationChange = (value?: string) => {
    handleProfileChange('educationLevel', value);
  };

  const handleMaritalStatusChange = (value?: string) => {
    handleProfileChange('maritalStatus', value);
  };

  const handleContactInfoChange = (value?: string) => {
    const normalized = value?.trim() ?? '';
    handleProfileChange('contactInfo', normalized);
  };

  const handleTextScaleChange = (value: AccessibilityPrefs['textScale']) => {
    setPrefs({ ...prefs, textScale: value });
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

      let payload: unknown = null;
      if (!response.ok) {
        if (response.status === 409) {
          const hasResult = await fetchAndCacheLatestResult();
          clearLocalProgress();
          if (hasResult) {
            router.push(`/complete?code=${instrument.code}`);
            return;
          }

          throw new Error('已提交过本次测评，请稍后再试');
        }

        payload = await response.json().catch(() => null);
        const extractedMessages = extractErrorMessages(
          (payload as Record<string, unknown>)?.message ?? payload
        );
        const message =
          extractedMessages.length > 0 ? extractedMessages.join('；') : '提交失败，请稍后再试';
        throw new Error(message);
      }

      payload = payload ?? (await response.json().catch(() => null));
      const submissionPayload = (payload ?? null) as SubmissionResponsePayload | null;

      clearLocalProgress();
      if (submissionPayload?.result) {
        storeResultLocally(submissionPayload.result);
      } else {
        await fetchAndCacheLatestResult();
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

  const goToProfileForEdit = () => {
    setCurrentStep('profile');
    persistState(responses, profile, 'profile', currentQuestionIndex);
  };

  const goToReview = () => {
    setCurrentStep('review');
    persistState(responses, profile, 'review', currentQuestionIndex);
    setSubmissionError(null);
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col gap-4 px-4 pb-16 pt-2">
      <TopNavigation currentStep={currentStep} onEditProfile={goToProfileForEdit} />

      <ProgressHeader
        currentStep={currentStep}
        instrumentName={instrument.name}
        answeredCount={answeredCount}
        totalQuestions={instrument.questions.length}
        progress={progress}
      />

      {currentStep === 'profile' && (
        <ProfileStep
          profile={profile}
          prefs={prefs as AccessibilityPrefs}
          ageInputValue={ageInputValue}
          ageFieldError={ageFieldError}
          onAnonymousCodeChange={handleAnonymousCodeChange}
          onAgeInputChange={handleAgeInputChange}
          onAgeBlur={handleAgeBlur}
          onGenderChange={handleGenderChange}
          onEducationChange={handleEducationChange}
          onMaritalStatusChange={handleMaritalStatusChange}
          onContactInfoChange={handleContactInfoChange}
          onTextScaleChange={handleTextScaleChange}
        />
      )}

      {currentStep === 'questions' && currentQuestion && (
        <QuestionStep
          question={currentQuestion}
          currentQuestionIndex={currentQuestionIndex}
          totalQuestions={instrument.questions.length}
          responses={responses}
          questionOptions={questionOptions}
          defaultOptions={defaultOptions}
          onResponseChange={handleResponseChange}
          onPrev={prevQuestion}
          onNext={nextQuestion}
          onComplete={goToReview}
          isCurrentQuestionAnswered={isCurrentQuestionAnswered}
          answeredCount={answeredCount}
        />
      )}

      {currentStep === 'review' && (
        <ReviewStep
          profile={profile}
          answeredCount={answeredCount}
          totalQuestions={instrument.questions.length}
          progress={progress}
        />
      )}

      {submissionError && <SubmissionErrorAlert message={submissionError.message} />}

      <FormFooter
        currentStep={currentStep}
        currentStepIndex={currentStepIndex}
        onPrevStep={prevStep}
        onNextStep={nextStep}
        onSubmit={handleSubmit}
        isProfileFilled={isProfileFilled}
        isReturningToEdit={isReturningToEdit}
        isSubmitting={isSubmitting}
        answeredCount={answeredCount}
        totalQuestions={instrument.questions.length}
      />
    </div>
  );
}
