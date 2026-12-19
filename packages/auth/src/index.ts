import { getDb, schema } from '@site-templates/db';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { rules, validateOrThrow, type z } from '@site-templates/shared/validation';
import { ADMIN } from '@site-templates/site-kit/features';
import { clientConfig as client } from '@site-templates/site-kit/config';
import { newUserSchema, userAccessSchema, type UserAccess } from './schema';
import { appSecret } from './secret';

/**
 * Better Auth's base path. The admin doesn't serve Better Auth's HTTP endpoints: it signs in,
 * out and changes passwords through server actions that call auth.api directly, so the only
 * way to sign in is the login form, with its attempt limits.
 */
const AUTH_BASE_PATH = `${ADMIN.path}/api/auth`;


/**
 * Admin accounts: email and password, no public sign-up. The first account is created
 * with `npm run create-admin`; after that, admins add their staff in the admin's Users page.
 */
export const auth = betterAuth({
  appName: client.name,
  // The site's public URL, e.g. https://www.client.com. Locally, the landing app's address.
  baseURL: process.env.BETTER_AUTH_URL ?? (process.env.VERCEL ? undefined : 'http://localhost:3000'),
  basePath: AUTH_BASE_PATH,
  secret: appSecret(),
  database: drizzleAdapter(getDb(), { provider: 'pg', schema }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: rules.password.minLength,
    maxPasswordLength: rules.password.maxLength,
  },
  user: {
    // What each user can do in the admin (see ./schema's userAccessSchema). Read with the
    // session, so the admin needs no extra query; `input: false` keeps them out of
    // Better Auth's own endpoints, so only the admin's Users page changes them.
    additionalFields: {
      role: { type: ['admin', 'staff'], defaultValue: 'staff', input: false },
      areas: { type: 'string[]', defaultValue: [], input: false },
    },
  },
  session: {
    // Sign admins out after a week without use.
    expiresIn: 60 * 60 * 24 * 7,
  },
  trustedOrigins: process.env.VERCEL ? [] : ['http://localhost:3000', 'http://localhost:3004'],
  plugins: [nextCookies()],
});


/**
 * Creates a user who signs in with email and password, with their role and areas. Used by
 * the CLI script (an admin) and the Users page. Throws with a readable message if a field
 * breaks the rules or the email is taken.
 */
export async function createUserWithPassword(input: z.input<typeof newUserSchema>, access: UserAccess) {
  const { name, email, password } = validateOrThrow(newUserSchema, input);
  const { role, areas } = validateOrThrow(userAccessSchema, access);
  const ctx = await auth.$context;
  if (await ctx.internalAdapter.findUserByEmail(email)) throw new Error(`A user with ${email} already exists.`);
  const user = await ctx.internalAdapter.createUser({ name, email, emailVerified: true, role, areas }, { method: 'admin' });
  await ctx.internalAdapter.linkAccount({
    userId: user.id,
    providerId: 'credential',
    accountId: user.id,
    password: await ctx.password.hash(password),
  });
  return user;
}
