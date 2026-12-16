import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Shared workspace code is published as TypeScript source, so Next compiles it.
  transpilePackages: ['@site-templates/site-kit'],
  images: {
    // Allow images served by the CMS, e.g. CMS_MEDIA_URL=https://media.example-cms.com
    remotePatterns: process.env.CMS_MEDIA_URL ? [new URL('/**', process.env.CMS_MEDIA_URL)] : [],
  },
};

export default nextConfig;
