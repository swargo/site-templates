import { getStaffForEdit, listServiceOptions } from '@site-templates/booking';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { linkableUsers, type CurrentUser } from '@/lib/session';
import { StaffEditor } from '../StaffEditor';

/** A staff member's saved settings, loaded once per request (the page heading uses it too). */
export const staffForEdit = cache(getStaffForEdit);

/**
 * One staff member's profile, hours and booking rules: on their Staff page, and as User
 * settings for whoever is linked to them. The caller checks access first. Staff editing
 * their own profile (`ownProfile`) can't change their services, whether they take bookings,
 * or their login link.
 */
export async function StaffSettings({ id, user, ownProfile }: { id: string; user: CurrentUser; ownProfile: boolean }) {
  const [member, services, users] = await Promise.all([staffForEdit(id), listServiceOptions(), linkableUsers(user)]);
  if (!member) notFound();
  return (
    // Keyed by the saved values, so a save (router.refresh) starts the form from them.
    <StaffEditor key={JSON.stringify(member.values)} id={id} initial={member.values} photo={member.photo} services={services} users={users} ownProfile={ownProfile} timeZone={member.timeZone} />
  );
}
