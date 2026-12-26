import 'server-only';
import { auth } from '@site-templates/auth';
import type { UserAccess } from '@site-templates/auth/schema';
import { getAuthorIdForUser } from '@site-templates/blog-cms';
import { getStaffIdForUser } from '@site-templates/booking';
import { listUsers } from '@site-templates/db';
import { clientConfig } from '@site-templates/site-kit/config';
import { FEATURES, type Feature } from '@site-templates/site-kit/features';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';

/*
 * Who's signed in, and what they may use. Admins can use everything. Staff use the areas
 * ticked for them on the Users page (blog, shop, scheduling) plus Media and their Account;
 * Users and the business settings are for admins only. A staff user linked to a blog author
 * or booking staff profile works with that profile's posts or bookings only.
 *
 * Call one of the require* functions in every page, server action and route that reads or
 * changes data: server actions are public endpoints, so the proxy's quick cookie check and
 * the hidden navigation links are not enough on their own.
 */

/** The signed-in user (with their role and areas), or null. Cached per request. */
export const getCurrentUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const { role, areas } = session.user;
  return { ...session.user, role, areas: areas as Feature[], isAdmin: role === 'admin' };
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

type Access = Pick<UserAccess, 'role' | 'areas'>;

/** Whether this user can use an area. Areas the site doesn't have are closed to everyone. */
export const canUse = (user: Access, area: Feature) => clientConfig.features.includes(area) && (user.role === 'admin' || user.areas.includes(area));

/** The site's areas this user can use, in the site's order. */
export const usableAreas = (user: Access) => clientConfig.features.filter((f) => canUse(user, f));

/** What a user can use, in words: "Admin", or "Staff: Blog, Media". */
export const accessLabel = (user: Access) => (user.role === 'admin' ? 'Admin' : `Staff: ${[...usableAreas(user).map((f) => FEATURES[f].label), 'Media'].join(', ')}`);

/** The signed-in user; sends everyone else to the login page. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  return user;
}

/** An admin, for Users and the settings pages. Anyone else gets "not found". */
export async function requireAdmin() {
  const user = await requireUser();
  if (!user.isAdmin) notFound();
  return user;
}

/** Someone who can use this area. Anyone else gets "not found". */
export async function requireArea(area: Feature) {
  const user = await requireUser();
  if (!canUse(user, area)) notFound();
  return user;
}

/** The logins an author or staff profile can be linked to: for admins only, who set the links. */
export const linkableUsers = (user: CurrentUser) => (user.isAdmin ? listUsers() : undefined);

const linkedAuthorId = cache(getAuthorIdForUser);
const linkedStaffId = cache(getStaffIdForUser);

/**
 * The blog, for someone who can use it. `myAuthorId` is the author linked to their login
 * (new posts start with it). `authorId` is set only for staff linked to an author: they
 * work with that author's posts only. Admins always see every post.
 */
export const requireBlog = cache(async () => {
  const user = await requireArea('blog');
  const myAuthorId = await linkedAuthorId(user.id);
  return { user, myAuthorId, authorId: user.isAdmin ? undefined : myAuthorId };
});

/**
 * Scheduling, for someone who can use it. `myStaffId` is the staff member linked to their
 * login (new bookings start with them). `staffId` is set only for staff linked to a staff
 * profile: they work with their own bookings only. Anyone with a staff profile edits it under
 * User settings, where an admin without one can become a staff member; Business settings are
 * for admins.
 */
export const requireScheduling = cache(async () => {
  const user = await requireArea('scheduling');
  const myStaffId = await linkedStaffId(user.id);
  return { user, myStaffId, staffId: user.isAdmin ? undefined : myStaffId };
});

/** The user's own staff profile id: time off is only ever managed by its staff member. */
export async function requireOwnStaff() {
  const { myStaffId } = await requireScheduling();
  if (!myStaffId) notFound();
  return myStaffId;
}

/** The whole blog, not just one author's posts: adding and deleting authors. */
export async function requireWholeBlog() {
  const access = await requireBlog();
  if (access.authorId) notFound();
  return access;
}

/** Booking's business settings, and becoming a staff member: admins, with Booking enabled. */
export async function requireSchedulingAdmin() {
  const access = await requireScheduling();
  if (!access.user.isAdmin) notFound();
  return access;
}

/** The whole team, not just one person's bookings: services, adding and deleting staff. */
export async function requireWholeTeam() {
  const access = await requireScheduling();
  if (access.staffId) notFound();
  return access;
}

/** Stops a scoped (linked) staff user from reaching something outside their own records. */
export function allowOnly(own: string | undefined, id: string | null | undefined) {
  if (own && own !== id) notFound();
}

/** A short list (authors, staff) cut down to the user's own row when they're scoped to it. */
export const onlyOwn = <T extends { id: string }>(rows: T[], own: string | undefined) => (own ? rows.filter((r) => r.id === own) : rows);
