import { loadRootEnv, repoRoot, workspacePackages } from '@site-templates/db/load-env';
import { join } from 'node:path';
import { securityHeaders } from '@site-templates/site-kit/security-headers';
import type { NextConfig } from 'next';
import { basePath } from './src/base-path';

// Shared variables (DATABASE_URL, secrets…) from the repo-root .env.local.
loadRootEnv();
// Development uploads (no Blob store): one folder for the whole repo.
process.env.LOCAL_UPLOAD_DIR ??= join(repoRoot(), '.data/uploads');

const nextConfig: NextConfig = {
  // Don't advertise the framework (X-Powered-By: Next.js).
  poweredByHeader: false,
  // Clickjacking, sniffing and referrer protection on every page (see the helper).
  headers: async () => securityHeaders(),
  basePath,
  // The repo's packages are TypeScript source, so Next compiles them: all it uses, found
  // through package.json (create-client removes unused ones there).
  transpilePackages: workspacePackages(),
  // Thumbnails load the original file. Vercel's image resizer isn't served under a
  // service's path (/admin/_next/image is a 404 on Vercel), so resizing is left off here.
  images: { unoptimized: true },
};

export default nextConfig;
