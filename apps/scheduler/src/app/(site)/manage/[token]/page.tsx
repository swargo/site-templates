import { calendarPath, customerStage, getBooking, getSettings, isUpcoming, readManageToken } from '@site-templates/booking';
import { formatDuration, formatPrice, formatWhen } from '@site-templates/booking/format';
import { ButtonLink, TextLink } from '@site-templates/site-kit/links';
import { Alert, Card, Container, Heading, Stack, Text } from '@swargo/design-system';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { basePath } from '@/base-path';
import { ManageBooking } from './_components/ManageBooking';

// A private page: only reachable from the customer's link.
export const metadata: Metadata = { title: 'Your booking', robots: { index: false, follow: false } };

export default async function ManagePage({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const id = readManageToken(decodeURIComponent(token));
  const [booking, settings] = await Promise.all([id ? getBooking(id) : undefined, getSettings()]);
  if (!booking) notFound();

  const stage = customerStage(booking);
  return (
    <Container as="section" width="narrow" paddingBlock={{ smui: 10, lgui: 16 }}>
      <Stack gap={8}>
        <Heading level={1} size="4xl">
          Your booking
        </Heading>
        <Card variant="filled">
          <Stack gap={2}>
            <Heading level={2} size="xl">
              {booking.service.name} with {booking.staff.name}
            </Heading>
            <Text>{formatWhen(booking.startsAt, settings.timeZone)}</Text>
            <Text tone="muted">
              {formatDuration(booking.service.durationMinutes)} · {formatPrice(booking.price)} · Booked for {booking.customerName}
            </Text>
            {isUpcoming(booking) && (
              <div>
                {/* A file download, so a plain link (with the base path Next's Link would add). */}
                <TextLink href={`${basePath}${calendarPath(booking.id)}`} native>
                  Add to calendar
                </TextLink>
              </div>
            )}
          </Stack>
        </Card>

        {stage === 'cancelled' ? (
          <Stack gap={4} align="start">
            <Alert tone="info" title="This booking is cancelled" />
            <ButtonLink href="/book">Book again</ButtonLink>
          </Stack>
        ) : stage === 'past' ? (
          <Alert tone="info" title="This appointment has passed" />
        ) : stage === 'reassigning' ? (
          <Alert tone="info" title={`We’re finding someone new for this appointment`}>
            {booking.staff.name} can’t take it any more. We’ll be in touch, or contact us if you need to change or cancel it.
          </Alert>
        ) : stage === 'changeable' ? (
          <ManageBooking token={decodeURIComponent(token)} cutoffHours={booking.cancelCutoffHours} />
        ) : (
          <Alert tone="info" title="It’s too close to the appointment to change it online">
            Please contact us if you need to change or cancel it.
          </Alert>
        )}
      </Stack>
    </Container>
  );
}
