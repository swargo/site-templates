'use server';

import { auth, createUserWithPassword } from '@site-templates/auth';
import { changePasswordSchema, newUserSchema } from '@site-templates/auth/schema';
import { eq, getDb, schema } from '@site-templates/db';
import { typedValues, validate, type FieldErrors } from '@site-templates/shared/validation';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { requireUser } from '@/lib/session';

export type AddUserState =
  | { status: 'idle' }
  // The typed name and email come back so the form can keep them (React clears forms after an action).
  | { status: 'error'; message?: string; errors?: FieldErrors<typeof newUserSchema>; name: string; email: string }
  | { status: 'added'; email: string };

/**
 * Adds someone who can sign in to the admin. Share the password with them privately; they
 * can change it on this page once they're signed in.
 */
export async function addUser(_prev: AddUserState, form: FormData): Promise<AddUserState> {
  await requireUser();
  const typed = typedValues(form, ['name', 'email']);
  // The browser checked already; this repeats it, because requests can skip the browser.
  const checked = validate(newUserSchema, form);
  if (!checked.ok) return { status: 'error', errors: checked.errors, ...typed };
  try {
    await createUserWithPassword(checked.data);
  } catch (e) {
    return { status: 'error', message: e instanceof Error ? e.message : 'Could not add that user.', ...typed };
  }
  revalidatePath('/users');
  return { status: 'added', email: checked.data.email };
}

export async function removeUser(id: string) {
  const me = await requireUser();
  if (id === me.id) throw new Error('You can’t remove your own account.');
  // Sessions and the password account are deleted with the user (ON DELETE CASCADE).
  await getDb().delete(schema.user).where(eq(schema.user.id, id));
  revalidatePath('/users');
}

export type ChangePasswordState =
  | { status: 'idle' }
  | { status: 'error'; message?: string; errors?: FieldErrors<typeof changePasswordSchema> }
  | { status: 'changed'; othersSignedOut: boolean };

/**
 * Changes the signed-in admin's own password. Their other sessions (other browsers and
 * devices) are signed out; this one stays signed in.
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
