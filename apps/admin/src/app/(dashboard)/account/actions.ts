'use server';

import { auth } from '@site-templates/auth';
import { changePasswordSchema } from '@site-templates/auth/schema';
import { validate, type FieldErrors } from '@site-templates/shared/validation';
import { headers } from 'next/headers';
import { requireUser } from '@/lib/session';

export type ChangePasswordState =
  | { status: 'idle' }
  | { status: 'error'; message?: string; errors?: FieldErrors<typeof changePasswordSchema> }
  | { status: 'changed'; othersSignedOut: boolean };

/**
 * Changes the signed-in user's own password (admin or staff). Their other sessions (other
 * browsers and devices) are signed out; this one stays signed in.
 */
export async function changePassword(_prev: ChangePasswordState, form: FormData): Promise<ChangePasswordState> {
  await requireUser();
  const checked = validate(changePasswordSchema, form);
  if (!checked.ok) return { status: 'error', errors: checked.errors };
  const requestHeaders = await headers();
  try {
    await auth.api.changePassword({ body: checked.data, headers: requestHeaders });
  } catch (e) {
    const code = (e as { body?: { code?: string } }).body?.code;
    if (code === 'INVALID_PASSWORD') return { status: 'error', errors: { currentPassword: 'That isn’t your current password.' } };
    return { status: 'error', message: 'Could not change your password. Try again.' };
  }
  // Better Auth's own revokeOtherSessions option replaces this session too, and the page
  // then re-renders with the old cookie. Signing out the others separately keeps this one.
  // The password is changed either way, so a problem here doesn't report a failure.
  try {
    await auth.api.revokeOtherSessions({ headers: requestHeaders });
  } catch (e) {
    console.error('Could not sign out other sessions after a password change', e);
    return { status: 'changed', othersSignedOut: false };
  }
  return { status: 'changed', othersSignedOut: true };
}
