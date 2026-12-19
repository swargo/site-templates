'use server';

import { auth } from '@site-templates/auth';
import { signInSchema } from '@site-templates/auth/schema';
import { validate, type FieldErrors } from '@site-templates/shared/validation';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

export type LoginState = { error?: string; errors?: FieldErrors<typeof signInSchema>; email?: string };

export async function signIn(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get('email') ?? '');
  const checked = validate(signInSchema, form);
  if (!checked.ok) return { errors: checked.errors, email };
  try {
    // The nextCookies plugin sets the session cookie on this response.
    await auth.api.signInEmail({ body: checked.data, headers: await headers() });
  } catch {
    // Same message whether the email exists or not, so it can't be used to find accounts.
    return { error: 'That email and password don’t match an account.', email };
  }
  redirect('/');
}
