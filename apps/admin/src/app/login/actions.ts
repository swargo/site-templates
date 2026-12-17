'use server';

import { auth } from '@site-templates/auth';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

export type LoginState = { error?: string; email?: string };

export async function signIn(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get('email') ?? '').trim();
  const password = String(form.get('password') ?? '');
  if (!email || !password) return { error: 'Enter your email and password.', email };
  try {
    // The nextCookies plugin sets the session cookie on this response.
    await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
  } catch {
    // Same message whether the email exists or not, so it can't be used to find accounts.
    return { error: 'That email and password don’t match an account.', email };
  }
  redirect('/');
}
