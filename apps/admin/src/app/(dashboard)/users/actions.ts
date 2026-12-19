'use server';

import { createUserWithPassword } from '@site-templates/auth';
import { newUserSchema, userAccessSchema, type UserAccess } from '@site-templates/auth/schema';
import { eq, getDb, schema } from '@site-templates/db';
import { typedValues, validate, type FieldErrors } from '@site-templates/shared/validation';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/session';

/* Users: admins only. Everyone changes their own password on the Account page. */

export type AddUserState =
  | { status: 'idle' }
  // The typed name and email come back so the form can keep them (React clears forms after an action).
  | { status: 'error'; message?: string; errors?: FieldErrors<typeof newUserSchema>; name: string; email: string }
  | { status: 'added'; email: string };

/**
 * Adds someone who can sign in to the admin, as an admin or as staff with chosen areas.
 * Share the password with them privately; they can change it on their Account page.
 */
export async function addUser(_prev: AddUserState, form: FormData): Promise<AddUserState> {
  await requireAdmin();
  const typed = typedValues(form, ['name', 'email']);
  // The browser checked already; this repeats it, because requests can skip the browser.
  const checked = validate(newUserSchema, form);
  if (!checked.ok) return { status: 'error', errors: checked.errors, ...typed };
  const access = validate(userAccessSchema, { role: form.get('role'), areas: form.getAll('areas') });
  if (!access.ok) return { status: 'error', message: Object.values(access.errors)[0], ...typed };
  try {
    await createUserWithPassword(checked.data, access.data);
  } catch (e) {
    return { status: 'error', message: e instanceof Error ? e.message : 'Could not add that user.', ...typed };
  }
  revalidatePath('/users');
  return { status: 'added', email: checked.data.email };
}

type Tx = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0];

/**
 * Runs a change to user `id` only if another admin remains, so there's always one. The
 * admin rows stay locked until it's done: two admins demoting each other at once take
 * turns, and the second is refused.
 */
async function keepingAnAdmin(id: string, change: (tx: Tx) => Promise<unknown>) {
  return getDb().transaction(async (tx) => {
    const admins = await tx.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.role, 'admin')).for('update');
    if (!admins.some((a) => a.id !== id)) return false;
    await change(tx);
    return true;
  });
}

export type SaveAccessResult = { ok: true } | { ok: false; errors: FieldErrors<typeof userAccessSchema> };

/** Changes a user's role and areas. Not your own role, so there's always an admin. */
export async function saveAccessAction(id: string, input: UserAccess): Promise<SaveAccessResult> {
  const me = await requireAdmin();
  const checked = validate(userAccessSchema, input);
  if (!checked.ok) return { ok: false, errors: checked.errors };
  if (id === me.id && checked.data.role !== 'admin') return { ok: false, errors: { role: 'You can’t change your own role.' } };
  const save = (tx: Tx | ReturnType<typeof getDb>) => tx.update(schema.user).set(checked.data).where(eq(schema.user.id, id));
  if (checked.data.role === 'admin') await save(getDb());
  else if (!(await keepingAnAdmin(id, save))) return { ok: false, errors: { role: 'There must always be an admin.' } };
  revalidatePath('/users');
  return { ok: true };
}

export async function removeUser(id: string) {
  const me = await requireAdmin();
  if (id === me.id) throw new Error('You can’t remove your own account.');
  // Sessions and the password account are deleted with the user (ON DELETE CASCADE); linked
  // author and staff profiles stay, unlinked.
  if (!(await keepingAnAdmin(id, (tx) => tx.delete(schema.user).where(eq(schema.user.id, id))))) throw new Error('There must always be an admin.');
  revalidatePath('/users');
}
