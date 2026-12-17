import 'server-only';
import { auth } from '@site-templates/auth';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

/** The signed-in admin, or null. Cached per request. */
export const getCurrentUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
});

/**
 * The signed-in admin; sends everyone else to the login page. Call it in every page,
 * server action and route that changes data: server actions are public endpoints, so the
 * proxy's quick cookie check is not enough on its own.
 */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  return user;
}
