'use client';

import { EventCalendar, mediaQueries, type CalendarEvent } from '@swargo/design-system';
import Link from 'next/link';
import { useSyncExternalStore } from 'react';

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(mediaQueries.lgui);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

/**
 * EventCalendar is a client component, so Next's Link (a function) is passed to it
 * here rather than from the server page. Shows the week on LGUI, the day on SMUI.
 */
export function AdminCalendar(props: { events: CalendarEvent[]; timeZone: string; today: string; now: string }) {
  const wide = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(mediaQueries.lgui).matches,
    () => true,
  );
  return (
    <EventCalendar
      events={props.events}
      timeZone={props.timeZone}
      defaultDate={props.today}
      now={props.now}
      view={wide ? 'week' : 'day'}
      scrollToHour={8}
      linkAs={Link}
    />
  );
}
