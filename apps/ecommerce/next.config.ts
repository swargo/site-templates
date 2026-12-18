import { loadRootEnv, workspacePackages } from '@site-templates/db/load-env';
import type { NextConfig } from 'next';
import { basePath } from './src/base-path';

// Shared variables (DATABASE_URL, secrets…) from the repo-root .env.local.
loadRootEnv();

const nextConfig: NextConfig = {
  basePath,
  // The repo's packages are TypeScript source, so Next compiles them: all it uses, found
  // through package.json (create-client removes unused ones there).
  transpilePackages: workspacePackages(),
};

export default nextConfig;
