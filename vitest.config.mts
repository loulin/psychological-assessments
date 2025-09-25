import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  test: {
    environment: 'node',
    globals: true,
    setupFiles: ['vitest.setup.ts'],
    env: {
      NODE_ENV: 'test',
    },
    testTimeout: 15000,
    environmentMatchGlobs: [
      ['apps/web/**/*.{spec.tsx,test.tsx}', 'jsdom'],
      ['apps/web/tests/**/*.spec.tsx', 'jsdom'],
      ['apps/web/components/__tests__/**/*.spec.tsx', 'jsdom'],
    ],
    include: [
      'packages/scoring/__tests__/**/*.spec.ts',
      'scripts/__tests__/**/*.{spec,bench}.ts',
      'apps/web/tests/**/*.spec.tsx',
      'apps/web/components/__tests__/**/*.spec.tsx',
      'apps/api/src/**/*.spec.ts'
    ]
  }
});
