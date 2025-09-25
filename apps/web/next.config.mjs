import path from 'node:path';

/** @type {import('next').NextConfig} */
const config = {
  output: 'standalone',
  experimental: {
    typedRoutes: true,
    externalDir: true,
  },
  transpilePackages: ['@psych-assessments/scoring', '@psych-assessments/config'],
  eslint: {
    ignoreDuringBuilds: true,
  },
  webpack: (config) => {
    config.resolve.modules = [...(config.resolve.modules || []), 'node_modules'];
    config.resolve.alias = {
      ...(config.resolve.alias ?? {}),
      '@psych-assessments/scoring': path.resolve(process.cwd(), 'packages/scoring/src/index.ts'),
      '@psych-assessments/config': path.resolve(process.cwd(), 'packages/config/src/index.ts'),
    };
    return config;
  },
};

export default config;
