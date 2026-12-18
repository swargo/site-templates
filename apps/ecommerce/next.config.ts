import { loadRootEnv } from '@site-templates/db/load-env';
import type { NextConfig } from 'next';
import { basePath } from './src/base-path';

// Shared variables (DATABASE_URL, secrets…) from the repo-root .env.local.
loadRootEnv();

const nextConfig: NextConfig = {
  basePath,
  // Shared workspace code is published as TypeScript source, so Next compiles it.
  transpilePackages: ['@site-templates/site-kit', '@site-templates/shop', '@site-templates/shared', '@site-templates/db'],
};

export default nextConfig;
