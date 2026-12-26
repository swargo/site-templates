import type { ReactNode } from 'react';
import { SectionLayout } from '@/components/SectionLayout';
import { requireScheduling } from '@/lib/session';

/** The pages check access themselves too: a layout doesn't re-run on every navigation. */
export default async function SchedulingLayout({ children }: { children: ReactNode }) {
  const { user, staffId, myStaffId } = await requireScheduling();
  const links = [
    { href: '/scheduling/calendar', label: 'Calendar' },
    { href: '/scheduling/bookings', label: 'Bookings' },
    // Staff linked to a staff profile work with their own bookings, not the team's.
    ...(staffId
      ? []
      : [
          { href: '/scheduling/services', label: 'Services' },
          { href: '/scheduling/staff', label: 'Staff' },
        ]),
    // A staff member's own. Admins always have User settings, to become a staff member there.
    ...(myStaffId ? [{ href: '/scheduling/time-off', label: 'Time off' }] : []),
    ...(myStaffId || user.isAdmin ? [{ href: '/scheduling/settings', label: 'User settings' }] : []),
    ...(user.isAdmin ? [{ href: '/scheduling/business-settings', label: 'Business settings' }] : []),
  ];
  return (
    <SectionLayout label="Booking" links={links} hideUnder={['/scheduling/staff/']}>
      {children}
    </SectionLayout>
  );
}
