module.exports = {
  root: true,
  ignorePatterns: ['node_modules', 'dist', '.next', 'coverage', 'tmp'],
  overrides: [
    {
      files: ['*.ts', '*.tsx', '*.js', '*.jsx'],
      parser: '@typescript-eslint/parser',
      parserOptions: {
        project: './tsconfig.base.json',
        sourceType: 'module'
      },
      env: {
        es6: true,
        node: true,
        browser: true
      },
      extends: [
        'eslint:recommended',
        'plugin:@typescript-eslint/recommended',
        'plugin:prettier/recommended'
      ],
      rules: {
        'no-console': ['warn', { allow: ['warn', 'error'] }],
        '@typescript-eslint/no-explicit-any': 'warn'
      }
    },
    {
      files: ['apps/web/**/*.{ts,tsx,js,jsx}'],
      extends: [
        'plugin:react/recommended',
        'plugin:react-hooks/recommended',
        'plugin:jsx-a11y/recommended',
        'next',
        'next/core-web-vitals'
      ],
      settings: {
        react: {
          version: 'detect'
        }
      },
      rules: {
        'react/jsx-pascal-case': 'off',
        '@next/next/no-html-link-for-pages': 'off'
      }
    },
    {
      files: ['apps/api/**/*.{ts,tsx}'],
      env: {
        node: true
      },
      rules: {
        '@typescript-eslint/explicit-function-return-type': 'off'
      }
    },
    {
      files: ['*.spec.ts', '*.spec.tsx', '*.test.ts', '*.test.tsx'],
      env: {
        jest: true
      },
      rules: {
        '@typescript-eslint/no-explicit-any': 'off'
      }
    }
  ]
};
