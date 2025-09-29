import React from 'react';
import assessmentStyles from '../AssessmentForm.module.css';
import uiStyles from '../ui.module.css';
import type { Question, QuestionOptionInfo } from './types';

interface QuestionStepProps {
  question: Question;
  currentQuestionIndex: number;
  totalQuestions: number;
  responses: Record<string, number>;
  questionOptions: Map<string, QuestionOptionInfo>;
  defaultOptions: number[];
  onResponseChange(questionId: string, value: number): void;
  onPrev(): void;
  onNext(): void;
  onComplete(): void;
  isCurrentQuestionAnswered: boolean;
  answeredCount: number;
}

function getScoreLabels(questionId: string, optionCount: number) {
  if (questionId.startsWith('SAS_')) {
    return ['没有或很少时间有', '有时有', '大部分时间有', '绝大部分或全部时间都有'];
  }
  if (questionId.startsWith('SDS_')) {
    return ['从无或偶尔', '有时', '经常', '总是如此'];
  }
  if (questionId.startsWith('SCL90_')) {
    return ['没有', '很轻', '中度', '偏重', '严重'];
  }

  return optionCount === 4
    ? ['从无或偶尔', '有时', '经常', '总是如此']
    : ['没有', '很轻', '中度', '偏重', '严重'];
}

export function QuestionStep({
  question,
  currentQuestionIndex,
  totalQuestions,
  responses,
  questionOptions,
  defaultOptions,
  onResponseChange,
  onPrev,
  onNext,
  onComplete,
  isCurrentQuestionAnswered,
  answeredCount,
}: QuestionStepProps) {
  const optionEntry = questionOptions.get(question.id);
  const options = optionEntry?.options ?? defaultOptions;
  const scoreLabels = getScoreLabels(question.id, options.length);
  const isLastQuestion = currentQuestionIndex === totalQuestions - 1;

  return (
    <section className="space-y-4">
      <div className={uiStyles.card}>
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex-1">
            <div className="text-sm text-slate-400 mb-2">
              问题 {currentQuestionIndex + 1} / {totalQuestions}
            </div>
            <h3 className="text-base font-medium text-white leading-relaxed">{question.label}</h3>
          </div>
          {responses[question.id] && (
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

        <div className="space-y-3">
          {options.map((score) => (
            <label key={score} className="block cursor-pointer">
              <input
                type="radio"
                name={question.id}
                value={score}
                checked={responses[question.id] === score}
                onChange={() => onResponseChange(question.id, score)}
                className="sr-only"
                aria-label={`${scoreLabels[score - 1] || `选项${score}`} - 分数${score}`}
              />
              <div
                className={`
                  flex items-center justify-between rounded-xl border-2 p-4 text-sm font-medium transition-all
                  ${
                    responses[question.id] === score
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
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onPrev}
          disabled={currentQuestionIndex === 0}
          className={`${uiStyles.buttonSecondary} flex-1 ${
            currentQuestionIndex === 0 ? 'opacity-50 cursor-not-allowed' : ''
          }`}
        >
          上一题
        </button>

        {!isLastQuestion ? (
          <button
            type="button"
            onClick={onNext}
            className={`${uiStyles.buttonPrimary} flex-1 ${
              !isCurrentQuestionAnswered ? 'opacity-50' : ''
            }`}
            disabled={!isCurrentQuestionAnswered}
            aria-disabled={!isCurrentQuestionAnswered}
          >
            下一步
          </button>
        ) : (
          <button
            type="button"
            onClick={onComplete}
            className={`${uiStyles.buttonPrimary} flex-1 ${
              answeredCount < totalQuestions ? 'opacity-50' : ''
            }`}
            disabled={answeredCount < totalQuestions}
            aria-disabled={answeredCount < totalQuestions}
          >
            下一步：确认
          </button>
        )}
      </div>
    </section>
  );
}
