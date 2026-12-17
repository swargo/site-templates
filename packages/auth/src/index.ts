import { getDb, schema } from '@site-templates/db';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { rules, validateOrThrow, type z } from '@site-templates/shared/validation';
import { ADMIN } from '@site-templates/site-kit/features';
import client from '../../../client.config';
import { newUserSchema } from './schema';

/** Where the admin app serves Better Auth's endpoints (its basePath is /admin). */
const AUTH_BASE_PATH = `${ADMIN.path}/api/auth`;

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
    minPasswordLength: rules.password.minLength,
    maxPasswordLength: rules.password.maxLength,
  },
  session: {
    // Sign admins out after a week without use.
    expiresIn: 60 * 60 * 24 * 7,
  },
  trustedOrigins: process.env.VERCEL ? [] : ['http://localhost:3000', 'http://localhost:3004'],
  plugins: [nextCookies()],
});


/**
 * Creates a user who signs in with email and password. Used by the CLI script and the
 * Users page. Throws with a readable message if a field breaks the rules or the email is taken.
 */
export async function createUserWithPassword(input: z.input<typeof newUserSchema>) {
  const { name, email, password } = validateOrThrow(newUserSchema, input);
  const ctx = await auth.$context;
  if (await ctx.internalAdapter.findUserByEmail(email)) throw new Error(`A user with ${email} already exists.`);
  const user = await ctx.internalAdapter.createUser({ name, email, emailVerified: true }, { method: 'admin' });
  await ctx.internalAdapter.linkAccount({
    userId: user.id,
    providerId: 'credential',
    accountId: user.id,
    password: await ctx.password.hash(password),
  });
  return user;
}
