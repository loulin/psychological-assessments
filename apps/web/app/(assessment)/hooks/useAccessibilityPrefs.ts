import { useEffect, useState } from 'react';

type AccessibilityState = {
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

export function useAccessibilityPrefs(): [AccessibilityState, (prefs: AccessibilityState) => void] {
  const [state, setState] = useState<AccessibilityState>(DEFAULT_PREFS);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return;

    try {
      const parsed = JSON.parse(stored) as AccessibilityState;
      setState({ ...DEFAULT_PREFS, ...parsed });
    } catch (error) {
      console.warn('无法解析无障碍偏好，使用默认值', error);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    const event = new CustomEvent<AccessibilityState>('a11y-prefs-change', {
      detail: state,
    });
    window.dispatchEvent(event);
  }, [state]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleBroadcast = (event: Event) => {
      const custom = event as CustomEvent<AccessibilityState>;
      if (custom.detail) {
        setState(custom.detail);
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue) as AccessibilityState;
        setState(parsed);
      } catch (error) {
        console.warn('无法解析无障碍偏好存储事件', error);
      }
    };

    window.addEventListener('a11y-prefs-change', handleBroadcast as EventListener);
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('a11y-prefs-change', handleBroadcast as EventListener);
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
