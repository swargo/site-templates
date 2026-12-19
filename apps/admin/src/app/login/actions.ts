'use server';

import { auth } from '@site-templates/auth';
import { signInSchema } from '@site-templates/auth/schema';
import { atLimit, clearLimit, hitLimit, type Limit } from '@site-templates/db/rate-limit';
import { validate, type FieldErrors } from '@site-templates/shared/validation';
import { clientIp } from '@site-templates/site-kit/request';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

export type LoginState = { error?: string; errors?: FieldErrors<typeof signInSchema>; email?: string };

/*
 * Password guessing is slowed two ways (OWASP's advice): failed attempts per account, so one
 * account can't be guessed at from many addresses, and attempts per IP address, so one
 * address can't try many accounts. Both pause for 15 minutes rather than locking an account
 * for good, which would let anyone lock a real admin out.
 */
const PER_ACCOUNT: Limit = { name: 'login-email', max: 5, windowSeconds: 15 * 60 };
const PER_IP: Limit = { name: 'login-ip', max: 30, windowSeconds: 15 * 60 };

// The same message for a wrong password and an unknown email, and unknown emails are paused
// too, so neither shows whether an account exists.
const FAILED = 'That email and password don’t match an account.';
const PAUSED = 'Too many sign-in attempts. Wait 15 minutes, then try again.';

export async function signIn(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get('email') ?? '');
  const checked = validate(signInSchema, form);
  if (!checked.ok) return { errors: checked.errors, email };

  const [byIp, byAccount] = await Promise.all([hitLimit(PER_IP, await clientIp()), atLimit(PER_ACCOUNT, checked.data.email)]);
  if (byIp.limited || byAccount) return { error: PAUSED, email };
  try {
    // The nextCookies plugin sets the session cookie on this response.
    await auth.api.signInEmail({ body: checked.data, headers: await headers() });
  } catch {
    // Counted for unknown emails too, so a pause doesn't show which accounts exist.
    await hitLimit(PER_ACCOUNT, checked.data.email);
    return { error: FAILED, email };
  }
  await clearLimit(PER_ACCOUNT, checked.data.email);
  redirect('/');
}
