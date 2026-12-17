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
  transpilePackages: ['@site-templates/site-kit', '@site-templates/shared', '@site-templates/db', '@site-templates/auth'],
  // Thumbnails load the original file. Vercel's image resizer isn't served under a
  // service's path (/admin/_next/image is a 404 on Vercel), so resizing is left off here.
  images: { unoptimized: true },
};

export default nextConfig;
