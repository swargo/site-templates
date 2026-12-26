'use client';

import { EventCalendar, mediaQueries, type CalendarEvent, type EventCalendarView } from '@swargo/design-system';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { startTransition, useOptimistic, useSyncExternalStore } from 'react';

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(mediaQueries.lgui);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

/**
 * A day, week or month, picked with the calendar's toggle; until one is picked, the week
 * (on LGUI) or day (on SMUI). The date and view go in the address, so the page loads that
 * period's bookings and a reload or shared link opens the same view.
 */
export function BookingCalendar(props: { events: CalendarEvent[]; timeZone: string; date: string; view?: EventCalendarView }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const wide = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(mediaQueries.lgui).matches,
    () => true,
  );
  // Shown at once, while the page loads that period's bookings.
  const [shown, show] = useOptimistic({ date: props.date, view: props.view });
  const view = shown.view ?? (wide ? 'week' : 'day');
  return (
    <EventCalendar
      events={props.events}
      timeZone={props.timeZone}
      date={shown.date}
      view={view}
      onNavigate={(to) => {
        // The view goes in the address only once picked, so until then it suits the screen.
        const picked = to.view === view ? shown.view : to.view;
        const next = new URLSearchParams(params);
        next.set('date', to.date);
        if (picked) next.set('view', picked);
        startTransition(() => {
          show({ date: to.date, view: picked });
          router.push(`${pathname}?${next}`, { scroll: false });
        });
      }}
      scrollToHour={8}
      linkAs={Link}
    />
  );
}
