import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Shared workspace code is published as TypeScript source, so Next compiles it.
  transpilePackages: ['@site-templates/site-kit'],
};

export default nextConfig;
