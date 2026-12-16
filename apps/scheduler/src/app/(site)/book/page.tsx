import { Container, Heading, Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { bookingRange } from '@/lib/availability';
import { services } from '@/lib/services';
import { schedule } from '@/schedule.config';
import { BookingFlow } from './BookingFlow';

export const metadata: Metadata = { title: 'Book' };
// Availability depends on "now" and on current bookings.
export const dynamic = 'force-dynamic';

export default async function BookPage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const { service } = await searchParams;
  const { min, max } = bookingRange();
  const openWeekdays = Object.keys(schedule.hours).map(Number);

  return (
    <Container as="section" width="narrow" paddingBlock={{ smui: 10, lgui: 16 }}>
      <Stack gap={8}>
        <Heading level={1} size="4xl">
          Book a session
        </Heading>
        <BookingFlow
          services={services}
          initialServiceId={services.some((s) => s.id === service) ? service : undefined}
          minDate={min}
          maxDate={max}
          openWeekdays={openWeekdays}
          timeZone={schedule.timeZone}
        />
      </Stack>
    </Container>
  );
}
