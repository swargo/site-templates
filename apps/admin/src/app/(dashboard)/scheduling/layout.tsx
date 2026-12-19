import type { ReactNode } from 'react';
import { SectionLayout } from '@/components/SectionLayout';
import { requireScheduling } from '@/lib/session';

/** The pages check access themselves too: a layout doesn't re-run on every navigation. */
export default async function SchedulingLayout({ children }: { children: ReactNode }) {
  const { user, staffId } = await requireScheduling();
  const links = [
    { href: '/scheduling/calendar', label: 'Calendar' },
    { href: '/scheduling/bookings', label: 'Bookings' },
    // Staff linked to a staff profile work with their own bookings and hours, not the services.
    ...(staffId ? [] : [{ href: '/scheduling/services', label: 'Services' }]),
    { href: '/scheduling/staff', label: staffId ? 'Your hours' : 'Staff' },
    ...(user.isAdmin ? [{ href: '/scheduling/settings', label: 'Settings' }] : []),
  ];
  return (
    <SectionLayout label="Booking" links={links}>
      {children}
    </SectionLayout>
  );
}
