import { useEffect, useState } from 'react';

export type AccessibilityState = {
  textScale: 'normal' | 'large';
  highContrast: boolean;
  crisisShortcut: boolean;
};

const STORAGE_KEY = 'assessment-a11y-prefs';

const DEFAULT_PREFS: AccessibilityState = {
  textScale: 'normal',
  highContrast: false,
  crisisShortcut: true,
};

const isSamePrefs = (a: AccessibilityState, b: AccessibilityState) =>
  a.textScale === b.textScale &&
  a.highContrast === b.highContrast &&
  a.crisisShortcut === b.crisisShortcut;

export function useAccessibilityPrefs(): [AccessibilityState, (prefs: AccessibilityState) => void] {
  const [state, setState] = useState<AccessibilityState>(DEFAULT_PREFS);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return;

    try {
      const parsed = JSON.parse(stored) as AccessibilityState;
      const nextState = { ...DEFAULT_PREFS, ...parsed };
      setState((prev) => (isSamePrefs(prev, nextState) ? prev : nextState));
    } catch (error) {
      console.warn('无法解析无障碍偏好，使用默认值', error);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const serialized = JSON.stringify(state);
    if (window.localStorage.getItem(STORAGE_KEY) === serialized) {
      return;
    }
    window.localStorage.setItem(STORAGE_KEY, serialized);
    // 注意：不要在这里派发事件，避免与下面的监听器形成循环
  }, [state]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    // 只监听跨标签页的存储事件，不需要监听自定义事件
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue) as AccessibilityState;
        setState((prev) => (isSamePrefs(prev, parsed) ? prev : parsed));
      } catch (error) {
        console.warn('无法解析无障碍偏好存储事件', error);
      }
    };

    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return [state, setState];
}

export function useApplyAccessibility(prefs: AccessibilityState): void {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.dataset.textScale = prefs.textScale;
    root.dataset.highContrast = String(prefs.highContrast);
  }, [prefs.textScale, prefs.highContrast]);
}
