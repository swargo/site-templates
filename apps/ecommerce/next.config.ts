import type { NextConfig } from 'next';
import { basePath } from './src/base-path';

const nextConfig: NextConfig = {
  basePath,
  // Shared workspace code is published as TypeScript source, so Next compiles it.
  transpilePackages: ['@site-templates/site-kit'],
};

export default nextConfig;
