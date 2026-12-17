import { TextLink } from '@site-templates/site-kit/links';
import { Badge, Container, EmptyState, Table, type TableColumn } from '@swargo/design-system';
import type { Metadata } from 'next';
import { formatDateTime } from '@/lib/format';
import { getService } from '@/lib/services';
import { bookings } from '@/lib/store';
import type { Booking } from '@/lib/types';

export const metadata: Metadata = { title: 'Bookings' };
export const dynamic = 'force-dynamic';

const columns: TableColumn<Booking>[] = [
  { key: 'when', header: 'When', cell: (b) => <TextLink href={`/admin/bookings/${b.id}`}>{formatDateTime(b.start)}</TextLink> },
  { key: 'client', header: 'Client', cell: (b) => b.client.name },
  { key: 'service', header: 'Service', cell: (b) => getService(b.serviceId)?.name ?? b.serviceId },
  {
    key: 'status',
    header: 'Status',
    cell: (b) => <Badge tone={b.status === 'confirmed' ? 'success' : 'neutral'}>{b.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}</Badge>,
  },
];

export default async function BookingsPage() {
  const now = new Date().toISOString();
  const upcoming = (await bookings.list()).filter((b) => b.end >= now);

  return (
    <Container paddingBlock={{ smui: 6, lgui: 10 }}>
      <Table
        title="Upcoming bookings"
        columns={columns}
        rows={upcoming}
        getRowKey={(b) => b.id}
        empty={<EmptyState title="No upcoming bookings" description="New bookings will show up here." />}
      />
    </Container>
  );
}
