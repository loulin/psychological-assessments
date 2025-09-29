import React from 'react';
import uiStyles from '../ui.module.css';
import type { StepKey } from './types';

interface FormFooterProps {
  currentStep: StepKey;
  currentStepIndex: number;
  onPrevStep(): void;
  onNextStep(): void;
  onSubmit(): void;
  isProfileFilled: boolean;
  isReturningToEdit: boolean;
  isSubmitting: boolean;
  answeredCount: number;
  totalQuestions: number;
}

export function FormFooter({
  currentStep,
  currentStepIndex,
  onPrevStep,
  onNextStep,
  onSubmit,
  isProfileFilled,
  isReturningToEdit,
  isSubmitting,
  answeredCount,
  totalQuestions,
}: FormFooterProps) {
  if (currentStep === 'questions') {
    return null;
  }

  return (
    <div className="sticky bottom-6 bg-gradient-to-t from-slate-900 via-slate-900/80 to-transparent pt-6">
      <div className="flex gap-3">
        {currentStepIndex > 0 && (
          <button
            type="button"
            onClick={onPrevStep}
            className={`${uiStyles.buttonSecondary} flex-1`}
            disabled={isSubmitting}
          >
            上一步
          </button>
        )}

        {currentStep === 'review' ? (
          <button
            type="button"
            onClick={onSubmit}
            className={`${uiStyles.buttonPrimary} flex-1`}
            disabled={isSubmitting || answeredCount < totalQuestions}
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
            onClick={onNextStep}
            className={`${uiStyles.buttonPrimary} flex-1`}
            disabled={currentStep === 'profile' && !isProfileFilled}
          >
            {currentStep === 'profile' && isReturningToEdit ? '继续填写' : '下一步'}
          </button>
        )}
      </div>
    </div>
  );
}
