import { getDb, schema } from '@site-templates/db';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { ADMIN } from '@site-templates/site-kit/features';
import client from '../../../client.config';

/** Where the admin app serves Better Auth's endpoints (its basePath is /admin). */
const AUTH_BASE_PATH = `${ADMIN.path}/api/auth`;
const MIN_PASSWORD_LENGTH = 12;

const DEV_SECRET = 'dev-only-secret-change-me-in-production-0000';

function secret() {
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

/**
 * Admin accounts: email and password, no public sign-up. The first account is created
 * with `npm run create-admin`; after that, admins add their staff in the admin's Users page.
 */
export const auth = betterAuth({
  appName: client.name,
  // The site's public URL, e.g. https://www.client.com. Locally, the landing app's address.
  baseURL: process.env.BETTER_AUTH_URL ?? (process.env.VERCEL ? undefined : 'http://localhost:3000'),
  basePath: AUTH_BASE_PATH,
  secret: secret(),
  database: drizzleAdapter(getDb(), { provider: 'pg', schema }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
  },
  session: {
    // Sign admins out after a week without use.
    expiresIn: 60 * 60 * 24 * 7,
  },
  trustedOrigins: process.env.VERCEL ? [] : ['http://localhost:3000', 'http://localhost:3004'],
  plugins: [nextCookies()],
});


/** Creates a user who signs in with email and password. Used by the CLI script and the Users page. */
export async function createUserWithPassword(input: { name: string; email: string; password: string }) {
  const ctx = await auth.$context;
  const email = input.email.trim().toLowerCase();
  if (await ctx.internalAdapter.findUserByEmail(email)) throw new Error(`A user with ${email} already exists.`);
  if (input.password.length < MIN_PASSWORD_LENGTH) throw new Error(`Use a password of at least ${MIN_PASSWORD_LENGTH} characters.`);
  const user = await ctx.internalAdapter.createUser(
    { name: input.name.trim(), email, emailVerified: true },
    { method: 'admin' },
  );
  await ctx.internalAdapter.linkAccount({
    userId: user.id,
    providerId: 'credential',
    accountId: user.id,
    password: await ctx.password.hash(input.password),
  });
  return user;
}
