import React from 'react';
import uiStyles from '../ui.module.css';
import type { AccessibilityPrefs, ProfileState } from './types';

interface ProfileStepProps {
  profile: ProfileState;
  prefs: AccessibilityPrefs;
  ageInputValue: string;
  ageFieldError: string | null;
  onAnonymousCodeChange(value: string): void;
  onAgeInputChange(value: string): void;
  onAgeBlur(): void;
  onGenderChange(value: ProfileState['gender']): void;
  onEducationChange(value?: string): void;
  onMaritalStatusChange(value?: string): void;
  onContactInfoChange(value?: string): void;
  onTextScaleChange(value: AccessibilityPrefs['textScale']): void;
}

export function ProfileStep({
  profile,
  prefs,
  ageInputValue,
  ageFieldError,
  onAnonymousCodeChange,
  onAgeInputChange,
  onAgeBlur,
  onGenderChange,
  onEducationChange,
  onMaritalStatusChange,
  onContactInfoChange,
  onTextScaleChange,
}: ProfileStepProps) {
  return (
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
            onChange={(event) => onAnonymousCodeChange(event.target.value)}
            placeholder="用于识别重复提交"
            aria-label="匿名代号"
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
            onChange={(event) => onAgeInputChange(event.target.value)}
            onBlur={onAgeBlur}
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
            onChange={(event) => onGenderChange(event.target.value as ProfileState['gender'])}
            className={uiStyles.select}
          >
            <option value="male">男性</option>
            <option value="female">女性</option>
            <option value="other">其他 / 不愿透露</option>
          </select>
        </label>

        <label className="block">
          <span className="text-sm font-medium text-slate-300 mb-2 block">教育程度（选填）</span>
          <select
            value={profile.educationLevel ?? ''}
            onChange={(event) => onEducationChange(event.target.value || undefined)}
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
          <span className="text-sm font-medium text-slate-300 mb-2 block">婚姻状况（选填）</span>
          <select
            value={profile.maritalStatus ?? ''}
            onChange={(event) => onMaritalStatusChange(event.target.value || undefined)}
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

        <label className="block">
          <span className="text-sm font-medium text-slate-300 mb-2 block">联系方式（选填）</span>
          <input
            type="text"
            value={profile.contactInfo ?? ''}
            onChange={(event) => onContactInfoChange(event.target.value)}
            placeholder="手机、微信或邮箱均可"
            aria-label="联系方式"
            className={uiStyles.input}
          />
        </label>

        <div className="border-t border-slate-600 pt-6 mt-6">
          <h3 className="text-lg font-semibold text-white mb-4">无障碍设置</h3>
          <div className="space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-slate-300 mb-2 block">文字大小</span>
              <select
                value={prefs.textScale}
                onChange={(event) =>
                  onTextScaleChange(event.target.value as AccessibilityPrefs['textScale'])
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
  );
}
