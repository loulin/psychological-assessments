import React from 'react';

interface SubmissionErrorAlertProps {
  message: string;
}

export function SubmissionErrorAlert({ message }: SubmissionErrorAlertProps) {
  return (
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
          <p className="text-sm text-rose-200">{message}</p>
        </div>
      </div>
    </div>
  );
}
