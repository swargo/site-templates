import { field, z } from '@site-templates/shared/validation';
import { ALL_FEATURES, type Feature } from '@site-templates/site-kit/features';

/*
 * Form rules for admin sign-in and users. Safe to import in the browser (no server code),
 * so forms check with exactly what the server actions check.
 */

export const newUserSchema = z.object({ name: field.name, email: field.email, password: field.newPassword });

/** Only checks something was typed: the password rules may have changed since it was set. */
export const signInSchema = z.object({ email: field.email, password: field.password });

/** Changing your own password: the current one (only checked against the account), and a new one that meets the rules. */
export const changePasswordSchema = z.object({ currentPassword: field.password, newPassword: field.newPassword });

/**
 * What a user can do in the admin. Admins: everything. Staff: the areas ticked (blog,
 * shop, scheduling) plus the media library, without Users or the settings pages.
 */
export const userAccessSchema = z.object({
  role: z.enum(['admin', 'staff'], { error: 'Choose a role.' }),
  areas: z.array(z.enum(ALL_FEATURES as [Feature, ...Feature[]])),
});
export type UserAccess = z.output<typeof userAccessSchema>;
