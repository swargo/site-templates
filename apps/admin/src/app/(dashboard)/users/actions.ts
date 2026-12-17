'use server';

import { createUserWithPassword } from '@site-templates/auth';
import { newUserSchema } from '@site-templates/auth/schema';
import { eq, getDb, schema } from '@site-templates/db';
import { validate, type FieldErrors } from '@site-templates/shared/validation';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/session';

export type AddUserState =
  | { status: 'idle' }
  // The typed name and email come back so the form can keep them (React clears forms after an action).
  | { status: 'error'; message?: string; errors?: FieldErrors<typeof newUserSchema>; name: string; email: string }
  | { status: 'added'; email: string };

/**
 * Adds someone who can sign in to the admin. Share the temporary password with them
 * privately; they can't change it yet, so pick one you're happy for them to keep.
 */
export async function addUser(_prev: AddUserState, form: FormData): Promise<AddUserState> {
  await requireUser();
  const typed = { name: String(form.get('name') ?? ''), email: String(form.get('email') ?? '') };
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
