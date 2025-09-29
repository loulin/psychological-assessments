import React from 'react';
import assessmentStyles from '../AssessmentForm.module.css';
import uiStyles from '../ui.module.css';
import type { StepKey } from './types';

interface ProgressHeaderProps {
  currentStep: StepKey;
  instrumentName: string;
  answeredCount: number;
  totalQuestions: number;
  progress: number;
}

export function ProgressHeader({
  currentStep,
  instrumentName,
  answeredCount,
  totalQuestions,
  progress,
}: ProgressHeaderProps) {
  if (currentStep !== 'questions') {
    return null;
  }

  return (
    <div className={uiStyles.card}>
      <div className="space-y-3">
        <div className="flex justify-between items-center">
          <h1 className="text-lg font-medium text-white">{instrumentName}</h1>
          <div className="text-sm text-slate-400">
            已答{answeredCount}题 · {progress}%完成
          </div>
        </div>
        <div className={assessmentStyles.progressContainer}>
          <div
            className={assessmentStyles.progressBar}
            style={{ width: `${progress}%` }}
            data-progress={progress >= 100 ? '100' : progress >= 75 ? '75' : undefined}
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            role="progressbar"
          />
        </div>
        <div className="sr-only">
          已完成 {answeredCount} / {totalQuestions} 题
        </div>
      </div>
    </div>
  );
}
