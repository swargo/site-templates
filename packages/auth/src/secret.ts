const DEV_SECRET = 'dev-only-secret-change-me-in-production-0000';

/**
 * The secret that signs admin sessions and blog preview links. Required on Vercel; local
 * development falls back to a fixed one.
 */
export function appSecret() {
  const value = process.env.BETTER_AUTH_SECRET;
  if (value) return value;
  if (process.env.VERCEL) {
    throw new Error(
      'BETTER_AUTH_SECRET is not set. Generate one with `openssl rand -base64 32` and add it in Vercel → ' +
        'Settings → Environment Variables (Production and Preview), then redeploy.',
    );
  }
  return DEV_SECRET;
}
