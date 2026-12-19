import { getSettings, listCalendar, listStaffOptions } from '@site-templates/booking';
import { addDays, todayIn } from '@site-templates/booking/time';
import { ButtonLink } from '@site-templates/site-kit/links';
import { Chip, Stack, type CalendarEvent, type EventTone } from '@swargo/design-system';
import type { Metadata } from 'next';
import Link from 'next/link';
import { listHref } from '@/lib/list-href';
import { requireScheduling } from '@/lib/session';
import { BookingCalendar } from './_components/BookingCalendar';

export const metadata: Metadata = { title: 'Booking calendar' };

/** Each staff member's color on the calendar, in their set order. */
const TONES: EventTone[] = ['primary', 'info', 'success', 'warning', 'danger'];

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ date?: string; staff?: string }> }) {
  const { staffId: own } = await requireScheduling();
  const [params, settings, team] = await Promise.all([searchParams, getSettings(), listStaffOptions()]);
  const tz = settings.timeZone;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.date ?? '') ? params.date! : todayIn(tz);
  // Staff linked to a staff profile see their own calendar only.
  const staffId = own ?? (team.some((s) => s.id === params.staff) ? params.staff : undefined);
  // The week around the date, with a day to spare on each side.
  const [from, to] = [addDays(date, -8), addDays(date, 9)];
  const { bookings, timeOff } = await listCalendar(from, to, staffId);

  const tone = (id: string) => TONES[team.findIndex((s) => s.id === id) % TONES.length] ?? 'primary';
  const events: CalendarEvent[] = [
    ...bookings.map((b) => ({
      id: b.id,
      title: `${b.customerName}: ${b.service}`,
      start: b.startsAt.toISOString(),
      end: b.endsAt.toISOString(),
      location: b.staff,
      tone: tone(b.staffId),
      href: `/scheduling/bookings/${b.id}`,
    })),
    ...timeOff.map((t) => ({
      id: `off-${t.id}`,
      title: `${t.staff}: time off${t.note ? ` (${t.note})` : ''}`,
      start: t.startsAt.toISOString(),
      end: t.endsAt.toISOString(),
      tone: 'neutral' as const,
      href: `/scheduling/staff/${t.staffId}`,
    })),
  ];

  const href = (staff?: string) => listHref('/scheduling/calendar', { date: params.date, staff });
  return (
    <Stack gap={6}>
      <Stack direction="row" gap={4} justify="between" align="center" wrap>
        {team.length > 1 && !own ? (
          <Stack as="ul" direction="row" gap={2} wrap aria-label="Show">
            <li>
              <Chip href={href()} linkAs={Link} current={!staffId}>
                Everyone
              </Chip>
            </li>
            {team.map((s) => (
              <li key={s.id}>
                <Chip href={href(s.id)} linkAs={Link} current={s.id === staffId}>
                  {s.name}
                </Chip>
              </li>
            ))}
          </Stack>
        ) : (
          <span />
        )}
        <ButtonLink href="/scheduling/bookings/new">Add booking</ButtonLink>
      </Stack>
      <BookingCalendar events={events} timeZone={tz} date={date} />
    </Stack>
  );
}
