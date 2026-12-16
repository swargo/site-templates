import { Container, Heading, Stack, type CalendarEvent } from '@swargo/design-system';
import { getService } from '@/lib/services';
import { bookings } from '@/lib/store';
import { todayIn } from '@/lib/time';
import { schedule } from '@/schedule.config';
import { AdminCalendar } from './AdminCalendar';

export const dynamic = 'force-dynamic';

export default async function AdminCalendarPage() {
  const all = await bookings.list();
  const events: CalendarEvent[] = all
    .filter((b) => b.status === 'confirmed')
    .map((b) => ({
      id: b.id,
      title: `${b.client.name}: ${getService(b.serviceId)?.name ?? b.serviceId}`,
      start: b.start,
      end: b.end,
      href: `/admin/bookings/${b.id}`,
    }));

  return (
    <Container paddingBlock={{ smui: 6, lgui: 10 }}>
      <Stack gap={6}>
        <Heading level={1} size="3xl">
          Calendar
        </Heading>
        <AdminCalendar
          events={events}
          timeZone={schedule.timeZone}
          today={todayIn(schedule.timeZone)}
          now={new Date().toISOString()}
        />
      </Stack>
    </Container>
  );
}
