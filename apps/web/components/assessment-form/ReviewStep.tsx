import React from 'react';
import uiStyles from '../ui.module.css';
import type { ProfileState } from './types';

interface ReviewStepProps {
  profile: ProfileState;
  answeredCount: number;
  totalQuestions: number;
  progress: number;
}

export function ReviewStep({ profile, answeredCount, totalQuestions, progress }: ReviewStepProps) {
  return (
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
              {profile.gender === 'male' ? '男性' : profile.gender === 'female' ? '女性' : '其他'}
            </p>
            {profile.educationLevel && <p>教育程度：{profile.educationLevel}</p>}
            {profile.maritalStatus && <p>婚姻状况：{profile.maritalStatus}</p>}
          </div>
        </div>

        <div className="bg-slate-700/50 rounded-lg p-4">
          <h3 className="font-medium text-white mb-2">测评进度</h3>
          <div className="text-sm text-slate-300">
            已完成 {answeredCount} / {totalQuestions} 题 ({progress}%)
          </div>
        </div>

        {answeredCount < totalQuestions && (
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
                还有 {totalQuestions - answeredCount} 题未完成
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
