import type { AccessibilityState } from '../../app/(assessment)/hooks/useAccessibilityPrefs';

export type StepKey = 'profile' | 'questions' | 'review';

export type Question = {
  id: string;
  label: string;
  options?: number[];
};

export type InstrumentDetails = {
  code: string;
  name: string;
  version: string;
  questions: Question[];
  responseRange?: {
    min: number;
    max: number;
  };
};

export type ProfileState = {
  anonymousCode: string;
  gender: 'male' | 'female' | 'other';
  age: number | null;
  educationLevel?: string;
  maritalStatus?: string;
  contactInfo?: string;
};

export type SubmissionError = {
  message: string;
};

export type AccessibilityPrefs = AccessibilityState;

export interface QuestionOptionInfo {
  options: number[];
  set: Set<number>;
}

export interface QuestionOptionMap {
  map: Map<string, QuestionOptionInfo>;
  longest: number;
}
