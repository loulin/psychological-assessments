import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['vitest.setup.ts'],
    include: [
      'packages/scoring/__tests__/**/*.spec.ts',
      'scripts/__tests__/**/*.{spec,bench}.ts',
      'apps/web/tests/**/*.spec.tsx',
      'apps/web/components/__tests__/**/*.spec.tsx',
      'apps/api/src/**/*.spec.ts'
    ]
  }
});
