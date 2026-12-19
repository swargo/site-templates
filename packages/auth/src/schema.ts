import { field, z } from '@site-templates/shared/validation';

/*
 * Form rules for admin sign-in and users. Safe to import in the browser (no server code),
 * so forms check with exactly what the server actions check.
 */

export const newUserSchema = z.object({ name: field.name, email: field.email, password: field.newPassword });

/** Only checks something was typed: the password rules may have changed since it was set. */
export const signInSchema = z.object({ email: field.email, password: field.password });
