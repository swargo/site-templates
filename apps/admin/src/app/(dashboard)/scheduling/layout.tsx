import type { ReactNode } from 'react';
import { SectionLayout } from '@/components/SectionLayout';

const LINKS = [
  { href: '/scheduling/calendar', label: 'Calendar' },
  { href: '/scheduling/bookings', label: 'Bookings' },
  { href: '/scheduling/services', label: 'Services' },
  { href: '/scheduling/staff', label: 'Staff' },
  { href: '/scheduling/settings', label: 'Settings' },
];

export default function SchedulingLayout({ children }: { children: ReactNode }) {
  return (
    <SectionLayout label="Booking" links={LINKS}>
      {children}
    </SectionLayout>
  );
}
