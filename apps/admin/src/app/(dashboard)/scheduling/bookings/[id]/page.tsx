import { getBooking, getSettings, isUpcoming, listStaffFor, needsReview } from '@site-templates/booking';
import { formatDuration, formatPrice, formatWhen } from '@site-templates/booking/format';
import { TextLink } from '@site-templates/site-kit/links';
import { isUuid } from '@site-templates/shared/validation';
import { Alert, Card, Heading, Stack } from '@swargo/design-system';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { formatDate } from '@/lib/format';
import { allowOnly, requireScheduling } from '@/lib/session';
import { BookingStatus } from '../../_components/BookingStatus';
import { BookingActions } from './_components/BookingActions';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Booking' };

type Row = [label: string, value: React.ReactNode];

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { staffId: own } = await requireScheduling();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [booking, settings] = await Promise.all([getBooking(id), getSettings()]);
  if (!booking) notFound();
  allowOnly(own, booking.staffId);
  const tz = settings.timeZone;
  const upcoming = isUpcoming(booking);
  const review = needsReview(booking);
  // Who it can move to: whoever can take the service now, and its current person unless they
  // can't take it any more (so a booking with someone who stopped taking bookings still moves).
  // Staff linked to a staff profile keep their bookings: they can move the time, not the person.
  const staff = upcoming && !own ? await listStaffFor(booking.serviceId) : [];
  if (upcoming && !review && !staff.some((s) => s.id === booking.staffId)) staff.unshift({ id: booking.staff.id, name: booking.staff.name, bio: '' });

  const details: (Row | null | '')[] = [
    ['When', formatWhen(booking.startsAt, tz)],
    ['Service', `${booking.service.name} (${formatDuration(booking.service.durationMinutes)})`],
    ['With', booking.staff.name],
    ['Price', formatPrice(booking.price)],
    ['Customer', booking.customerName],
    ['Email', <TextLink key="email" href={`mailto:${booking.customerEmail}`} native>{booking.customerEmail}</TextLink>],
    booking.customerPhone && ['Phone', <TextLink key="phone" href={`tel:${booking.customerPhone}`} native>{booking.customerPhone}</TextLink>],
    booking.notes && ['Notes', booking.notes],
    ['Booked', `${formatDate(booking.createdAt)}, ${booking.source === 'admin' ? 'in the admin' : 'online'}`],
    booking.cancelledAt && ['Cancelled', `${formatDate(booking.cancelledAt)}, by ${booking.cancelledBy === 'customer' ? 'the customer' : 'the business'}`],
  ];
  const rows = details.filter((row): row is Row => !!row);

  return (
    <Stack gap={6}>
      <Stack direction="row" gap={3} align="center" wrap>
        <Heading level={1} size="3xl">
          {booking.customerName}
        </Heading>
        <BookingStatus status={booking.status} needsReview={review} />
      </Stack>
      {review && (
        <Alert tone="warning" title={`${booking.staff.name} ${booking.staff.removedAt ? 'was removed' : 'no longer has a login'}`}>
          {staff.length
            ? 'Move it to someone else: it starts on any service provider at the same time, so it stays put if anyone is free then. Or pick another time or person, or cancel it.'
            : 'No one else offers this service now. Cancel the booking, or have someone offer the service and then move it to them.'}
        </Alert>
      )}
      <Card>
        <dl className={styles.details}>
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
      {upcoming && <BookingActions booking={{ id: booking.id, serviceId: booking.serviceId, staffId: booking.staffId, start: booking.startsAt.toISOString() }} staff={staff} needsReview={review} />}
    </Stack>
  );
}
