'use client';

import { useAccessibilityPrefs } from './hooks/useAccessibilityPrefs';
import { CrisisBanner } from '../../components/CrisisBanner';

export function CrisisShortcut() {
  const [prefs] = useAccessibilityPrefs();

  if (!prefs.crisisShortcut) {
    return null;
  }

  return (
    <section id="crisis-resources">
      <CrisisBanner />
    </section>
  );
}
