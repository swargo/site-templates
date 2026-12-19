import { loadRootEnv, workspacePackages } from '@site-templates/db/load-env';
import { ADMIN, FEATURES } from '@site-templates/site-kit/features';
import { landingSecurityHeaders } from '@site-templates/site-kit/security-headers';
import type { NextConfig } from 'next';
import client from '../../client.config';

/**
 * Where each app runs locally (its `npm run dev` / `start` port). On Vercel, vercel.json
 * routes these paths to the other apps before they reach this one. Everywhere else this
 * app proxies them, so http://localhost:3000 serves the whole site from one origin.
 */
const localApps = Object.fromEntries([
  ...client.features.map((f) => [FEATURES[f].path, `http://localhost:${FEATURES[f].devPort}`]),
  [ADMIN.path, `http://localhost:${ADMIN.devPort}`],
]);

// Shared variables (DATABASE_URL, secrets…) from the repo-root .env.local.
loadRootEnv();

const nextConfig: NextConfig = {
  // Don't advertise the framework (X-Powered-By: Next.js).
  poweredByHeader: false,
  // Clickjacking, sniffing and referrer protection on its own pages (see the helper).
  headers: async () => landingSecurityHeaders(),
  // The repo's packages are TypeScript source, so Next compiles them: all it uses, found
  // through package.json (create-client removes unused ones there).
  transpilePackages: workspacePackages(),
  async rewrites() {
    if (process.env.VERCEL) return [];
    return [
      ...Object.entries(localApps).flatMap(([path, origin]) => [
        { source: path, destination: `${origin}${path}` },
        { source: `${path}/:rest*`, destination: `${origin}${path}/:rest*` },
      ]),
      // The Next.js dev overlay loads its font from the site root, outside any basePath.
      { source: '/__nextjs_font/:rest*', destination: `${localApps[ADMIN.path]}/__nextjs_font/:rest*` },
    ];
  },
};

export default nextConfig;
