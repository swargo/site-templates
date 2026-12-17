import { TextLink } from '@site-templates/site-kit/links';
import { Badge, Breadcrumbs, Button, Card, Container, Heading, Stack, Text } from '@swargo/design-system';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatDateTime } from '@/lib/format';
import { getService } from '@/lib/services';
import { bookings } from '@/lib/store';
import { cancelBooking } from '../actions';

export const dynamic = 'force-dynamic';

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const booking = await bookings.get(id);
  if (!booking) notFound();
  const service = getService(booking.serviceId);

  return (
    <Container width="narrow" paddingBlock={{ smui: 6, lgui: 10 }}>
      <Stack gap={6}>
        <Breadcrumbs
          homeHref="/admin"
          homeLabel="Calendar"
          linkAs={Link}
          items={[{ label: 'Bookings', href: '/admin/bookings' }, { label: booking.client.name }]}
        />
        <Stack direction="row" gap={3} align="center" wrap>
          <Heading level={1} size="3xl">
            {booking.client.name}
          </Heading>
          <Badge tone={booking.status === 'confirmed' ? 'success' : 'neutral'}>{booking.status}</Badge>
        </Stack>
        <Card variant="outlined" title={service?.name ?? booking.serviceId} headingLevel={2}>
          <Stack gap={2}>
            <Text>{formatDateTime(booking.start)}</Text>
            <Text>
              <TextLink href={`mailto:${booking.client.email}`} native>
                {booking.client.email}
              </TextLink>
              {booking.client.phone && <> · {booking.client.phone}</>}
            </Text>
            {booking.notes && <Text tone="muted">{booking.notes}</Text>}
          </Stack>
        </Card>
        {booking.status === 'confirmed' && (
          <form action={cancelBooking.bind(null, booking.id)}>
            <Button type="submit" variant="danger">
              Cancel booking
            </Button>
          </form>
        )}
      </Stack>
    </Container>
  );
}
