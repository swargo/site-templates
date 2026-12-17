'use server';

import { auth } from '@site-templates/auth';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  redirect('/login');
}
