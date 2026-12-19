'use client';

import { EventCalendar, mediaQueries, type CalendarEvent } from '@swargo/design-system';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useSyncExternalStore } from 'react';

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(mediaQueries.lgui);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

/**
 * The week (on LGUI) or day (on SMUI). Moving to another week or day puts its date in the
 * address, so the page loads that period's bookings.
 */
export function BookingCalendar(props: { events: CalendarEvent[]; timeZone: string; date: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const wide = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(mediaQueries.lgui).matches,
    () => true,
  );
  return (
    <EventCalendar
      events={props.events}
      timeZone={props.timeZone}
      date={props.date}
      onDateChange={(date) => {
        const next = new URLSearchParams(params);
        next.set('date', date);
        router.push(`${pathname}?${next}`, { scroll: false });
      }}
      view={wide ? 'week' : 'day'}
      scrollToHour={8}
      linkAs={Link}
    />
  );
}
