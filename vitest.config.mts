import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  test: {
    globals: true,
    setupFiles: ['vitest.setup.ts'],
    env: {
      NODE_ENV: 'test',
    },
    testTimeout: 15000,
    projects: [
      {
        name: 'node',
        test: {
          environment: 'node',
          setupFiles: ['vitest.setup.ts'],
          include: [
            'packages/scoring/__tests__/**/*.spec.ts',
            'scripts/__tests__/**/*.{spec,bench}.ts',
            'apps/api/src/**/*.spec.ts'
          ]
        }
      },
      {
        name: 'jsdom',
        test: {
          environment: 'jsdom',
          setupFiles: ['vitest.setup.ts'],
          include: [
            'apps/web/**/*.{spec.tsx,test.tsx}',
            'apps/web/tests/**/*.spec.tsx',
            'apps/web/components/__tests__/**/*.spec.tsx'
          ]
        }
      }
    ]
  }
});
