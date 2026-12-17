import { loadRootEnv, repoRoot } from '@site-templates/db/load-env';
import { join } from 'node:path';
import type { NextConfig } from 'next';
import { basePath } from './src/base-path';

// Shared variables (DATABASE_URL, secrets…) from the repo-root .env.local.
loadRootEnv();
// Development uploads (no Blob store): one folder for the whole repo.
process.env.LOCAL_UPLOAD_DIR ??= join(repoRoot(), '.data/uploads');

const nextConfig: NextConfig = {
  basePath,
  // Shared workspace code is published as TypeScript source, so Next compiles it.
  transpilePackages: ['@site-templates/site-kit', '@site-templates/db', '@site-templates/auth'],
  // Thumbnails are resized by next/image; uploads live in the site's Vercel Blob store.
  images: { remotePatterns: [new URL('https://*.public.blob.vercel-storage.com/**')] },
};

export default nextConfig;
